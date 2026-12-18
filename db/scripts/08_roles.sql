-- =====================================================================
-- 08_roles.sql  -  Samedis du FABLAB
-- Authentification et rôles AU NIVEAU DE LA BASE (principe du moindre privilège).
-- À exécuter en SYSDBA dans la PDB (FREEPDB1), APRÈS les scripts 01 à 07.
--
--   FABLAB                : propriétaire du schéma (utilisé par le backend)
--   FABLAB_ROLE_ETUDIANT  : lit ses écrans, s'inscrit, se désiste
--   FABLAB_ROLE_ADMIN     : gère ateliers/groupes/étudiants, lit tout
--   fablab_etud / fablab_resp : comptes Oracle de démonstration (SQL*Plus)
-- =====================================================================
SET DEFINE OFF
SET SERVEROUTPUT ON

ALTER SESSION SET CONTAINER = FREEPDB1;

-- Rend le script rejouable : suppression des rôles et utilisateurs de démo.
BEGIN
    FOR r IN (SELECT 'DROP USER ' || username || ' CASCADE' AS ordre
                FROM dba_users
               WHERE username IN ('FABLAB_ETUD', 'FABLAB_RESP')
              UNION ALL
              SELECT 'DROP ROLE ' || role
                FROM dba_roles
               WHERE role IN ('FABLAB_ROLE_ETUDIANT', 'FABLAB_ROLE_ADMIN')) LOOP
        EXECUTE IMMEDIATE r.ordre;
    END LOOP;
END;
/

CREATE ROLE FABLAB_ROLE_ETUDIANT;
CREATE ROLE FABLAB_ROLE_ADMIN;

-- ---------------------------------------------------------------------
-- Rôle ÉTUDIANT : uniquement les écrans étudiants et les deux actions.
-- ---------------------------------------------------------------------
GRANT CREATE SESSION TO FABLAB_ROLE_ETUDIANT;
GRANT SELECT  ON FABLAB.v_ecran_ateliers             TO FABLAB_ROLE_ETUDIANT;
GRANT SELECT  ON FABLAB.v_ecran_inscriptions_perso   TO FABLAB_ROLE_ETUDIANT;
GRANT EXECUTE ON FABLAB.inscrire_etudiant            TO FABLAB_ROLE_ETUDIANT;
GRANT EXECUTE ON FABLAB.annuler_inscription_etudiant TO FABLAB_ROLE_ETUDIANT;
GRANT EXECUTE ON FABLAB.fn_places_disponibles        TO FABLAB_ROLE_ETUDIANT;
GRANT EXECUTE ON FABLAB.fn_position_attente          TO FABLAB_ROLE_ETUDIANT;

-- ---------------------------------------------------------------------
-- Rôle RESPONSABLE : hérite du rôle étudiant + gestion et statistiques.
-- Aucun droit DELETE sur INSCRIPTIONS (RG10, en plus du trigger).
-- ---------------------------------------------------------------------
GRANT FABLAB_ROLE_ETUDIANT TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.ETUDIANTS                 TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.ATELIERS                  TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.GROUPES                   TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.INSCRIPTIONS              TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.HISTORIQUE_INSCRIPTIONS   TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.v_ecran_gestion_groupes   TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.v_ateliers_demandes       TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.v_historique_admin        TO FABLAB_ROLE_ADMIN;
GRANT SELECT ON FABLAB.v_stats_globales          TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.annuler_inscription      TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.ajouter_etudiant         TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.modifier_etudiant        TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.supprimer_etudiant       TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.ajouter_atelier          TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.modifier_atelier         TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.supprimer_atelier        TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.creer_groupe             TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.modifier_capacite_groupe TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.cloturer_inscriptions    TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.rouvrir_inscriptions     TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.fn_taux_remplissage      TO FABLAB_ROLE_ADMIN;
GRANT EXECUTE ON FABLAB.pkg_statistiques         TO FABLAB_ROLE_ADMIN;

-- ---------------------------------------------------------------------
-- Comptes Oracle de démonstration (mot de passe à changer en production).
-- ---------------------------------------------------------------------
CREATE USER fablab_etud IDENTIFIED BY "Etud#2026";
CREATE USER fablab_resp IDENTIFIED BY "Resp#2026";
GRANT FABLAB_ROLE_ETUDIANT TO fablab_etud;
GRANT FABLAB_ROLE_ADMIN    TO fablab_resp;

PROMPT Rôles FABLAB_ROLE_ETUDIANT / FABLAB_ROLE_ADMIN et comptes de démo créés.
