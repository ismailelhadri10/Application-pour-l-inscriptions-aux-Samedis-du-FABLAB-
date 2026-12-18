-- =====================================================================
-- 07_seed.sql  -  Samedis du FABLAB
-- Jeu de données de démonstration, inséré VIA LES PROCÉDURES (bloc anonyme)
-- pour que l'historique et les statuts soient produits par la vraie logique.
--   Comptes : admin@fablab.ma / Admin@2026
--             <prenom>.<nom>@etu.fablab.ma / Etudiant@2026
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON
SET SERVEROUTPUT ON

-- Compte du responsable FABLAB (hash BCrypt de "Admin@2026").
INSERT INTO APP_USERS (email, password_hash, role, id_etudiant)
VALUES ('admin@fablab.ma', '$2a$10$T4/wL3lb0vt/6pw5U4kTZO89nBU2m2bWhRdyD.ETd/eRwwnLya/r2', 'ADMIN', NULL);
COMMIT;

DECLARE
    -- Hash BCrypt de "Etudiant@2026" (même mot de passe pour les comptes de démo).
    c_hash_etudiant CONSTANT APP_USERS.password_hash%TYPE :=
        '$2a$10$fJfqiXLT15Wi72nALmMAhOatlQp7ADFBxN7DKkMPjDymybQkp8Ge2';

    TYPE t_ids IS TABLE OF NUMBER INDEX BY PLS_INTEGER;   -- table PL/SQL (collection)
    TYPE t_titres IS TABLE OF ATELIERS.titre%TYPE INDEX BY PLS_INTEGER;
    v_etu      t_ids;
    v_grp      t_ids;        -- v_grp((n° atelier - 1) * 3 + n° groupe)
    v_capa     t_ids;        -- capacité des groupes de chaque atelier
    v_titres   t_titres;
    v_atelier  ATELIERS.id_atelier%TYPE;
    v_statut   VARCHAR2(10); -- OUT de inscrire_etudiant : CONFIRMEE / EN_ATTENTE
    v_id_insc  INSCRIPTIONS.id_inscription%TYPE;
BEGIN
    -- 6 étudiants (+ leurs comptes) -------------------------------------
    ajouter_etudiant_avec_compte('El Amrani', 'Yassine', 'yassine.elamrani@etu.fablab.ma', 'Master DevOps et Cloud', c_hash_etudiant, v_etu(1));
    ajouter_etudiant_avec_compte('Benali',    'Salma',   'salma.benali@etu.fablab.ma',     'Master DevOps et Cloud', c_hash_etudiant, v_etu(2));
    ajouter_etudiant_avec_compte('Chakir',    'Omar',    'omar.chakir@etu.fablab.ma',      'Licence Informatique',   c_hash_etudiant, v_etu(3));
    ajouter_etudiant_avec_compte('Douiri',    'Imane',   'imane.douiri@etu.fablab.ma',     'Licence Informatique',   c_hash_etudiant, v_etu(4));
    ajouter_etudiant_avec_compte('El Fassi',  'Hamza',   'hamza.elfassi@etu.fablab.ma',    'Licence Physique',       c_hash_etudiant, v_etu(5));
    ajouter_etudiant_avec_compte('Ghazali',   'Nour',    'nour.ghazali@etu.fablab.ma',     'Master DevOps et Cloud', c_hash_etudiant, v_etu(6));

    -- Les 7 ateliers du sujet, 3 groupes chacun (un groupe par samedi). ----
    v_titres(1) := 'Atelier 1 — Anatomie d''un ordinateur (Découverte des composants matériels)';
    v_titres(2) := 'Atelier 2 — Démonter et remonter un ordinateur (En toute sécurité)';
    v_titres(3) := 'Atelier 3 — Installer un système d''exploitation';
    v_titres(4) := 'Atelier 4 — Diagnostic et maintenance d''un PC';
    v_titres(5) := 'Atelier 5 — Initiation à l''impression 3D';
    v_titres(6) := 'Atelier 6 — Architecture et objets connectés';
    v_titres(7) := 'Atelier 7 — Raspberry PI et systèmes embarqués';
    -- Petites capacités pour les démonstrations (impression 3D / Raspberry : 2 places).
    v_capa(1) := 3; v_capa(2) := 3; v_capa(3) := 3; v_capa(4) := 3;
    v_capa(5) := 2; v_capa(6) := 3; v_capa(7) := 2;

    FOR a IN 1 .. 7 LOOP
        ajouter_atelier(v_titres(a), v_atelier);
        FOR g IN 1 .. 3 LOOP
            -- Samedis : 9, 16, 23 janvier 2027 pour les ateliers 1-4, puis 30 janv., 6 et 13 févr.
            creer_groupe(v_atelier, 'Groupe ' || g,
                         DATE '2027-01-09' + 7 * (g - 1) + CASE WHEN a > 4 THEN 21 ELSE 0 END,
                         v_capa(a), v_grp((a - 1) * 3 + g));
        END LOOP;
    END LOOP;

    -- Inscriptions : Impression 3D (atelier 5) / Groupe 1 (capacité 2) devient complet --
    inscrire_etudiant(v_etu(1), v_grp(13), v_statut);  -- CONFIRMEE
    inscrire_etudiant(v_etu(2), v_grp(13), v_statut);  -- CONFIRMEE
    inscrire_etudiant(v_etu(3), v_grp(13), v_statut);  -- EN_ATTENTE (position 1)
    inscrire_etudiant(v_etu(4), v_grp(13), v_statut);  -- EN_ATTENTE (position 2)

    -- Raspberry PI (atelier 7) / Groupe 1 : il reste UNE place (démo des deux sessions).
    inscrire_etudiant(v_etu(1), v_grp(19), v_statut);  -- CONFIRMEE

    -- Anatomie (atelier 1) / Groupe 1 et un désistement pour alimenter l'historique.
    inscrire_etudiant(v_etu(5), v_grp(1), v_statut);   -- CONFIRMEE
    inscrire_etudiant(v_etu(6), v_grp(2), v_statut);   -- CONFIRMEE
    SELECT MAX(id_inscription) INTO v_id_insc
      FROM INSCRIPTIONS WHERE id_etudiant = v_etu(6) AND id_groupe = v_grp(2);
    annuler_inscription(v_id_insc);                    -- ANNULEE

    -- Installer un SE (atelier 3) et Objets connectés (atelier 6).
    inscrire_etudiant(v_etu(2), v_grp(7), v_statut);   -- CONFIRMEE
    inscrire_etudiant(v_etu(6), v_grp(16), v_statut);  -- CONFIRMEE

    DBMS_OUTPUT.PUT_LINE('Données de démonstration insérées.');
END;
/
