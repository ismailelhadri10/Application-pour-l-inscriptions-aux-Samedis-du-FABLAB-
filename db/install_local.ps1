# =====================================================================
# install_local.ps1 - Installe le schéma FABLAB sur l'Oracle installé sur la machine
# (Oracle Free Windows, PDB FREEPDB1, port 1521), sans Docker.
#
#   ATTENTION : l'utilisateur FABLAB existant est SUPPRIMÉ (DROP USER ... CASCADE)
#   puis recréé : toutes ses données sont perdues.
#
# Prérequis : sqlplus dans le PATH et un compte Windows membre du groupe ORA_DBA
# (connexion "/ as sysdba" sans mot de passe). Le mot de passe de FABLAB est lu
# dans ..\.env (DB_PASSWORD), comme pour docker-compose.
#
# Variables facultatives (valeurs par défaut entre parenthèses) :
#   FABLAB_PDB     nom de la PDB            (FREEPDB1 ; XEPDB1 pour Oracle 21c XE)
#   FABLAB_PORT    port du listener         (1521)
#   FABLAB_SYSDBA  connexion administrateur ("/ as sysdba"), ex. "sys/MotDePasse as sysdba"
#
# Usage (depuis la racine du projet) :
#   powershell -ExecutionPolicy Bypass -File db\install_local.ps1
#   $env:FABLAB_PDB='XEPDB1'; powershell -ExecutionPolicy Bypass -File db\install_local.ps1
# =====================================================================
$ErrorActionPreference = 'Stop'

$root    = Split-Path -Parent $PSScriptRoot
$scripts = Join-Path $PSScriptRoot 'scripts'
$pdb     = if ($env:FABLAB_PDB) { $env:FABLAB_PDB } else { 'FREEPDB1' }
$port    = if ($env:FABLAB_PORT) { $env:FABLAB_PORT } else { '1521' }
$sysdba  = if ($env:FABLAB_SYSDBA) { $env:FABLAB_SYSDBA } else { '/ as sysdba' }

# Mot de passe de FABLAB : DB_PASSWORD du fichier .env
$envFile = Join-Path $root '.env'
$dbPass = $null
if (Test-Path $envFile) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^\s*DB_PASSWORD\s*=' } | Select-Object -First 1
    if ($line) { $dbPass = ($line -split '=', 2)[1].Trim() }
}
if (-not $dbPass) { throw "DB_PASSWORD introuvable dans $envFile" }
if ($dbPass -notmatch '^[A-Za-z0-9_]+$') { throw 'DB_PASSWORD : lettres, chiffres et _ uniquement pour ce script.' }

$env:NLS_LANG = 'AMERICAN_AMERICA.AL32UTF8'   # accents français corrects
# PowerShell 5.1 ajoute un BOM au texte envoyé à sqlplus : on l'en empêche.
$OutputEncoding = New-Object System.Text.UTF8Encoding $false

function Invoke-Sql([string]$connect, [string]$body, [string]$label) {
    Write-Host ">>> $label"
    $sql = "`nWHENEVER SQLERROR EXIT FAILURE`nWHENEVER OSERROR EXIT FAILURE`n$body`nEXIT`n"
    $out = $sql | sqlplus -s -L $connect
    $out | Write-Host
    if ($LASTEXITCODE -ne 0) { throw "Echec : $label" }
}

# 1) (Re)création de l'utilisateur FABLAB dans la PDB
Invoke-Sql $sysdba @"
ALTER SESSION SET CONTAINER = $pdb;
BEGIN
    FOR u IN (SELECT oracle_maintained FROM dba_users WHERE username = 'FABLAB') LOOP
        -- Un utilisateur créé avec _ORACLE_SCRIPT=true est "administratif" (ORA-28014) :
        -- le même paramètre est nécessaire pour le supprimer.
        IF u.oracle_maintained = 'Y' THEN
            EXECUTE IMMEDIATE 'ALTER SESSION SET "_ORACLE_SCRIPT" = TRUE';
        END IF;
        EXECUTE IMMEDIATE 'DROP USER FABLAB CASCADE';
        EXECUTE IMMEDIATE 'ALTER SESSION SET "_ORACLE_SCRIPT" = FALSE';
    END LOOP;
END;
/
CREATE USER fablab IDENTIFIED BY "$dbPass" DEFAULT TABLESPACE USERS QUOTA UNLIMITED ON USERS;
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE SEQUENCE,
      CREATE PROCEDURE, CREATE TRIGGER TO fablab;
"@ 'Creation de l''utilisateur FABLAB'

# 2) Scripts 01..07 en tant que FABLAB
$owner = "fablab/$dbPass@//localhost:$port/$pdb"
foreach ($s in '01_tables.sql', '02_triggers.sql', '03_functions.sql', '04_procedures.sql',
               '05_views_package.sql', '06_app_users.sql', '07_seed.sql') {
    Invoke-Sql $owner "@`"$(Join-Path $scripts $s)`"" $s
}

# 3) Rôles Oracle et comptes de démonstration (SYSDBA).
#    08_roles.sql vise FREEPDB1 : on remplace par la PDB réelle.
$roles = (Get-Content (Join-Path $scripts '08_roles.sql') -Raw -Encoding UTF8) -replace 'FREEPDB1', $pdb
Invoke-Sql $sysdba $roles '08_roles.sql'

# 4) Contrôle : aucun objet INVALID
Invoke-Sql $owner @"
SET SERVEROUTPUT ON
DECLARE
    v_nb NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_nb FROM user_objects WHERE status <> 'VALID';
    IF v_nb > 0 THEN
        RAISE_APPLICATION_ERROR(-20000, v_nb || ' objet(s) INVALID dans le schéma.');
    END IF;
    DBMS_OUTPUT.PUT_LINE('Schéma FABLAB prêt : tous les objets sont VALID.');
END;
/
"@ 'Controle des objets'

Write-Host "`nTermine : fablab@//localhost:$port/$pdb"
