#!/bin/bash
# =====================================================================
# run_all.sh - applique les scripts 01..08 dans l'ordre, dans le conteneur Oracle.
#   01..07 : en tant que propriétaire du schéma (APP_USER, ex. FABLAB)
#   08     : en SYSDBA (création des rôles et des comptes Oracle de démo)
# Échoue si un script lève une erreur ou si un objet du schéma est INVALID.
# Utilisé par : docker-compose (init du conteneur) et les tests Testcontainers.
# =====================================================================
set -euo pipefail

SQL_DIR="${FABLAB_SQL_DIR:-/opt/fablab/sql}"
DB_USER="${APP_USER:-fablab}"
DB_PASS="${APP_USER_PASSWORD:?APP_USER_PASSWORD doit être défini}"
PDB="${FABLAB_PDB:-FREEPDB1}"
export NLS_LANG=AMERICAN_AMERICA.AL32UTF8   # accents français corrects

run_as_owner() {
  echo ">>> ${1} (${DB_USER}@${PDB})"
  sqlplus -s -L "${DB_USER}/${DB_PASS}@//localhost:1521/${PDB}" <<EOF
WHENEVER SQLERROR EXIT FAILURE
WHENEVER OSERROR EXIT FAILURE
@${SQL_DIR}/${1}
EXIT
EOF
}

for script in 01_tables.sql 02_triggers.sql 03_functions.sql 04_procedures.sql \
              05_views_package.sql 06_app_users.sql 07_seed.sql; do
  run_as_owner "${script}"
done

echo ">>> 08_roles.sql (SYSDBA)"
sqlplus -s -L / as sysdba <<EOF
WHENEVER SQLERROR EXIT FAILURE
@${SQL_DIR}/08_roles.sql
EXIT
EOF

echo ">>> Contrôle : aucun objet INVALID"
sqlplus -s -L "${DB_USER}/${DB_PASS}@//localhost:1521/${PDB}" <<'EOF'
WHENEVER SQLERROR EXIT FAILURE
SET SERVEROUTPUT ON
DECLARE
    v_nb NUMBER;
BEGIN
    FOR e IN (SELECT name, type, line, text FROM user_errors ORDER BY name, sequence) LOOP
        DBMS_OUTPUT.PUT_LINE(e.type || ' ' || e.name || ' ligne ' || e.line || ' : ' || e.text);
    END LOOP;
    SELECT COUNT(*) INTO v_nb FROM user_objects WHERE status <> 'VALID';
    IF v_nb > 0 THEN
        RAISE_APPLICATION_ERROR(-20000, v_nb || ' objet(s) INVALID dans le schéma.');
    END IF;
    DBMS_OUTPUT.PUT_LINE('Schéma FABLAB prêt : tous les objets sont VALID.');
END;
/
EXIT
EOF
