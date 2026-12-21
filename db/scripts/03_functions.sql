-- =====================================================================
-- 03_functions.sql  -  Samedis du FABLAB
-- Fonctions de lecture (sans DML) : utilisables dans les vues et les SELECT.
-- Convention : un identifiant inexistant -> NO_DATA_FOUND -> RETURN NULL.
-- =====================================================================
SET DEFINE OFF
SET SQLBLANKLINES ON

-- ---------------------------------------------------------------------
-- fn_places_disponibles : capacité - nombre de CONFIRMEE (RG02, RG04, RG05)
-- kan7sbo capacite totale mn b3d kan9sso mna les places confirmee , bach n7sslo 
-- fl5r ela les places dispo
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_places_disponibles (
    p_id_groupe IN GROUPES.id_groupe%TYPE
) RETURN NUMBER
IS
    v_capacite     GROUPES.capacite%TYPE;
    v_nb_confirmes NUMBER;
BEGIN
    SELECT capacite
      INTO v_capacite
      FROM GROUPES
     WHERE id_groupe = p_id_groupe;

    SELECT COUNT(*)
      INTO v_nb_confirmes
      FROM INSCRIPTIONS
     WHERE id_groupe = p_id_groupe
       AND statut = 'CONFIRMEE';

    RETURN v_capacite - v_nb_confirmes;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RETURN NULL;
END fn_places_disponibles;
/

-- ---------------------------------------------------------------------
-- fn_taux_remplissage : pourcentage de places occupées (statistiques)
-- kan7ssbo nissba % dyal les places occupées bach nst3mlohom f dashboard
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_taux_remplissage (
    p_id_groupe IN GROUPES.id_groupe%TYPE
) RETURN NUMBER
IS
    v_capacite     GROUPES.capacite%TYPE;
    v_nb_confirmes NUMBER;
BEGIN
    SELECT capacite
      INTO v_capacite
      FROM GROUPES
     WHERE id_groupe = p_id_groupe;

    SELECT COUNT(*)
      INTO v_nb_confirmes
      FROM INSCRIPTIONS
     WHERE id_groupe = p_id_groupe
       AND statut = 'CONFIRMEE';

    RETURN ROUND(v_nb_confirmes * 100 / v_capacite, 1);
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RETURN NULL;
    WHEN ZERO_DIVIDE THEN
        RETURN 0;
END fn_taux_remplissage;
/

-- ---------------------------------------------------------------------
-- fn_position_attente : rang d'une inscription dans la liste d'attente.
-- RG07 : ordre = date_demande puis id_inscription.
-- La position est CALCULÉE (pas stockée) : après une promotion, les positions
-- des autres étudiants sont donc automatiquement "réorganisées".
-- Utilise un CURSEUR EXPLICITE PARAMÉTRÉ (OPEN / FETCH / CLOSE).
-- Retourne NULL si l'inscription n'existe pas ou n'est pas en ATTENTE.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_position_attente (
    p_id_inscription IN INSCRIPTIONS.id_inscription%TYPE
) RETURN NUMBER
IS
    -- Curseur explicite paramétré : la file d'attente ordonnée d'un groupe.
    CURSOR c_file_attente (cp_id_groupe INSCRIPTIONS.id_groupe%TYPE) IS
        SELECT id_inscription
          FROM INSCRIPTIONS
         WHERE id_groupe = cp_id_groupe
           AND statut = 'ATTENTE'
         ORDER BY date_demande, id_inscription;

    v_id_groupe  INSCRIPTIONS.id_groupe%TYPE;
    v_statut     INSCRIPTIONS.statut%TYPE;
    v_id_courant INSCRIPTIONS.id_inscription%TYPE;
    v_position   NUMBER := 0;
BEGIN
    SELECT id_groupe, statut
      INTO v_id_groupe, v_statut
      FROM INSCRIPTIONS
     WHERE id_inscription = p_id_inscription;

    IF v_statut <> 'ATTENTE' THEN
        RETURN NULL;
    END IF;

    OPEN c_file_attente(v_id_groupe);
    LOOP
        FETCH c_file_attente INTO v_id_courant;
        EXIT WHEN c_file_attente%NOTFOUND;
        v_position := v_position + 1;
        IF v_id_courant = p_id_inscription THEN
            CLOSE c_file_attente;
            RETURN v_position;
        END IF;
    END LOOP;
    CLOSE c_file_attente;

    RETURN NULL;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        IF c_file_attente%ISOPEN THEN
            CLOSE c_file_attente;
        END IF;
        RETURN NULL;
END fn_position_attente;
/
