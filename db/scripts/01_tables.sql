-- =====================================================================
-- 01_tables.sql  -  Samedis du FABLAB
-- Création des séquences, des tables, des contraintes et des index.
-- À exécuter avec l'utilisateur propriétaire du schéma (FABLAB).
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

-- ---------------------------------------------------------------------
-- Séquences : une par table (les clés sont posées par les triggers trg_bi_*)
-- ---------------------------------------------------------------------
CREATE SEQUENCE seq_etudiants   START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_ateliers    START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_groupes     START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_inscriptions START WITH 1 INCREMENT BY 1 NOCACHE;
CREATE SEQUENCE seq_historique  START WITH 1 INCREMENT BY 1 NOCACHE;

-- ---------------------------------------------------------------------
-- ETUDIANTS : un email ne peut appartenir qu'à un seul étudiant.
-- ---------------------------------------------------------------------
CREATE TABLE ETUDIANTS (
    id_etudiant  NUMBER(10)    CONSTRAINT pk_etudiants PRIMARY KEY,
    nom          VARCHAR2(50)  CONSTRAINT nn_etudiants_nom NOT NULL,
    prenom       VARCHAR2(50)  CONSTRAINT nn_etudiants_prenom NOT NULL,
    email        VARCHAR2(120) CONSTRAINT nn_etudiants_email NOT NULL,
    filiere      VARCHAR2(80),
    CONSTRAINT uq_etudiants_email UNIQUE (email)
);

-- ---------------------------------------------------------------------
-- ATELIERS : un atelier (ex. "Initiation à l'impression 3D").
-- ---------------------------------------------------------------------
CREATE TABLE ATELIERS (
    id_atelier     NUMBER(10)    CONSTRAINT pk_ateliers PRIMARY KEY,
    titre          VARCHAR2(150) CONSTRAINT nn_ateliers_titre NOT NULL,
    date_creation  DATE          DEFAULT SYSDATE CONSTRAINT nn_ateliers_date NOT NULL
);

-- ---------------------------------------------------------------------
-- GROUPES
-- RG01 : un atelier possède plusieurs groupes (FK id_atelier).
-- RG02 : chaque groupe possède une capacité maximale (> 0).
-- statut : OUVERT (inscriptions possibles) ou FERME (clôturé).
-- ---------------------------------------------------------------------
CREATE TABLE GROUPES (
    id_groupe     NUMBER(10)   CONSTRAINT pk_groupes PRIMARY KEY,
    id_atelier    NUMBER(10)   CONSTRAINT nn_groupes_atelier NOT NULL,
    nom_groupe    VARCHAR2(50) CONSTRAINT nn_groupes_nom NOT NULL,
    date_atelier  DATE         CONSTRAINT nn_groupes_date NOT NULL,
    capacite      NUMBER(4)    CONSTRAINT nn_groupes_capacite NOT NULL,
    statut        VARCHAR2(10) DEFAULT 'OUVERT' CONSTRAINT nn_groupes_statut NOT NULL,
    CONSTRAINT fk_groupes_atelier  FOREIGN KEY (id_atelier) REFERENCES ATELIERS (id_atelier),
    CONSTRAINT ck_groupes_capacite CHECK (capacite > 0),
    CONSTRAINT ck_groupes_statut   CHECK (statut IN ('OUVERT', 'FERME')),
    CONSTRAINT uq_groupes_nom      UNIQUE (id_atelier, nom_groupe)
);

-- ---------------------------------------------------------------------
-- INSCRIPTIONS
-- statut : CONFIRMEE (place obtenue), ATTENTE (liste d'attente), ANNULEE (désistement).
-- RG07 : date_demande (TIMESTAMP) fixe l'ordre de la liste d'attente.
-- RG10 : pas de ON DELETE CASCADE, une inscription n'est jamais supprimée.
-- ---------------------------------------------------------------------
CREATE TABLE INSCRIPTIONS (
    id_inscription  NUMBER(10)   CONSTRAINT pk_inscriptions PRIMARY KEY,
    id_etudiant     NUMBER(10)   CONSTRAINT nn_insc_etudiant NOT NULL,
    id_groupe       NUMBER(10)   CONSTRAINT nn_insc_groupe NOT NULL,
    date_demande    TIMESTAMP    DEFAULT SYSTIMESTAMP CONSTRAINT nn_insc_date NOT NULL,
    statut          VARCHAR2(10) CONSTRAINT nn_insc_statut NOT NULL,
    CONSTRAINT fk_insc_etudiant FOREIGN KEY (id_etudiant) REFERENCES ETUDIANTS (id_etudiant),
    CONSTRAINT fk_insc_groupe   FOREIGN KEY (id_groupe)   REFERENCES GROUPES (id_groupe),
    CONSTRAINT ck_insc_statut   CHECK (statut IN ('CONFIRMEE', 'ATTENTE', 'ANNULEE'))
);

-- RG03 / RG11 : une seule inscription ACTIVE (CONFIRMEE ou ATTENTE) par étudiant et par groupe.
-- Index unique "fonctionnel" : pour une ligne ANNULEE les deux expressions valent NULL,
-- et Oracle n'indexe pas une clé entièrement NULL -> un étudiant peut se réinscrire après
-- un désistement, mais jamais avoir deux inscriptions actives dans le même groupe.
CREATE UNIQUE INDEX ux_inscription_active ON INSCRIPTIONS (
    CASE WHEN statut IN ('CONFIRMEE', 'ATTENTE') THEN id_etudiant END,
    CASE WHEN statut IN ('CONFIRMEE', 'ATTENTE') THEN id_groupe   END
);

-- Index de performance : comptage des confirmés et parcours de la file d'attente (RG07).
CREATE INDEX ix_insc_groupe_statut ON INSCRIPTIONS (id_groupe, statut, date_demande, id_inscription);
CREATE INDEX ix_insc_etudiant      ON INSCRIPTIONS (id_etudiant);
CREATE INDEX ix_groupes_atelier    ON GROUPES (id_atelier);

-- ---------------------------------------------------------------------
-- HISTORIQUE_INSCRIPTIONS : journal alimenté UNIQUEMENT par trg_journal_inscriptions.
-- operation : INSCRIPTION / ANNULATION / PROMOTION / MODIFICATION
-- ---------------------------------------------------------------------
CREATE TABLE HISTORIQUE_INSCRIPTIONS (
    id_historique   NUMBER(10)   CONSTRAINT pk_historique PRIMARY KEY,
    id_inscription  NUMBER(10)   CONSTRAINT nn_hist_inscription NOT NULL,
    ancien_statut   VARCHAR2(10),
    nouveau_statut  VARCHAR2(10) CONSTRAINT nn_hist_nouveau NOT NULL,
    date_operation  TIMESTAMP    DEFAULT SYSTIMESTAMP CONSTRAINT nn_hist_date NOT NULL,
    operation       VARCHAR2(20) CONSTRAINT nn_hist_operation NOT NULL,
    CONSTRAINT fk_hist_inscription FOREIGN KEY (id_inscription) REFERENCES INSCRIPTIONS (id_inscription),
    CONSTRAINT ck_hist_operation CHECK (operation IN ('INSCRIPTION', 'ANNULATION', 'PROMOTION', 'MODIFICATION'))
);

CREATE INDEX ix_hist_inscription ON HISTORIQUE_INSCRIPTIONS (id_inscription);

COMMENT ON TABLE ETUDIANTS               IS 'Étudiants de la faculté pouvant s''inscrire aux ateliers';
COMMENT ON TABLE ATELIERS                IS 'Ateliers des Samedis du FABLAB';
COMMENT ON TABLE GROUPES                 IS 'Groupes d''un atelier (RG01) avec capacité maximale (RG02)';
COMMENT ON TABLE INSCRIPTIONS            IS 'Demandes d''inscription, jamais supprimées (RG10)';
COMMENT ON TABLE HISTORIQUE_INSCRIPTIONS IS 'Journal des changements de statut (trigger)';
