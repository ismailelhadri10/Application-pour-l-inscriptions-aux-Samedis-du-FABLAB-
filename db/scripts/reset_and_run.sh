#!/bin/bash
# Développement : remet le schéma à zéro (00_reset.sql) puis relance run_all.sh.
set -euo pipefail
SQL_DIR="${FABLAB_SQL_DIR:-/opt/fablab/sql}"
export NLS_LANG=AMERICAN_AMERICA.AL32UTF8
sqlplus -s -L "${APP_USER:-fablab}/${APP_USER_PASSWORD:?}@//localhost:1521/${FABLAB_PDB:-FREEPDB1}" <<SQL
@${SQL_DIR}/00_reset.sql
EXIT
SQL
bash "${SQL_DIR}/run_all.sh"
