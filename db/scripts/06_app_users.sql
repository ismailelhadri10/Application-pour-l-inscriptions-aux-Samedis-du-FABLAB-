-- =====================================================================
-- 06_app_users.sql  -  Samedis du FABLAB
-- Comptes de connexion de l'APPLICATION (authentification JWT du backend).
--   role ADMIN    : responsable du FABLAB (id_etudiant NULL)
--   role ETUDIANT : rattaché à une ligne de ETUDIANTS
-- Le mot de passe n'est jamais stocké en clair : hash BCrypt calculé par le backend.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

CREATE SEQUENCE seq_app_users START WITH 1 INCREMENT BY 1 NOCACHE;

CREATE TABLE APP_USERS (
    id             NUMBER(10)    CONSTRAINT pk_app_users PRIMARY KEY,
    email          VARCHAR2(120) CONSTRAINT nn_app_users_email NOT NULL,
    password_hash  VARCHAR2(100) CONSTRAINT nn_app_users_hash NOT NULL,
    role           VARCHAR2(10)  CONSTRAINT nn_app_users_role NOT NULL,
    id_etudiant    NUMBER(10),
    CONSTRAINT uq_app_users_email UNIQUE (email),
    CONSTRAINT ck_app_users_role  CHECK (role IN ('ADMIN', 'ETUDIANT')),
    -- Un compte ETUDIANT est lié à un étudiant ; un compte ADMIN ne l'est pas.
    CONSTRAINT ck_app_users_lien  CHECK (
        (role = 'ETUDIANT' AND id_etudiant IS NOT NULL) OR
        (role = 'ADMIN'    AND id_etudiant IS NULL)),
    -- Supprimer un étudiant (sans inscription) supprime aussi son compte.
    CONSTRAINT fk_app_users_etudiant FOREIGN KEY (id_etudiant)
        REFERENCES ETUDIANTS (id_etudiant) ON DELETE CASCADE
);

CREATE OR REPLACE TRIGGER trg_bi_app_users
BEFORE INSERT ON APP_USERS
FOR EACH ROW
BEGIN
    IF :NEW.id IS NULL THEN
        :NEW.id := seq_app_users.NEXTVAL;
    END IF;
    :NEW.email := LOWER(TRIM(:NEW.email));
    :NEW.role  := UPPER(:NEW.role);
END;
/

-- ---------------------------------------------------------------------
-- ajouter_etudiant_avec_compte : crée l'étudiant ET son compte de connexion
-- dans UNE SEULE transaction (RG12) : soit les deux, soit aucun.
-- Le SAVEPOINT illustre un retour partiel possible avant le COMMIT.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE ajouter_etudiant_avec_compte (
    p_nom           IN  ETUDIANTS.nom%TYPE,
    p_prenom        IN  ETUDIANTS.prenom%TYPE,
    p_email         IN  ETUDIANTS.email%TYPE,
    p_filiere       IN  ETUDIANTS.filiere%TYPE,
    p_password_hash IN  APP_USERS.password_hash%TYPE,
    p_id_etudiant   OUT ETUDIANTS.id_etudiant%TYPE
)
IS
    e_donnees_invalides EXCEPTION;
BEGIN
    IF TRIM(p_nom) IS NULL OR TRIM(p_prenom) IS NULL
       OR TRIM(p_email) IS NULL OR p_password_hash IS NULL THEN
        RAISE e_donnees_invalides;
    END IF;

    SAVEPOINT avant_etudiant;

    INSERT INTO ETUDIANTS (nom, prenom, email, filiere)
    VALUES (TRIM(p_nom), TRIM(p_prenom), p_email, TRIM(p_filiere))
    RETURNING id_etudiant INTO p_id_etudiant;

    INSERT INTO APP_USERS (email, password_hash, role, id_etudiant)
    VALUES (p_email, p_password_hash, 'ETUDIANT', p_id_etudiant);

    COMMIT;
EXCEPTION
    WHEN e_donnees_invalides THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20015, 'Nom, prénom, email et mot de passe sont obligatoires.');
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK TO avant_etudiant;   -- annule l'étudiant déjà inséré
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20011, 'L''email ' || LOWER(TRIM(p_email)) || ' est déjà utilisé.');
    WHEN OTHERS THEN
        ROLLBACK;
        RAISE_APPLICATION_ERROR(-20099, 'Erreur inattendue (création du compte) : ' || SQLERRM);
END ajouter_etudiant_avec_compte;
/

-- Le compte suit l'email de l'étudiant lorsqu'il est modifié par le responsable.
CREATE OR REPLACE TRIGGER trg_au_etudiants_email
AFTER UPDATE OF email ON ETUDIANTS
FOR EACH ROW
WHEN (NEW.email <> OLD.email)
BEGIN
    UPDATE APP_USERS
       SET email = :NEW.email
     WHERE id_etudiant = :NEW.id_etudiant;
END;
/
