-- =====================================================================
-- 09_check.sql  -  Samedis du FABLAB
-- Script de vérification (à lancer en FABLAB, après 01..08) :
--   1. tous les objets du schéma sont VALID
--   2. scénario : remplissage -> attente -> désistement -> promotion -> historique
--   3. erreurs attendues : DELETE (ORA-20010), doublon (ORA-20003),
--      capacité trop basse (ORA-20012)
-- Le scénario utilise un atelier dédié "Vérification 09_check ..." :
-- les données de démonstration ne sont pas modifiées. Le script est rejouable.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON
SET SERVEROUTPUT ON SIZE UNLIMITED FORMAT WRAPPED
SET LINESIZE 160
SET PAGESIZE 100
COLUMN object_type FORMAT A15
COLUMN object_name FORMAT A32
COLUMN status      FORMAT A8

PROMPT
PROMPT ===== 1. Objets du schéma =====
SELECT object_type, object_name, status
  FROM user_objects
 WHERE object_type IN ('TABLE', 'SEQUENCE', 'INDEX', 'TRIGGER', 'FUNCTION',
                       'PROCEDURE', 'VIEW', 'PACKAGE', 'PACKAGE BODY')
 ORDER BY object_type, object_name;

SELECT COUNT(*) AS nb_objets_invalides FROM user_objects WHERE status <> 'VALID';

PROMPT
PROMPT ===== 2. Scénario et 3. erreurs attendues =====
DECLARE
    TYPE t_ids IS TABLE OF ETUDIANTS.id_etudiant%TYPE INDEX BY PLS_INTEGER;

    -- Curseur explicite : les trois premiers étudiants (sujets du test).
    CURSOR c_etudiants IS
        SELECT id_etudiant FROM ETUDIANTS ORDER BY id_etudiant FETCH FIRST 3 ROWS ONLY;

    -- Curseur paramétré : historique d'un groupe dans l'ordre chronologique.
    CURSOR c_histo (cp_id_groupe GROUPES.id_groupe%TYPE) IS
        SELECT h.id_inscription, i.id_etudiant, h.operation, h.ancien_statut, h.nouveau_statut
          FROM HISTORIQUE_INSCRIPTIONS h
          JOIN INSCRIPTIONS i ON i.id_inscription = h.id_inscription
         WHERE i.id_groupe = cp_id_groupe
         ORDER BY h.id_historique;

    v_etu       t_ids;
    v_atelier   ATELIERS.id_atelier%TYPE;
    v_groupe    GROUPES.id_groupe%TYPE;
    v_grp       t_ids;
    v_statut    INSCRIPTIONS.statut%TYPE;
    v_insc      t_ids;
    v_ligne     INSCRIPTIONS%ROWTYPE;
    v_nb_echecs PLS_INTEGER := 0;

    -- Procédure locale : affiche [OK] / [ECHEC] pour chaque vérification.
    PROCEDURE verifier (p_condition IN BOOLEAN, p_libelle IN VARCHAR2) IS
    BEGIN
        IF p_condition THEN
            DBMS_OUTPUT.PUT_LINE('[OK]    ' || p_libelle);
        ELSE
            DBMS_OUTPUT.PUT_LINE('[ECHEC] ' || p_libelle);
            v_nb_echecs := v_nb_echecs + 1;
        END IF;
    END verifier;

    FUNCTION statut_de (p_id IN INSCRIPTIONS.id_inscription%TYPE) RETURN VARCHAR2 IS
        v INSCRIPTIONS.statut%TYPE;
    BEGIN
        SELECT statut INTO v FROM INSCRIPTIONS WHERE id_inscription = p_id;
        RETURN v;
    END statut_de;

    FUNCTION derniere_insc (p_etu IN NUMBER, p_grp IN NUMBER) RETURN NUMBER IS
        v NUMBER;
    BEGIN
        SELECT MAX(id_inscription) INTO v
          FROM INSCRIPTIONS WHERE id_etudiant = p_etu AND id_groupe = p_grp;
        RETURN v;
    END derniere_insc;
BEGIN
    OPEN c_etudiants;
    FETCH c_etudiants BULK COLLECT INTO v_etu;
    CLOSE c_etudiants;
    verifier(v_etu.COUNT = 3, 'Trois étudiants disponibles pour le test');

    -- Préparation : un atelier et un groupe de capacité 1 dédiés au test.
    ajouter_atelier('Vérification 09_check ' || TO_CHAR(SYSTIMESTAMP, 'YYYY-MM-DD HH24:MI:SS.FF3'), v_atelier);
    creer_groupe(v_atelier, 'Groupe test', TRUNC(SYSDATE) + 7, 1, v_groupe);
    DBMS_OUTPUT.PUT_LINE('Atelier ' || v_atelier || ', groupe ' || v_groupe || ' (capacité 1)');

    -- RG05 : place libre -> CONFIRMEE
    inscrire_etudiant(v_etu(1), v_groupe, v_statut);
    v_insc(1) := derniere_insc(v_etu(1), v_groupe);
    verifier(v_statut = 'CONFIRMEE', 'Étudiant 1 -> CONFIRMEE (RG05)');

    -- RG06 / RG07 : groupe complet -> ATTENTE, positions 1 et 2
    inscrire_etudiant(v_etu(2), v_groupe, v_statut);
    v_insc(2) := derniere_insc(v_etu(2), v_groupe);
    verifier(v_statut = 'EN_ATTENTE' AND fn_position_attente(v_insc(2)) = 1, 'Étudiant 2 -> ATTENTE, position 1 (RG06, RG07)');

    inscrire_etudiant(v_etu(3), v_groupe, v_statut);
    v_insc(3) := derniere_insc(v_etu(3), v_groupe);
    verifier(v_statut = 'EN_ATTENTE' AND fn_position_attente(v_insc(3)) = 2, 'Étudiant 3 -> ATTENTE, position 2');
    verifier(fn_places_disponibles(v_groupe) = 0, 'Places disponibles = 0 (RG04)');

    -- RG08 : désistement du confirmé -> promotion du premier en attente
    annuler_inscription(v_insc(1));
    verifier(statut_de(v_insc(1)) = 'ANNULEE',   'Étudiant 1 -> ANNULEE (RG09)');
    verifier(statut_de(v_insc(2)) = 'CONFIRMEE', 'Étudiant 2 promu automatiquement (RG08)');
    verifier(fn_position_attente(v_insc(3)) = 1, 'Étudiant 3 remonte en position 1 (réorganisation)');

    -- Historique produit par trg_journal_inscriptions
    DBMS_OUTPUT.PUT_LINE('--- Historique du groupe ' || v_groupe || ' ---');
    FOR h IN c_histo(v_groupe) LOOP
        DBMS_OUTPUT.PUT_LINE('  insc ' || h.id_inscription || ' (étudiant ' || h.id_etudiant || ') : '
            || RPAD(h.operation, 12) || NVL(h.ancien_statut, '-') || ' -> ' || h.nouveau_statut);
    END LOOP;

    -- ORA-20010 : DELETE interdit (RG10)
    BEGIN
        DELETE FROM INSCRIPTIONS WHERE id_inscription = v_insc(1);
        verifier(FALSE, 'DELETE aurait dû être refusé');
    EXCEPTION
        WHEN OTHERS THEN
            verifier(SQLCODE = -20010, 'DELETE refusé : ' || REGEXP_SUBSTR(SQLERRM, '[^' || CHR(10) || ']+'));
    END;

    -- ORA-20003 : doublon d'inscription active (RG03 / RG11)
    BEGIN
        inscrire_etudiant(v_etu(2), v_groupe, v_statut);
        verifier(FALSE, 'Le doublon aurait dû être refusé');
    EXCEPTION
        WHEN OTHERS THEN
            verifier(SQLCODE = -20003, 'Doublon refusé : ' || REGEXP_SUBSTR(SQLERRM, '[^' || CHR(10) || ']+'));
    END;

    -- Hausse de capacité -> promotion de l'étudiant 3, puis baisse refusée (ORA-20012)
    modifier_capacite_groupe(v_groupe, 2);
    verifier(statut_de(v_insc(3)) = 'CONFIRMEE', 'Capacité 1 -> 2 : étudiant 3 promu');
    BEGIN
        modifier_capacite_groupe(v_groupe, 1);
        verifier(FALSE, 'La baisse de capacité aurait dû être refusée');
    EXCEPTION
        WHEN OTHERS THEN
            verifier(SQLCODE = -20012, 'Capacité sous les confirmés refusée : ' || REGEXP_SUBSTR(SQLERRM, '[^' || CHR(10) || ']+'));
    END;

    -- %ROWTYPE : relecture complète d'une inscription
    SELECT * INTO v_ligne FROM INSCRIPTIONS WHERE id_inscription = v_insc(1);
    verifier(v_ligne.statut = 'ANNULEE', 'L''inscription annulée est toujours en base (RG10)');

    -- Une seule place par atelier : 3 groupes de capacité 1 dans un 2e atelier de test.
    ajouter_atelier('Vérification 09_check (un atelier = une place) ' || TO_CHAR(SYSTIMESTAMP, 'YYYY-MM-DD HH24:MI:SS.FF3'), v_atelier);
    creer_groupe(v_atelier, 'B1', TRUNC(SYSDATE) + 7,  1, v_grp(1));
    creer_groupe(v_atelier, 'B2', TRUNC(SYSDATE) + 14, 1, v_grp(2));
    creer_groupe(v_atelier, 'B3', TRUNC(SYSDATE) + 21, 1, v_grp(3));

    inscrire_etudiant(v_etu(1), v_grp(1), v_statut);                       -- B1 complet
    inscrire_etudiant(v_etu(2), v_grp(1), v_statut);                       -- étudiant 2 attend en B1
    v_insc(4) := derniere_insc(v_etu(2), v_grp(1));
    verifier(v_statut = 'EN_ATTENTE', 'Étudiant 2 -> EN_ATTENTE en B1');

    inscrire_etudiant(v_etu(2), v_grp(2), v_statut);                       -- place libre en B2
    verifier(v_statut = 'CONFIRMEE', 'Étudiant 2 en attente en B1 peut demander B2 -> CONFIRMEE');
    verifier(statut_de(v_insc(4)) = 'ANNULEE', 'Son attente en B1 est annulée automatiquement');

    BEGIN
        inscrire_etudiant(v_etu(2), v_grp(3), v_statut);
        verifier(FALSE, 'Un 2e groupe du même atelier aurait dû être refusé');
    EXCEPTION
        WHEN OTHERS THEN
            verifier(SQLCODE = -20017, 'Déjà confirmé dans l''atelier -> refusé : ' || REGEXP_SUBSTR(SQLERRM, '[^' || CHR(10) || ']+'));
    END;

    inscrire_etudiant(v_etu(3), v_grp(1), v_statut);                       -- attente en B1
    v_insc(5) := derniere_insc(v_etu(3), v_grp(1));
    verifier(fn_position_attente(v_insc(5)) = 1, 'Étudiant 3 position 1 en B1 (l''attente annulée ne compte plus)');
    inscrire_etudiant(v_etu(3), v_grp(2), v_statut);                       -- attente en B2 (complet)
    v_insc(6) := derniere_insc(v_etu(3), v_grp(2));

    annuler_inscription(derniere_insc(v_etu(1), v_grp(1)));                -- désistement en B1
    verifier(statut_de(v_insc(5)) = 'CONFIRMEE', 'Étudiant 3 promu en B1');
    verifier(statut_de(v_insc(6)) = 'ANNULEE',   'Son attente en B2 est annulée dans la même transaction');

    DBMS_OUTPUT.PUT_LINE('');
    IF v_nb_echecs = 0 THEN
        DBMS_OUTPUT.PUT_LINE('===> TOUTES LES VÉRIFICATIONS SONT PASSÉES');
    ELSE
        DBMS_OUTPUT.PUT_LINE('===> ' || v_nb_echecs || ' VÉRIFICATION(S) EN ÉCHEC');
    END IF;
END;
/

PROMPT
PROMPT ===== Rapport du package pkg_statistiques =====
EXEC pkg_statistiques.afficher_rapport
