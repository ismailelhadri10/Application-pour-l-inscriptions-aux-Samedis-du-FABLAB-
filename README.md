# Samedis du FABLAB

Application d'inscription aux ateliers du samedi du FABLAB de la Faculté polydisciplinaire de Larache.
Mini-projet du module **Bases de données avancées** (Master DevOps & Cloud Computing).

**Principe : la base Oracle est la source de vérité.** Toutes les règles de gestion (capacité, liste
d'attente, promotion, interdiction de suppression, journalisation) sont dans les procédures, fonctions,
triggers et contraintes PL/SQL. L'API Java est fine : elle authentifie, appelle les procédures et lit
les vues. L'interface React affiche.

```mermaid
flowchart LR
    subgraph Navigateur
        S[Espace étudiant<br>/student/*]
        A[Espace responsable<br>/admin/*]
    end
    subgraph "web (nginx)"
        N[Fichiers React<br>+ relais /api]
    end
    subgraph "api (Spring Boot 3, Java 21)"
        F[Filtre JWT] --> C1[/api/student/** — ETUDIANT/]
        F --> C2[/api/admin/** — ADMIN/]
        C1 & C2 --> P[FablabProcedures<br>SimpleJdbcCall]
        C1 & C2 --> V[FablabViews<br>SELECT sur les vues]
    end
    subgraph "oracle (23ai Free)"
        PR[Procédures<br>inscrire_etudiant<br>annuler_inscription…]
        TR[Triggers<br>journal, interdictions]
        VU[Vues écrans<br>v_ecran_*]
        T[(Tables<br>+ contraintes)]
        PR --> T
        T --> TR
        VU --> T
    end
    S & A --> N --> F
    P --> PR
    V --> VU
```

## Démarrage rapide (Docker)

Prérequis : Docker Desktop.

```bash
cp .env.example .env          # puis adapter les secrets
docker compose up -d --build  # 1er démarrage : quelques minutes (création de la base)
```

| Service | URL |
|---|---|
| Interface | http://localhost:8081 |
| API | http://localhost:8080 (santé : `/actuator/health`) |
| Oracle | `localhost:1522/FREEPDB1`, utilisateur `fablab` (port hôte réglable : `ORACLE_HOST_PORT`) |

Les scripts `db/scripts/01..08` sont exécutés **une seule fois**, à la création du volume `oradata`.
Pour repartir de zéro : `docker compose down -v && docker compose up -d`.

### Comptes par défaut

| Rôle | Email | Mot de passe |
|---|---|---|
| Responsable (ADMIN) | `admin@fablab.ma` | `Admin@2026` |
| Étudiant | `yassine.elamrani@etu.fablab.ma` | `Etudiant@2026` |
| Étudiant | `salma.benali@etu.fablab.ma` | `Etudiant@2026` |
| Étudiant | `omar.chakir@etu.fablab.ma` (en attente n° 1, impression 3D) | `Etudiant@2026` |
| Étudiant | `imane.douiri@etu.fablab.ma` (en attente n° 2) | `Etudiant@2026` |
| Étudiant | `hamza.elfassi@etu.fablab.ma` | `Etudiant@2026` |
| Étudiant | `nour.ghazali@etu.fablab.ma` | `Etudiant@2026` |

Comptes **Oracle** de démonstration (rôles base de données, script `08_roles.sql`) :
`fablab_etud / Etud#2026` (rôle `FABLAB_ROLE_ETUDIANT`) et `fablab_resp / Resp#2026` (rôle `FABLAB_ROLE_ADMIN`).

### Données de démonstration

Les **7 ateliers du sujet** (Anatomie d'un ordinateur, Démonter/remonter, Installer un SE, Diagnostic et
maintenance, Impression 3D, Architecture et objets connectés, Raspberry PI), chacun avec **3 groupes**
(un par samedi, ids de groupe `3 × (n° atelier − 1) + n° groupe`).

- *Atelier 5 — Impression 3D / Groupe 1* (id 13, capacité 2) : **complet**, 2 étudiants en attente → idéal pour montrer la promotion.
- *Atelier 7 — Raspberry PI / Groupe 1* (id 19, capacité 2) : **il reste une place** → idéal pour le test des deux sessions.

Un nouvel étudiant peut aussi **créer son compte** depuis la page de connexion (onglet « Créer un compte ») :
il est connecté directement ; si l'email existe déjà, l'application propose de se connecter.

## Variante : utiliser l'Oracle installé sur sa machine (Windows)

Pour travailler sur sa propre base Oracle (Oracle Free 23ai/26ai, PDB `FREEPDB1`, ou Oracle 21c XE,
PDB `XEPDB1`) au lieu du conteneur Oracle :

```powershell
# 0. Prérequis : Oracle démarré, sqlplus dans le PATH, compte Windows membre de ORA_DBA, Docker Desktop
copy .env.example .env                      # DB_PASSWORD = mot de passe du futur utilisateur FABLAB

# 1. Créer le schéma FABLAB + données de démo (ATTENTION : supprime un utilisateur FABLAB existant)
powershell -ExecutionPolicy Bypass -File db\install_local.ps1
#    Oracle 21c XE :      $env:FABLAB_PDB='XEPDB1'; powershell -ExecutionPolicy Bypass -File db\install_local.ps1
#    sans groupe ORA_DBA : $env:FABLAB_SYSDBA='sys/MotDePasseSys as sysdba'  (avant la commande)

# 2. Lancer l'API et l'interface sur cette base (http://localhost:8081)
docker compose -f docker-compose.local-oracle.yml up -d --build
#    autre PDB/port : ajouter dans .env  LOCAL_DB_URL=jdbc:oracle:thin:@//host.docker.internal:1521/XEPDB1
```

SQL Developer : `localhost:1521`, service `FREEPDB1` (ou `XEPDB1`), utilisateur `fablab`.
Ne pas lancer `docker-compose.yml` et `docker-compose.local-oracle.yml` en même temps (mêmes ports).
Relancer `install_local.ps1` remet la base dans l'état des données de démonstration.

## Développement sans Docker pour l'API et l'interface

```bash
# 1. Oracle seul
docker compose up -d oracle
# 2. API (Java 21, Maven)
cd backend && DB_URL=jdbc:oracle:thin:@//localhost:1522/FREEPDB1 mvn spring-boot:run
# 3. Interface (Node 22) : http://localhost:5173 (proxy /api -> :8080)
cd frontend && npm install && npm run dev
```

## Base de données (`db/scripts`)

| Script | Contenu | Exécuté par |
|---|---|---|
| `01_tables.sql` | 5 séquences, 5 tables, contraintes, index unique fonctionnel | FABLAB |
| `02_triggers.sql` | `trg_bi_*`, `trg_journal_inscriptions`, `trg_interdire_suppression_insc`, `trg_controle_capacite` | FABLAB |
| `03_functions.sql` | `fn_places_disponibles`, `fn_taux_remplissage`, `fn_position_attente` | FABLAB |
| `04_procedures.sql` | `inscrire_etudiant`, `annuler_inscription`, gestion étudiants/ateliers/groupes | FABLAB |
| `05_views_package.sql` | vues `v_ecran_*`, `v_ateliers_demandes`, `v_historique_admin`, `v_stats_globales`, package `pkg_statistiques` | FABLAB |
| `06_app_users.sql` | comptes de l'application (`APP_USERS`, BCrypt), `ajouter_etudiant_avec_compte` | FABLAB |
| `07_seed.sql` | données de démonstration (insérées **via les procédures**) | FABLAB |
| `08_roles.sql` | rôles Oracle `FABLAB_ROLE_ETUDIANT` / `FABLAB_ROLE_ADMIN`, comptes de démo | SYSDBA |
| `09_check.sql` | vérification : objets VALID + scénario complet + erreurs attendues | FABLAB |
| `00_reset.sql` | supprime tous les objets (développement) | FABLAB |

```bash
# Lancer la vérification dans le conteneur
docker exec -it fablab-oracle bash -c "sqlplus -s fablab/fablab@//localhost/FREEPDB1 @/opt/fablab/sql/09_check.sql"
```

Résultat attendu : `0` objet invalide, une suite de lignes `[OK]`, puis `TOUTES LES VÉRIFICATIONS SONT PASSÉES`.

### Règles de gestion → objet qui les garantit

| Règle | Garantie par |
|---|---|
| RG01 un atelier a plusieurs groupes | FK `fk_groupes_atelier`, procédure `creer_groupe` |
| RG02 chaque groupe a une capacité | `capacite NOT NULL` + `ck_groupes_capacite (capacite > 0)` |
| RG03 / RG11 une seule inscription active par étudiant et groupe | index unique fonctionnel `ux_inscription_active` + contrôle dans `inscrire_etudiant` (-20003) |
| Une seule place par atelier | `inscrire_etudiant` refuse un 2e groupe si l'étudiant est déjà CONFIRMEE dans l'atelier (-20017). En attente dans un groupe, il peut tenter un autre groupe ; dès qu'il est CONFIRMEE (inscription ou promotion), `annuler_attentes_atelier` passe ses autres demandes ATTENTE de l'atelier à ANNULEE (non comptées, journalisées). Verrou de la ligne ÉTUDIANT (`FOR UPDATE`) contre les demandes simultanées |
| RG04 jamais de dépassement de capacité | `SELECT … FOR UPDATE` sur le groupe dans `inscrire_etudiant` ; `trg_controle_capacite` (-20012) |
| RG05 place libre → CONFIRMEE | `inscrire_etudiant` |
| RG06 groupe complet → ATTENTE | `inscrire_etudiant` |
| RG07 ordre d'attente = date puis id | `date_demande TIMESTAMP` (`trg_bi_inscriptions`), `ORDER BY date_demande, id_inscription` dans `promouvoir_attente` et `fn_position_attente` |
| RG08 désistement → promotion automatique | `annuler_inscription` → `promouvoir_attente` (curseur paramétré `c_file_attente`, verrou étudiant puis relecture `FOR UPDATE`) |
| RG09 annulé = plus inscrit | statut `ANNULEE` exclu des comptes, des places et de l'index d'unicité |
| RG10 inscription jamais supprimée | `trg_interdire_suppression_insc` (-20010), pas de `ON DELETE CASCADE`, aucun droit DELETE dans les rôles |
| RG12 cohérence transactionnelle | une procédure = une transaction (`COMMIT` / `ROLLBACK`), verrou de groupe pris en premier |

### Codes d'erreur métier

| Code | Signification | HTTP |
|---|---|---|
| -20001 | étudiant ou groupe introuvable (inscription) | 404 |
| -20002 | groupe clôturé | 409 |
| -20003 | inscription active déjà existante | 409 |
| -20004 | inscription introuvable | 404 |
| -20005 | inscription déjà annulée | 409 |
| -20006 | atelier introuvable | 404 |
| -20007 | atelier possédant des groupes | 409 |
| -20008 | nom de groupe déjà utilisé dans l'atelier | 409 |
| -20009 | groupe introuvable (gestion) | 404 |
| -20010 | suppression d'inscription interdite | 403 |
| -20011 | email déjà utilisé | 409 |
| -20012 | capacité inférieure au nombre de confirmés | 409 |
| -20013 | étudiant introuvable | 404 |
| -20014 | étudiant ayant des inscriptions (non supprimable) | 409 |
| -20015 | données invalides | 400 |
| -20016 | inscription appartenant à un autre étudiant | 403 |
| -20017 | déjà CONFIRMEE dans un autre groupe du même atelier | 409 |
| -20098 / -20099 | erreur inattendue | 500 |

L'API renvoie `{"code": "ORA-20003", "message": "<message français de la base>"}`.

## Concurrence : démonstration avec deux sessions Oracle

Ouvrir **deux** sessions SQL*Plus (ou deux onglets SQL Developer) sur `fablab@localhost:1522/FREEPDB1`.
Le groupe *Raspberry PI / Groupe 1* (id 19) n'a plus qu'une place.

| Étape | Session 1 | Session 2 |
|---|---|---|
| 1 | `SELECT * FROM GROUPES WHERE id_groupe = 19 FOR UPDATE;` (verrou posé, pas de COMMIT) | |
| 2 | | `VAR s VARCHAR2(10)` puis `EXEC inscrire_etudiant(5, 19, :s)` → **bloquée** (attend le verrou) |
| 3 | `EXEC inscrire_etudiant(4, 19, :s)` → `CONFIRMEE` (la procédure fait COMMIT et libère le verrou) | |
| 4 | | se débloque, recompte les confirmés → `PRINT s` affiche `EN_ATTENTE` |

Puis vérifier la promotion : `EXEC annuler_inscription(<id de l'inscription de l'étudiant 4>)` →
l'inscription de l'étudiant 5 passe à `CONFIRMEE` dans la même transaction (voir `v_historique_admin`).

Le même scénario est automatisé dans `backend/src/test/java/.../ConcurrencyTest.java` (deux threads
= deux connexions, lancés au même instant, répété 5 fois).

## API

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/auth/login` | public |
| POST | `/api/auth/register` `{nom, prenom, email, filiere, password}` → compte ETUDIANT + connexion | public |
| GET | `/api/student/ateliers-groupes` | ETUDIANT |
| POST | `/api/student/inscriptions` `{idGroupe}` (l'étudiant vient du JWT) | ETUDIANT |
| GET | `/api/student/inscriptions` | ETUDIANT |
| POST | `/api/student/inscriptions/{id}/annulation` | ETUDIANT (propriétaire) |
| GET | `/api/admin/stats`, `/inscriptions?statut=`, `/historique` | ADMIN |
| GET/POST/PUT/DELETE | `/api/admin/ateliers[/{id}]`, `/api/admin/etudiants[/{id}]` | ADMIN |
| GET/POST | `/api/admin/groupes` ; PUT `/{id}/capacite` ; POST `/{id}/cloture`, `/{id}/reouverture` | ADMIN |

Sans jeton → **401** ; mauvais rôle → **403** (vérifié côté serveur, en plus des gardes de routes React).

## Tests

```bash
cd backend && mvn verify      # démarre un Oracle 23ai Free via Testcontainers (Docker requis)
```

30 tests : groupe complet → EN_ATTENTE ; un seul groupe confirmé par atelier (-20017) ; attente annulée
quand l'étudiant est confirmé dans un autre groupe de l'atelier (inscription ou promotion) ; désistement → promotion dans la même transaction ; doublon → 409 ;
DELETE → ORA-20010 ; capacité trop basse → 409 ; deux threads sur la dernière place → une CONFIRMEE + une
ATTENTE ; deux désistements simultanés → aucun interblocage ; un étudiant ne voit/annule pas les données
d'un autre (403) ; étudiant → `/api/admin/**` = 403 ; admin → `/api/student/**` = 403.

La CI GitHub Actions (`.github/workflows/ci.yml`) compile et teste l'API et construit l'interface.

## Structure

```
db/scripts/     scripts SQL et PL/SQL numérotés + run_all.sh
db/init/        hook d'initialisation du conteneur Oracle
backend/        API Spring Boot (security, db, student, admin, error, dto)
frontend/       React + Vite + TypeScript (pages/student, pages/admin, layouts, auth)
```
