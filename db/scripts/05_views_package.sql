-- =====================================================================
-- 05_views_package.sql  -  Samedis du FABLAB
-- Vues = "écrans" de l'application (lecture seule) + package de statistiques.
-- Le backend lit UNIQUEMENT ces vues : aucun calcul métier côté Java.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

-- ---------------------------------------------------------------------
-- Écran des ateliers (étudiant) : chaque atelier avec ses groupes et
-- les places disponibles (fonction fn_places_disponibles).
-- LEFT JOIN : un atelier sans groupe apparaît quand même.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ecran_ateliers AS
SELECT a.id_atelier,
       a.titre,
       a.date_creation,
       g.id_groupe,
       g.nom_groupe,
       g.date_atelier,
       g.capacite,
       g.statut                                                       AS statut_groupe,
       (SELECT COUNT(*) FROM INSCRIPTIONS i
         WHERE i.id_groupe = g.id_groupe AND i.statut = 'CONFIRMEE')   AS nb_confirmes,
       (SELECT COUNT(*) FROM INSCRIPTIONS i
         WHERE i.id_groupe = g.id_groupe AND i.statut = 'ATTENTE')     AS nb_attente,
       fn_places_disponibles(g.id_groupe)                             AS places_disponibles
  FROM ATELIERS a
  LEFT JOIN GROUPES g ON g.id_atelier = a.id_atelier;

-- ---------------------------------------------------------------------
-- Écran de gestion des groupes (responsable) : compteurs par statut,
-- places disponibles et taux de remplissage.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ecran_gestion_groupes AS
SELECT g.id_groupe,
       g.id_atelier,
       a.titre                                                         AS titre_atelier,
       g.nom_groupe,
       g.date_atelier,
       g.capacite,
       g.statut,
       NVL(SUM(CASE WHEN i.statut = 'CONFIRMEE' THEN 1 END), 0)        AS nb_confirmes,
       NVL(SUM(CASE WHEN i.statut = 'ATTENTE'   THEN 1 END), 0)        AS nb_attente,
       NVL(SUM(CASE WHEN i.statut = 'ANNULEE'   THEN 1 END), 0)        AS nb_annulees,
       fn_places_disponibles(g.id_groupe)                              AS places_disponibles,
       fn_taux_remplissage(g.id_groupe)                                AS taux_remplissage
  FROM GROUPES g
  JOIN ATELIERS a          ON a.id_atelier = g.id_atelier
  LEFT JOIN INSCRIPTIONS i ON i.id_groupe  = g.id_groupe
 GROUP BY g.id_groupe, g.id_atelier, a.titre, g.nom_groupe, g.date_atelier, g.capacite, g.statut;

-- ---------------------------------------------------------------------
-- Écran des inscriptions personnelles : groupe choisi, date de l'atelier,
-- statut et position dans la liste d'attente (fn_position_attente).
-- Filtré par id_etudiant côté étudiant ; lu en entier côté responsable
-- (inscrits, désistés, en attente).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ecran_inscriptions_perso AS
SELECT i.id_inscription,
       i.id_etudiant,
       e.nom,
       e.prenom,
       e.email,
       e.filiere,
       a.id_atelier,
       a.titre                              AS titre_atelier,
       g.id_groupe,
       g.nom_groupe,
       g.date_atelier,
       i.date_demande,
       i.statut,
       fn_position_attente(i.id_inscription) AS position_attente
  FROM INSCRIPTIONS i
  JOIN ETUDIANTS e ON e.id_etudiant = i.id_etudiant
  JOIN GROUPES   g ON g.id_groupe   = i.id_groupe
  JOIN ATELIERS  a ON a.id_atelier  = g.id_atelier;

-- ---------------------------------------------------------------------
-- Ateliers les plus demandés (statistiques) : toutes les demandes
-- comptent, y compris celles annulées ensuite. RANK() donne le classement.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ateliers_demandes AS
SELECT a.id_atelier,
       a.titre,
       COUNT(i.id_inscription)                                     AS nb_demandes,
       NVL(SUM(CASE WHEN i.statut = 'CONFIRMEE' THEN 1 END), 0)    AS nb_confirmees,
       NVL(SUM(CASE WHEN i.statut = 'ATTENTE'   THEN 1 END), 0)    AS nb_attente,
       NVL(SUM(CASE WHEN i.statut = 'ANNULEE'   THEN 1 END), 0)    AS nb_annulees,
       RANK() OVER (ORDER BY COUNT(i.id_inscription) DESC)         AS rang
  FROM ATELIERS a
  LEFT JOIN GROUPES g      ON g.id_atelier = a.id_atelier
  LEFT JOIN INSCRIPTIONS i ON i.id_groupe  = g.id_groupe
 GROUP BY a.id_atelier, a.titre;

-- ---------------------------------------------------------------------
-- Historique lisible pour le responsable : qui, quel atelier/groupe,
-- quelle opération (INSCRIPTION / ANNULATION / PROMOTION), quand.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_historique_admin AS
SELECT h.id_historique,
       h.id_inscription,
       e.id_etudiant,
       e.nom || ' ' || e.prenom AS etudiant,
       e.email,
       a.titre                  AS titre_atelier,
       g.nom_groupe,
       h.operation,
       h.ancien_statut,
       h.nouveau_statut,
       h.date_operation
  FROM HISTORIQUE_INSCRIPTIONS h
  JOIN INSCRIPTIONS i ON i.id_inscription = h.id_inscription
  JOIN ETUDIANTS    e ON e.id_etudiant    = i.id_etudiant
  JOIN GROUPES      g ON g.id_groupe      = i.id_groupe
  JOIN ATELIERS     a ON a.id_atelier     = g.id_atelier;

-- ---------------------------------------------------------------------
-- Indicateurs globaux du tableau de bord (une seule ligne).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_stats_globales AS
SELECT (SELECT COUNT(*) FROM ETUDIANTS)                                   AS nb_etudiants,
       (SELECT COUNT(*) FROM ATELIERS)                                    AS nb_ateliers,
       (SELECT COUNT(*) FROM GROUPES)                                     AS nb_groupes,
       (SELECT COUNT(*) FROM INSCRIPTIONS WHERE statut = 'CONFIRMEE')     AS nb_confirmees,
       (SELECT COUNT(*) FROM INSCRIPTIONS WHERE statut = 'ATTENTE')       AS nb_attente,
       (SELECT COUNT(*) FROM INSCRIPTIONS WHERE statut = 'ANNULEE')       AS nb_annulees,
       (SELECT NVL(SUM(capacite), 0) FROM GROUPES)                        AS capacite_totale,
       ROUND(100 * (SELECT COUNT(*) FROM INSCRIPTIONS WHERE statut = 'CONFIRMEE')
                 / NULLIF((SELECT SUM(capacite) FROM GROUPES), 0), 1)    AS taux_remplissage_global
  FROM DUAL;

-- =====================================================================
-- PACKAGE pkg_statistiques : regroupe les traitements de statistiques.
-- Spécification (partie publique) puis corps (implémentation).
-- =====================================================================
CREATE OR REPLACE PACKAGE pkg_statistiques AS
    -- Nombre d'inscriptions d'un statut donné dans un groupe.
    FUNCTION nb_inscriptions (
        p_id_groupe IN GROUPES.id_groupe%TYPE,
        p_statut    IN INSCRIPTIONS.statut%TYPE
    ) RETURN NUMBER;

    -- Rapport texte (DBMS_OUTPUT) : remplissage de tous les groupes.
    PROCEDURE afficher_rapport;
END pkg_statistiques;
/

CREATE OR REPLACE PACKAGE BODY pkg_statistiques AS

    FUNCTION nb_inscriptions (
        p_id_groupe IN GROUPES.id_groupe%TYPE,
        p_statut    IN INSCRIPTIONS.statut%TYPE
    ) RETURN NUMBER
    IS
        v_nb NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_nb
          FROM INSCRIPTIONS
         WHERE id_groupe = p_id_groupe
           AND statut    = UPPER(p_statut);
        RETURN v_nb;
    END nb_inscriptions;

    PROCEDURE afficher_rapport
    IS
        -- Curseur explicite parcouru avec OPEN / FETCH / CLOSE.
        CURSOR c_groupes IS
            SELECT g.id_groupe, a.titre, g.nom_groupe, g.capacite, g.statut
              FROM GROUPES g
              JOIN ATELIERS a ON a.id_atelier = g.id_atelier
             ORDER BY a.titre, g.nom_groupe;

        v_ligne c_groupes%ROWTYPE;   -- %ROWTYPE basé sur un curseur
    BEGIN
        DBMS_OUTPUT.PUT_LINE('=== Rapport de remplissage des groupes ===');
        OPEN c_groupes;
        LOOP
            FETCH c_groupes INTO v_ligne;
            EXIT WHEN c_groupes%NOTFOUND;
            DBMS_OUTPUT.PUT_LINE(
                RPAD(v_ligne.titre, 50) || ' | ' || RPAD(v_ligne.nom_groupe, 12)
                || ' | confirmés ' || nb_inscriptions(v_ligne.id_groupe, 'CONFIRMEE')
                || '/' || v_ligne.capacite
                || ' | attente ' || nb_inscriptions(v_ligne.id_groupe, 'ATTENTE')
                || ' | ' || fn_taux_remplissage(v_ligne.id_groupe) || ' %'
                || ' | ' || v_ligne.statut);
        END LOOP;
        DBMS_OUTPUT.PUT_LINE(c_groupes%ROWCOUNT || ' groupe(s).');
        CLOSE c_groupes;
    END afficher_rapport;

END pkg_statistiques;
/
