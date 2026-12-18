-- =====================================================================
-- 04_procedures.sql  -  Samedis du FABLAB
-- Procédures métier. Règle commune (RG12) : chaque procédure = UNE transaction.
--   * succès           -> COMMIT
--   * toute exception  -> ROLLBACK + RAISE_APPLICATION_ERROR (code -200xx)
-- Codes d'erreur métier :
--   -20001 étudiant/groupe introuvable      -20009 groupe introuvable
--   -20002 groupe fermé                      -20010 suppression d'inscription interdite (trigger)
--   -20003 inscription active existante      -20011 email déjà utilisé
--   -20004 inscription introuvable           -20012 capacité < confirmés (trigger)
--   -20005 inscription déjà annulée          -20013 étudiant introuvable
--   -20006 atelier introuvable               -20014 étudiant ayant des inscriptions
--   -20007 atelier possédant des groupes     -20015 données invalides
--   -20008 nom de groupe déjà utilisé        -20016 inscription d'un autre étudiant
--   -20017 déjà CONFIRMEE dans un autre groupe du même atelier
--   -20098 / -20099 erreur inattendue
--
-- Règle "un atelier = une seule place par étudiant" (complète RG03 / RG11) :
--   * un étudiant CONFIRMEE dans un groupe d'un atelier ne peut plus demander
--     un autre groupe de ce même atelier (-20017) ;
--   * un étudiant EN ATTENTE peut tenter un autre groupe du même atelier ;
--     dès qu'il obtient une place CONFIRMEE (inscription directe OU promotion),
--     ses autres demandes ATTENTE du même atelier passent à ANNULEE
--     (elles ne sont plus comptées et ne bloquent plus la file d'attente).
-- Ordre des verrous dans TOUTES les procédures : GROUPE -> ÉTUDIANT -> INSCRIPTIONS.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

-- =====================================================================
-- annuler_attentes_atelier (procédure INTERNE, sans COMMIT)
-- Appelée quand un étudiant vient d'être CONFIRMEE dans p_id_groupe_garde :
-- ses autres demandes ATTENTE du même atelier passent à ANNULEE (RG09, RG10 :
-- UPDATE, jamais DELETE). Le trigger journalise chaque ANNULATION.
-- Annuler une demande ATTENTE ne libère aucune place : pas de promotion.
-- =====================================================================
CREATE OR REPLACE PROCEDURE annuler_attentes_atelier (
    p_id_etudiant     IN ETUDIANTS.id_etudiant%TYPE,
    p_id_atelier      IN ATELIERS.id_atelier%TYPE,
    p_id_groupe_garde IN GROUPES.id_groupe%TYPE
)
IS
    -- Curseur explicite paramétré + FOR UPDATE : les autres attentes de l'étudiant dans l'atelier.
    CURSOR c_autres_attentes (cp_id_etudiant ETUDIANTS.id_etudiant%TYPE,
                              cp_id_atelier  ATELIERS.id_atelier%TYPE,
                              cp_id_groupe   GROUPES.id_groupe%TYPE) IS
        SELECT i.id_inscription
          FROM INSCRIPTIONS i
         WHERE i.id_etudiant = cp_id_etudiant
           AND i.statut      = 'ATTENTE'
           AND i.id_groupe  <> cp_id_groupe
           AND i.id_groupe IN (SELECT g.id_groupe FROM GROUPES g WHERE g.id_atelier = cp_id_atelier)
           FOR UPDATE;
BEGIN
    FOR r IN c_autres_attentes(p_id_etudiant, p_id_atelier, p_id_groupe_garde) LOOP
        UPDATE INSCRIPTIONS
           SET statut = 'ANNULEE'
         WHERE CURRENT OF c_autres_attentes;
    END LOOP;
END annuler_attentes_atelier;
/

-- =====================================================================
-- promouvoir_attente (procédure INTERNE, sans COMMIT)
-- RG07 / RG08 : promeut les premiers étudiants en ATTENTE du groupe (ordre
-- date_demande puis id_inscription) dans la limite de p_nb_places.
-- PRÉCONDITION : l'appelant détient déjà le verrou de la ligne du GROUPE.
-- Pour chaque candidat : verrou de l'ÉTUDIANT puis relecture verrouillée de la
-- demande (elle a pu être annulée entre-temps par une confirmation de
-- l'étudiant dans un autre groupe). Après promotion, ses autres attentes dans
-- l'atelier sont annulées.
-- =====================================================================
CREATE OR REPLACE PROCEDURE promouvoir_attente (
    p_id_groupe  IN  GROUPES.id_groupe%TYPE,
    p_nb_places  IN  NUMBER,
    p_nb_promus  OUT NUMBER
)
IS
    CURSOR c_file_attente (cp_id_groupe GROUPES.id_groupe%TYPE) IS
        SELECT id_inscription, id_etudiant
          FROM INSCRIPTIONS
         WHERE id_groupe = cp_id_groupe
           AND statut = 'ATTENTE'
         ORDER BY date_demande, id_inscription;

    v_id_atelier    GROUPES.id_atelier%TYPE;
    v_id_etudiant   ETUDIANTS.id_etudiant%TYPE;
    v_statut        INSCRIPTIONS.statut%TYPE;
    v_nb_confirmees NUMBER;
    v_places        NUMBER := p_nb_places;
BEGIN
    p_nb_promus := 0;
    IF v_places IS NULL OR v_places <= 0 THEN
        RETURN;
    END IF;

    SELECT id_atelier INTO v_id_atelier FROM GROUPES WHERE id_groupe = p_id_groupe;

    FOR r IN c_file_attente(p_id_groupe) LOOP
        EXIT WHEN v_places <= 0;

        -- Verrou de l'étudiant (sérialise avec inscrire_etudiant pour cet étudiant).
        SELECT id_etudiant INTO v_id_etudiant
          FROM ETUDIANTS WHERE id_etudiant = r.id_etudiant
           FOR UPDATE;

        SELECT statut INTO v_statut
          FROM INSCRIPTIONS WHERE id_inscription = r.id_inscription
           FOR UPDATE;

        IF v_statut = 'ATTENTE' THEN
            -- Sécurité : déjà CONFIRMEE dans un autre groupe du même atelier ?
            SELECT COUNT(*)
              INTO v_nb_confirmees
              FROM INSCRIPTIONS i
              JOIN GROUPES g ON g.id_groupe = i.id_groupe
             WHERE i.id_etudiant = r.id_etudiant
               AND g.id_atelier  = v_id_atelier
               AND i.statut      = 'CONFIRMEE';

            IF v_nb_confirmees = 0 THEN
                UPDATE INSCRIPTIONS                       -- trigger -> PROMOTION
                   SET statut = 'CONFIRMEE'
                 WHERE id_inscription = r.id_inscription;
                annuler_attentes_atelier(r.id_etudiant, v_id_atelier, p_id_groupe);
                v_places    := v_places - 1;
                p_nb_promus := p_nb_promus + 1;
            ELSE
                UPDATE INSCRIPTIONS                       -- ne doit plus occuper la file
                   SET statut = 'ANNULEE'
                 WHERE id_inscription = r.id_inscription;
            END IF;
        END IF;
    END LOOP;
END promouvoir_attente;
/

-- =====================================================================
-- inscrire_etudiant
-- RG03/RG11 (pas de doublon actif), RG04 (pas de dépassement), RG05 (place libre
-- -> CONFIRMEE), RG06 (complet -> ATTENTE), RG07 (date_demande), RG12 (transaction).
-- + un étudiant ne peut avoir qu'UNE place CONFIRMEE par atelier (-20017) ;
--   s'il est confirmé ici, ses autres demandes ATTENTE de l'atelier sont annulées.
-- Paramètre OUT (sujet) : 'CONFIRMEE' ou 'EN_ATTENTE'. Dans la table, le statut
-- stocké reste 'ATTENTE' (contrainte ck_insc_statut).
-- Concurrence : la ligne du GROUPE est verrouillée par SELECT ... FOR UPDATE AVANT
-- de compter les confirmés. Deux sessions qui visent la dernière place sont donc
-- sérialisées : la 2e attend le COMMIT de la 1re, puis recompte et obtient ATTENTE.
-- La ligne de l'ÉTUDIANT est verrouillée ensuite : deux demandes simultanées du
-- même étudiant dans deux groupes du même atelier sont elles aussi sérialisées.
-- =====================================================================
CREATE OR REPLACE PROCEDURE inscrire_etudiant (
    p_id_etudiant IN  ETUDIANTS.id_etudiant%TYPE,
    p_id_groupe   IN  GROUPES.id_groupe%TYPE,
    p_statut      OUT VARCHAR2
)
IS
    v_groupe          GROUPES%ROWTYPE;            -- ligne complète du groupe verrouillé
    v_id_etudiant     ETUDIANTS.id_etudiant%TYPE;
    v_statut_insc     INSCRIPTIONS.statut%TYPE;   -- statut réellement stocké
    v_nb_actives      NUMBER;
    v_nb_confirmes    NUMBER;
    v_nb_conf_atelier NUMBER;

    -- Exceptions personnalisées (déclarées, levées par RAISE, traitées plus bas)
    e_etudiant_inconnu   EXCEPTION;
    e_groupe_ferme       EXCEPTION;
    e_deja_inscrit       EXCEPTION;
    e_deja_dans_atelier  EXCEPTION;
BEGIN
    -- 1) Verrou exclusif sur la ligne du groupe (NO_DATA_FOUND si le groupe n'existe pas).
    SELECT *
      INTO v_groupe
      FROM GROUPES
     WHERE id_groupe = p_id_groupe
       FOR UPDATE;

    -- 2) L'étudiant existe-t-il ? Verrou de sa ligne (sous-bloc : NO_DATA_FOUND -> exception métier).
    BEGIN
        SELECT id_etudiant
          INTO v_id_etudiant
          FROM ETUDIANTS
         WHERE id_etudiant = p_id_etudiant
           FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE e_etudiant_inconnu;
    END;

    -- 3) Inscriptions clôturées ?
    IF v_groupe.statut = 'FERME' THEN
        RAISE e_groupe_ferme;
    END IF;

    -- 4) RG03 / RG11 : déjà une inscription active dans ce groupe ?
    SELECT COUNT(*)
      INTO v_nb_actives
      FROM INSCRIPTIONS
     WHERE id_etudiant = p_id_etudiant
       AND id_groupe   = p_id_groupe
       AND statut IN ('CONFIRMEE', 'ATTENTE');

    IF v_nb_actives > 0 THEN
        RAISE e_deja_inscrit;
    END IF;

    -- 5) Déjà CONFIRMEE dans un autre groupe du même atelier ?
    SELECT COUNT(*)
      INTO v_nb_conf_atelier
      FROM INSCRIPTIONS i
      JOIN GROUPES g ON g.id_groupe = i.id_groupe
     WHERE i.id_etudiant = p_id_etudiant
       AND g.id_atelier  = v_groupe.id_atelier
       AND i.statut      = 'CONFIRMEE';

    IF v_nb_conf_atelier > 0 THEN
        RAISE e_deja_dans_atelier;
    END IF;

    -- 6) RG05 / RG06 : place libre -> CONFIRMEE, sinon ATTENTE.
    SELECT COUNT(*)
      INTO v_nb_confirmes
      FROM INSCRIPTIONS
     WHERE id_groupe = p_id_groupe
       AND statut = 'CONFIRMEE';

    IF v_nb_confirmes < v_groupe.capacite THEN
        v_statut_insc := 'CONFIRMEE';
        p_statut      := 'CONFIRMEE';
    ELSE
        v_statut_insc := 'ATTENTE';
        p_statut      := 'EN_ATTENTE';
    END IF;

    -- 7) Insertion : trg_bi_inscriptions pose l'id et date_demande,
    --    trg_journal_inscriptions écrit l'historique (INSCRIPTION).
    INSERT INTO INSCRIPTIONS (id_etudiant, id_groupe, statut)
    VALUES (p_id_etudiant, p_id_groupe, v_statut_insc);

    -- 8) Place obtenue : les autres attentes de l'étudiant dans cet atelier sont annulées.
    IF v_statut_insc = 'CONFIRMEE' THEN
        annuler_attentes_atelier(p_id_etudiant, v_groupe.id_atelier, p_id_groupe);
    END IF;

    COMMIT;   -- libère aussi les verrous (groupe, étudiant)
EXCEPTION
    WHEN e_etudiant_inconnu THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20001, 'Étudiant introuvable (id ' || p_id_etudiant || ').');
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20001, 'Groupe introuvable (id ' || p_id_groupe || ').');
    WHEN e_groupe_ferme THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20002, 'Les inscriptions du groupe "' || v_groupe.nom_groupe || '" sont clôturées.');
    WHEN e_deja_dans_atelier THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20017, 'Vous avez déjà une place confirmée dans un autre groupe de cet atelier. '
            || 'Désistez-vous d''abord pour changer de groupe.');
    WHEN e_deja_inscrit OR DUP_VAL_ON_INDEX THEN
        -- DUP_VAL_ON_INDEX : filet de sécurité de l'index unique ux_inscription_active
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20003, 'Vous avez déjà une inscription active dans ce groupe.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue lors de l''inscription : ' || SQLERRM);
END inscrire_etudiant;
/

-- =====================================================================
-- annuler_inscription
-- RG08 (promotion automatique), RG09 (ANNULEE = plus inscrit), RG10 (UPDATE, jamais
-- DELETE), RG07 (premier en attente = date_demande puis id), RG12 (UNE seule transaction).
-- Ordre des verrous : GROUPE d'abord, puis INSCRIPTION -> même ordre que
-- inscrire_etudiant, donc pas d'interblocage (deadlock) entre sessions.
-- =====================================================================
CREATE OR REPLACE PROCEDURE annuler_inscription (
    p_id_inscription IN INSCRIPTIONS.id_inscription%TYPE
)
IS
    v_groupe        GROUPES%ROWTYPE;
    v_inscription   INSCRIPTIONS%ROWTYPE;
    v_nb_confirmes  NUMBER;
    v_nb_promus     NUMBER;

    e_deja_annulee  EXCEPTION;
BEGIN
    -- 1) Verrou du GROUPE de l'inscription (l'id_groupe d'une inscription ne change jamais).
    SELECT g.*
      INTO v_groupe
      FROM GROUPES g
     WHERE g.id_groupe = (SELECT i.id_groupe
                            FROM INSCRIPTIONS i
                           WHERE i.id_inscription = p_id_inscription)
       FOR UPDATE;

    -- 2) Relecture de l'inscription, verrouillée, APRÈS le verrou du groupe.
    SELECT *
      INTO v_inscription
      FROM INSCRIPTIONS
     WHERE id_inscription = p_id_inscription
       FOR UPDATE;

    IF v_inscription.statut = 'ANNULEE' THEN
        RAISE e_deja_annulee;
    END IF;

    -- 3) RG09 / RG10 : on annule (UPDATE), on ne supprime pas. Trigger -> ANNULATION.
    UPDATE INSCRIPTIONS
       SET statut = 'ANNULEE'
     WHERE id_inscription = p_id_inscription;

    -- 4) RG08 : seule l'annulation d'un CONFIRMEE libère une place.
    IF v_inscription.statut = 'CONFIRMEE' THEN
        SELECT COUNT(*)
          INTO v_nb_confirmes
          FROM INSCRIPTIONS
         WHERE id_groupe = v_groupe.id_groupe
           AND statut = 'CONFIRMEE';

        -- Premier en attente (date_demande puis id) promu dans la MÊME transaction.
        -- Trigger -> PROMOTION ; ses autres attentes de l'atelier -> ANNULATION.
        -- La position des autres en attente est recalculée dynamiquement par
        -- fn_position_attente (réorganisation automatique).
        promouvoir_attente(v_groupe.id_groupe, v_groupe.capacite - v_nb_confirmes, v_nb_promus);
    END IF;

    COMMIT;   -- annulation + promotion validées ENSEMBLE (atomicité)
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20004, 'Inscription introuvable (id ' || p_id_inscription || ').');
    WHEN e_deja_annulee THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20005, 'Cette inscription est déjà annulée.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20098, 'Erreur inattendue lors de l''annulation : ' || SQLERRM);
END annuler_inscription;
/

-- =====================================================================
-- annuler_inscription_etudiant : désistement demandé PAR un étudiant.
-- Vérifie que l'inscription lui appartient puis délègue à annuler_inscription
-- (qui porte la transaction). Le contrôle d'appartenance reste dans la base.
-- =====================================================================
CREATE OR REPLACE PROCEDURE annuler_inscription_etudiant (
    p_id_inscription IN INSCRIPTIONS.id_inscription%TYPE,
    p_id_etudiant    IN ETUDIANTS.id_etudiant%TYPE
)
IS
    v_proprietaire INSCRIPTIONS.id_etudiant%TYPE;
BEGIN
    SELECT id_etudiant
      INTO v_proprietaire
      FROM INSCRIPTIONS
     WHERE id_inscription = p_id_inscription;

    IF v_proprietaire <> p_id_etudiant THEN
        RAISE_APPLICATION_ERROR(-20016, 'Cette inscription ne vous appartient pas.');
    END IF;

    annuler_inscription(p_id_inscription);
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20004, 'Inscription introuvable (id ' || p_id_inscription || ').');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE;   -- erreur métier (-200xx) déjà formatée : on la propage telle quelle
END annuler_inscription_etudiant;
/

-- =====================================================================
-- GESTION DES ÉTUDIANTS
-- =====================================================================
CREATE OR REPLACE PROCEDURE ajouter_etudiant (
    p_nom         IN  ETUDIANTS.nom%TYPE,
    p_prenom      IN  ETUDIANTS.prenom%TYPE,
    p_email       IN  ETUDIANTS.email%TYPE,
    p_filiere     IN  ETUDIANTS.filiere%TYPE,
    p_id_etudiant OUT ETUDIANTS.id_etudiant%TYPE
)
IS
    e_donnees_invalides EXCEPTION;
BEGIN
    IF TRIM(p_nom) IS NULL OR TRIM(p_prenom) IS NULL OR TRIM(p_email) IS NULL THEN
        RAISE e_donnees_invalides;
    END IF;

    INSERT INTO ETUDIANTS (nom, prenom, email, filiere)
    VALUES (TRIM(p_nom), TRIM(p_prenom), p_email, TRIM(p_filiere))
    RETURNING id_etudiant INTO p_id_etudiant;

    COMMIT;
EXCEPTION
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'Nom, prénom et email sont obligatoires.');
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20011, 'L''email ' || LOWER(TRIM(p_email)) || ' est déjà utilisé.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (ajout étudiant) : ' || SQLERRM);
END ajouter_etudiant;
/

CREATE OR REPLACE PROCEDURE modifier_etudiant (
    p_id_etudiant IN ETUDIANTS.id_etudiant%TYPE,
    p_nom         IN ETUDIANTS.nom%TYPE,
    p_prenom      IN ETUDIANTS.prenom%TYPE,
    p_email       IN ETUDIANTS.email%TYPE,
    p_filiere     IN ETUDIANTS.filiere%TYPE
)
IS
    e_introuvable EXCEPTION;
BEGIN
    UPDATE ETUDIANTS
       SET nom     = TRIM(p_nom),
           prenom  = TRIM(p_prenom),
           email   = LOWER(TRIM(p_email)),
           filiere = TRIM(p_filiere)
     WHERE id_etudiant = p_id_etudiant;

    IF SQL%ROWCOUNT = 0 THEN          -- attribut du curseur implicite
        RAISE e_introuvable;
    END IF;
    COMMIT;
EXCEPTION
    WHEN e_introuvable THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20013, 'Étudiant introuvable (id ' || p_id_etudiant || ').');
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20011, 'L''email ' || LOWER(TRIM(p_email)) || ' est déjà utilisé.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (modification étudiant) : ' || SQLERRM);
END modifier_etudiant;
/

-- Un étudiant ayant au moins une inscription (même annulée) ne peut pas être
-- supprimé : ses inscriptions doivent être conservées (RG10).
CREATE OR REPLACE PROCEDURE supprimer_etudiant (
    p_id_etudiant IN ETUDIANTS.id_etudiant%TYPE
)
IS
    v_nb_inscriptions NUMBER;
    e_introuvable     EXCEPTION;
    e_a_inscriptions  EXCEPTION;
BEGIN
    SELECT COUNT(*)
      INTO v_nb_inscriptions
      FROM INSCRIPTIONS
     WHERE id_etudiant = p_id_etudiant;

    IF v_nb_inscriptions > 0 THEN
        RAISE e_a_inscriptions;
    END IF;

    DELETE FROM ETUDIANTS WHERE id_etudiant = p_id_etudiant;   -- le compte APP_USERS suit (CASCADE)
    IF SQL%ROWCOUNT = 0 THEN
        RAISE e_introuvable;
    END IF;
    COMMIT;
EXCEPTION
    WHEN e_introuvable THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20013, 'Étudiant introuvable (id ' || p_id_etudiant || ').');
    WHEN e_a_inscriptions THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20014, 'Suppression impossible : l''étudiant possède '
            || v_nb_inscriptions || ' inscription(s) conservée(s) dans l''historique.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (suppression étudiant) : ' || SQLERRM);
END supprimer_etudiant;
/

-- =====================================================================
-- GESTION DES ATELIERS
-- =====================================================================
CREATE OR REPLACE PROCEDURE ajouter_atelier (
    p_titre      IN  ATELIERS.titre%TYPE,
    p_id_atelier OUT ATELIERS.id_atelier%TYPE
)
IS
    e_donnees_invalides EXCEPTION;
BEGIN
    IF TRIM(p_titre) IS NULL THEN
        RAISE e_donnees_invalides;
    END IF;

    INSERT INTO ATELIERS (titre)
    VALUES (TRIM(p_titre))
    RETURNING id_atelier INTO p_id_atelier;

    COMMIT;
EXCEPTION
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'Le titre de l''atelier est obligatoire.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (ajout atelier) : ' || SQLERRM);
END ajouter_atelier;
/

CREATE OR REPLACE PROCEDURE modifier_atelier (
    p_id_atelier IN ATELIERS.id_atelier%TYPE,
    p_titre      IN ATELIERS.titre%TYPE
)
IS
    e_introuvable       EXCEPTION;
    e_donnees_invalides EXCEPTION;
BEGIN
    IF TRIM(p_titre) IS NULL THEN
        RAISE e_donnees_invalides;
    END IF;

    UPDATE ATELIERS
       SET titre = TRIM(p_titre)
     WHERE id_atelier = p_id_atelier;

    IF SQL%NOTFOUND THEN
        RAISE e_introuvable;
    END IF;
    COMMIT;
EXCEPTION
    WHEN e_introuvable THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20006, 'Atelier introuvable (id ' || p_id_atelier || ').');
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'Le titre de l''atelier est obligatoire.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (modification atelier) : ' || SQLERRM);
END modifier_atelier;
/

-- "selon les contraintes de gestion" : un atelier qui possède des groupes ne peut
-- pas être supprimé (sinon on perdrait groupes et inscriptions, cf. RG10).
CREATE OR REPLACE PROCEDURE supprimer_atelier (
    p_id_atelier IN ATELIERS.id_atelier%TYPE
)
IS
    v_atelier    ATELIERS%ROWTYPE;
    v_nb_groupes NUMBER;
    e_a_groupes  EXCEPTION;
BEGIN
    SELECT *
      INTO v_atelier
      FROM ATELIERS
     WHERE id_atelier = p_id_atelier
       FOR UPDATE;

    SELECT COUNT(*)
      INTO v_nb_groupes
      FROM GROUPES
     WHERE id_atelier = p_id_atelier;

    IF v_nb_groupes > 0 THEN
        RAISE e_a_groupes;
    END IF;

    DELETE FROM ATELIERS WHERE id_atelier = p_id_atelier;
    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20006, 'Atelier introuvable (id ' || p_id_atelier || ').');
    WHEN e_a_groupes THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20007, 'Suppression impossible : l''atelier "' || v_atelier.titre
            || '" possède ' || v_nb_groupes || ' groupe(s).');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (suppression atelier) : ' || SQLERRM);
END supprimer_atelier;
/

-- =====================================================================
-- GESTION DES GROUPES
-- =====================================================================
-- RG01 / RG02 : création d'un groupe rattaché à un atelier, avec sa capacité.
CREATE OR REPLACE PROCEDURE creer_groupe (
    p_id_atelier   IN  GROUPES.id_atelier%TYPE,
    p_nom_groupe   IN  GROUPES.nom_groupe%TYPE,
    p_date_atelier IN  GROUPES.date_atelier%TYPE,
    p_capacite     IN  GROUPES.capacite%TYPE,
    p_id_groupe    OUT GROUPES.id_groupe%TYPE
)
IS
    v_id_atelier        ATELIERS.id_atelier%TYPE;
    e_donnees_invalides EXCEPTION;
BEGIN
    SELECT id_atelier
      INTO v_id_atelier
      FROM ATELIERS
     WHERE id_atelier = p_id_atelier;

    IF TRIM(p_nom_groupe) IS NULL OR p_date_atelier IS NULL
       OR p_capacite IS NULL OR p_capacite <= 0 THEN
        RAISE e_donnees_invalides;
    END IF;

    INSERT INTO GROUPES (id_atelier, nom_groupe, date_atelier, capacite, statut)
    VALUES (p_id_atelier, TRIM(p_nom_groupe), p_date_atelier, p_capacite, 'OUVERT')
    RETURNING id_groupe INTO p_id_groupe;

    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20006, 'Atelier introuvable (id ' || p_id_atelier || ').');
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'Nom, date et capacité (> 0) du groupe sont obligatoires.');
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20008, 'Un groupe "' || TRIM(p_nom_groupe) || '" existe déjà pour cet atelier.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (création groupe) : ' || SQLERRM);
END creer_groupe;
/

-- Définir la capacité d'un groupe.
-- RG04 : trg_controle_capacite refuse une capacité < nombre de confirmés (-20012).
-- RG05/RG08 : si la capacité augmente, les premiers en attente sont promus
-- (dans la même transaction) jusqu'à remplir les nouvelles places.
CREATE OR REPLACE PROCEDURE modifier_capacite_groupe (
    p_id_groupe IN GROUPES.id_groupe%TYPE,
    p_capacite  IN GROUPES.capacite%TYPE
)
IS
    v_groupe            GROUPES%ROWTYPE;
    v_nb_confirmes      NUMBER;
    v_nb_promus         NUMBER;
    e_donnees_invalides EXCEPTION;
BEGIN
    IF p_capacite IS NULL OR p_capacite <= 0 THEN
        RAISE e_donnees_invalides;
    END IF;

    SELECT *
      INTO v_groupe
      FROM GROUPES
     WHERE id_groupe = p_id_groupe
       FOR UPDATE;

    UPDATE GROUPES
       SET capacite = p_capacite          -- déclenche trg_controle_capacite
     WHERE id_groupe = p_id_groupe;

    SELECT COUNT(*)
      INTO v_nb_confirmes
      FROM INSCRIPTIONS
     WHERE id_groupe = p_id_groupe
       AND statut = 'CONFIRMEE';

    -- Nouvelles places -> promotion des premiers en attente (même transaction).
    promouvoir_attente(p_id_groupe, p_capacite - v_nb_confirmes, v_nb_promus);

    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20009, 'Groupe introuvable (id ' || p_id_groupe || ').');
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'La capacité doit être un entier strictement positif.');
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            RAISE;        -- ex. -20012 levée par trg_controle_capacite : message conservé
        END IF;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (capacité) : ' || SQLERRM);
END modifier_capacite_groupe;
/

-- Clôturer les inscriptions d'un groupe : plus aucune nouvelle demande acceptée
-- (les désistements et promotions restent possibles).
CREATE OR REPLACE PROCEDURE cloturer_inscriptions (
    p_id_groupe IN GROUPES.id_groupe%TYPE
)
IS
    e_introuvable EXCEPTION;
BEGIN
    UPDATE GROUPES
       SET statut = 'FERME'
     WHERE id_groupe = p_id_groupe;

    IF SQL%ROWCOUNT = 0 THEN
        RAISE e_introuvable;
    END IF;
    COMMIT;
EXCEPTION
    WHEN e_introuvable THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20009, 'Groupe introuvable (id ' || p_id_groupe || ').');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (clôture) : ' || SQLERRM);
END cloturer_inscriptions;
/

-- Rouvrir les inscriptions d'un groupe clôturé.
CREATE OR REPLACE PROCEDURE rouvrir_inscriptions (
    p_id_groupe IN GROUPES.id_groupe%TYPE
)
IS
    e_introuvable EXCEPTION;
BEGIN
    UPDATE GROUPES
       SET statut = 'OUVERT'
     WHERE id_groupe = p_id_groupe;

    IF SQL%ROWCOUNT = 0 THEN
        RAISE e_introuvable;
    END IF;
    COMMIT;
EXCEPTION
    WHEN e_introuvable THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20009, 'Groupe introuvable (id ' || p_id_groupe || ').');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (réouverture) : ' || SQLERRM);
END rouvrir_inscriptions;
/
