-- =====================================================================
-- 00_reset.sql  -  Samedis du FABLAB
-- Supprime tous les objets du schéma FABLAB pour repartir de zéro
-- (développement uniquement). Ensuite : relancer 01..08 (ou run_all.sh).
-- Remarque : l'ordre est sans importance grâce à CASCADE CONSTRAINTS.
-- =====================================================================
SET SERVEROUTPUT ON
BEGIN
    FOR o IN (SELECT object_type, object_name
                FROM user_objects
               WHERE object_type IN ('VIEW', 'PACKAGE', 'PROCEDURE', 'FUNCTION',
                                     'SEQUENCE', 'TABLE')) LOOP
        BEGIN
            IF o.object_type = 'TABLE' THEN
                EXECUTE IMMEDIATE 'DROP TABLE "' || o.object_name || '" CASCADE CONSTRAINTS PURGE';
            ELSE
                EXECUTE IMMEDIATE 'DROP ' || o.object_type || ' "' || o.object_name || '"';
            END IF;
            DBMS_OUTPUT.PUT_LINE('Supprimé : ' || o.object_type || ' ' || o.object_name);
        EXCEPTION
            WHEN OTHERS THEN NULL;   -- déjà supprimé (ex. index ou trigger lié à une table)
        END;
    END LOOP;
END;
/
