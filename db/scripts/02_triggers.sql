-- =====================================================================
-- 02_triggers.sql  -  Samedis du FABLAB
-- Triggers : clés et valeurs par défaut, journalisation, interdictions.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

-- ---------------------------------------------------------------------
-- trg_bi_* : BEFORE INSERT FOR EACH ROW
-- Attribuent la clé primaire depuis la séquence si elle n'est pas fournie
-- et normalisent certaines valeurs (:NEW est modifiable dans un BEFORE).
-- ---------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_bi_etudiants
BEFORE INSERT ON ETUDIANTS
FOR EACH ROW
BEGIN
    IF :NEW.id_etudiant IS NULL THEN
        :NEW.id_etudiant := seq_etudiants.NEXTVAL;
    END IF;
    -- Email normalisé : la contrainte UNIQUE ne doit pas dépendre de la casse.
    :NEW.email := LOWER(TRIM(:NEW.email));
END;
/

CREATE OR REPLACE TRIGGER trg_bi_ateliers
BEFORE INSERT ON ATELIERS
FOR EACH ROW
BEGIN
    IF :NEW.id_atelier IS NULL THEN
        :NEW.id_atelier := seq_ateliers.NEXTVAL;
    END IF;
    IF :NEW.date_creation IS NULL THEN
        :NEW.date_creation := SYSDATE;
    END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_bi_groupes
BEFORE INSERT ON GROUPES
FOR EACH ROW
BEGIN
    IF :NEW.id_groupe IS NULL THEN
        :NEW.id_groupe := seq_groupes.NEXTVAL;
    END IF;
    -- Un nouveau groupe est ouvert par défaut ; on force les majuscules.
    :NEW.statut := UPPER(NVL(:NEW.statut, 'OUVERT'));
END;
/

CREATE OR REPLACE TRIGGER trg_bi_inscriptions
BEFORE INSERT ON INSCRIPTIONS
FOR EACH ROW
BEGIN
    IF :NEW.id_inscription IS NULL THEN
        :NEW.id_inscription := seq_inscriptions.NEXTVAL;
    END IF;
    -- RG07 : l'horodatage de la demande fixe l'ordre de la liste d'attente.
    IF :NEW.date_demande IS NULL THEN
        :NEW.date_demande := SYSTIMESTAMP;
    END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_bi_historique
BEFORE INSERT ON HISTORIQUE_INSCRIPTIONS
FOR EACH ROW
BEGIN
    IF :NEW.id_historique IS NULL THEN
        :NEW.id_historique := seq_historique.NEXTVAL;
    END IF;
    IF :NEW.date_operation IS NULL THEN
        :NEW.date_operation := SYSTIMESTAMP;
    END IF;
END;
/

-- ---------------------------------------------------------------------
-- trg_journal_inscriptions : AFTER INSERT OR UPDATE OF statut FOR EACH ROW
-- Journalise chaque changement de statut dans HISTORIQUE_INSCRIPTIONS.
--   INSERT                       -> INSCRIPTION   (ancien statut NULL)
--   UPDATE ... -> ANNULEE        -> ANNULATION    (RG09)
--   UPDATE ATTENTE -> CONFIRMEE  -> PROMOTION     (RG08)
--   autre changement             -> MODIFICATION
-- Le trigger s'exécute dans la MÊME transaction que l'opération :
-- si la procédure fait ROLLBACK, la ligne d'historique disparaît aussi.
-- ---------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_journal_inscriptions
AFTER INSERT OR UPDATE OF statut ON INSCRIPTIONS
FOR EACH ROW
DECLARE
    v_operation HISTORIQUE_INSCRIPTIONS.operation%TYPE;
BEGIN
    IF INSERTING THEN
        v_operation := 'INSCRIPTION';
        INSERT INTO HISTORIQUE_INSCRIPTIONS (id_inscription, ancien_statut, nouveau_statut, operation)
        VALUES (:NEW.id_inscription, NULL, :NEW.statut, v_operation);

    ELSIF UPDATING THEN
        -- On ne journalise que les vrais changements de statut.
        IF :OLD.statut <> :NEW.statut THEN
            IF :NEW.statut = 'ANNULEE' THEN
                v_operation := 'ANNULATION';
            ELSIF :OLD.statut = 'ATTENTE' AND :NEW.statut = 'CONFIRMEE' THEN
                v_operation := 'PROMOTION';
            ELSE
                v_operation := 'MODIFICATION';
            END IF;

            INSERT INTO HISTORIQUE_INSCRIPTIONS (id_inscription, ancien_statut, nouveau_statut, operation)
            VALUES (:NEW.id_inscription, :OLD.statut, :NEW.statut, v_operation);
        END IF;
    END IF;
END;
/

-- ---------------------------------------------------------------------
-- trg_interdire_suppression_insc : BEFORE DELETE FOR EACH ROW
-- RG10 : une inscription (même annulée) ne doit jamais être supprimée.
-- ---------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_interdire_suppression_insc
BEFORE DELETE ON INSCRIPTIONS
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20010,
        'Suppression interdite : l''inscription n° ' || :OLD.id_inscription
        || ' doit être conservée (utilisez l''annulation).');
END;
/

-- ---------------------------------------------------------------------
-- trg_controle_capacite : BEFORE UPDATE OF capacite ON GROUPES FOR EACH ROW
-- RG04 : un groupe ne peut jamais dépasser sa capacité ; on refuse donc de
-- descendre la capacité sous le nombre d'inscrits CONFIRMEE.
-- (Lecture de INSCRIPTIONS depuis un trigger de GROUPES : pas de table mutante.)
-- ---------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_controle_capacite
BEFORE UPDATE OF capacite ON GROUPES
FOR EACH ROW
DECLARE
    v_nb_confirmes NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_nb_confirmes
      FROM INSCRIPTIONS
     WHERE id_groupe = :NEW.id_groupe
       AND statut = 'CONFIRMEE';

    IF :NEW.capacite < v_nb_confirmes THEN
        RAISE_APPLICATION_ERROR(-20012,
            'Capacité refusée : ' || :NEW.capacite || ' places pour '
            || v_nb_confirmes || ' inscriptions confirmées dans le groupe.');
    END IF;
END;
/
