package ma.fablab.samedis.db;

import java.sql.Date;
import java.sql.Types;
import java.time.LocalDate;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.jdbc.core.SqlOutParameter;
import org.springframework.jdbc.core.SqlParameter;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.simple.SimpleJdbcCall;
import org.springframework.stereotype.Repository;

/**
 * Passerelle vers les procédures stockées Oracle (SimpleJdbcCall).
 * AUCUNE règle de gestion ici : chaque méthode appelle UNE procédure, qui gère
 * elle-même sa transaction (COMMIT / ROLLBACK) et lève ses erreurs -200xx.
 * Les paramètres sont déclarés dans l'ordre exact de la signature PL/SQL.
 */
@Repository
public class FablabProcedures {

    private final SimpleJdbcCall inscrireEtudiant;
    private final SimpleJdbcCall annulerInscription;
    private final SimpleJdbcCall annulerInscriptionEtudiant;
    private final SimpleJdbcCall ajouterEtudiantAvecCompte;
    private final SimpleJdbcCall modifierEtudiant;
    private final SimpleJdbcCall supprimerEtudiant;
    private final SimpleJdbcCall ajouterAtelier;
    private final SimpleJdbcCall modifierAtelier;
    private final SimpleJdbcCall supprimerAtelier;
    private final SimpleJdbcCall creerGroupe;
    private final SimpleJdbcCall modifierCapaciteGroupe;
    private final SimpleJdbcCall cloturerInscriptions;
    private final SimpleJdbcCall rouvrirInscriptions;

    public FablabProcedures(DataSource ds) {
        inscrireEtudiant = call(ds, "inscrire_etudiant",
                in("p_id_etudiant", Types.NUMERIC), in("p_id_groupe", Types.NUMERIC),
                out("p_statut", Types.VARCHAR));
        annulerInscription = call(ds, "annuler_inscription",
                in("p_id_inscription", Types.NUMERIC));
        annulerInscriptionEtudiant = call(ds, "annuler_inscription_etudiant",
                in("p_id_inscription", Types.NUMERIC), in("p_id_etudiant", Types.NUMERIC));
        ajouterEtudiantAvecCompte = call(ds, "ajouter_etudiant_avec_compte",
                in("p_nom", Types.VARCHAR), in("p_prenom", Types.VARCHAR), in("p_email", Types.VARCHAR),
                in("p_filiere", Types.VARCHAR), in("p_password_hash", Types.VARCHAR),
                out("p_id_etudiant", Types.NUMERIC));
        modifierEtudiant = call(ds, "modifier_etudiant",
                in("p_id_etudiant", Types.NUMERIC), in("p_nom", Types.VARCHAR), in("p_prenom", Types.VARCHAR),
                in("p_email", Types.VARCHAR), in("p_filiere", Types.VARCHAR));
        supprimerEtudiant = call(ds, "supprimer_etudiant",
                in("p_id_etudiant", Types.NUMERIC));
        ajouterAtelier = call(ds, "ajouter_atelier",
                in("p_titre", Types.VARCHAR), out("p_id_atelier", Types.NUMERIC));
        modifierAtelier = call(ds, "modifier_atelier",
                in("p_id_atelier", Types.NUMERIC), in("p_titre", Types.VARCHAR));
        supprimerAtelier = call(ds, "supprimer_atelier",
                in("p_id_atelier", Types.NUMERIC));
        creerGroupe = call(ds, "creer_groupe",
                in("p_id_atelier", Types.NUMERIC), in("p_nom_groupe", Types.VARCHAR),
                in("p_date_atelier", Types.DATE), in("p_capacite", Types.NUMERIC),
                out("p_id_groupe", Types.NUMERIC));
        modifierCapaciteGroupe = call(ds, "modifier_capacite_groupe",
                in("p_id_groupe", Types.NUMERIC), in("p_capacite", Types.NUMERIC));
        cloturerInscriptions = call(ds, "cloturer_inscriptions",
                in("p_id_groupe", Types.NUMERIC));
        rouvrirInscriptions = call(ds, "rouvrir_inscriptions",
                in("p_id_groupe", Types.NUMERIC));
    }

    // ----- Étudiant ---------------------------------------------------------

    /** inscrire_etudiant : retourne le statut OUT (CONFIRMEE ou ATTENTE). */
    public String inscrireEtudiant(long idEtudiant, long idGroupe) {
        Map<String, Object> out = inscrireEtudiant.execute(new MapSqlParameterSource()
                .addValue("p_id_etudiant", idEtudiant)
                .addValue("p_id_groupe", idGroupe));
        return (String) out.get("p_statut");
    }

    /** Désistement par l'étudiant : la base vérifie qu'il est propriétaire (-20016). */
    public void annulerInscriptionEtudiant(long idInscription, long idEtudiant) {
        annulerInscriptionEtudiant.execute(new MapSqlParameterSource()
                .addValue("p_id_inscription", idInscription)
                .addValue("p_id_etudiant", idEtudiant));
    }

    /** Annulation sans contrôle d'appartenance (tests et usages internes). */
    public void annulerInscription(long idInscription) {
        annulerInscription.execute(new MapSqlParameterSource().addValue("p_id_inscription", idInscription));
    }

    // ----- Étudiants (responsable) -----------------------------------------

    public long ajouterEtudiantAvecCompte(String nom, String prenom, String email, String filiere,
                                          String passwordHash) {
        Map<String, Object> out = ajouterEtudiantAvecCompte.execute(new MapSqlParameterSource()
                .addValue("p_nom", nom).addValue("p_prenom", prenom).addValue("p_email", email)
                .addValue("p_filiere", filiere).addValue("p_password_hash", passwordHash));
        return ((Number) out.get("p_id_etudiant")).longValue();
    }

    public void modifierEtudiant(long idEtudiant, String nom, String prenom, String email, String filiere) {
        modifierEtudiant.execute(new MapSqlParameterSource()
                .addValue("p_id_etudiant", idEtudiant).addValue("p_nom", nom).addValue("p_prenom", prenom)
                .addValue("p_email", email).addValue("p_filiere", filiere));
    }

    public void supprimerEtudiant(long idEtudiant) {
        supprimerEtudiant.execute(new MapSqlParameterSource().addValue("p_id_etudiant", idEtudiant));
    }

    // ----- Ateliers ---------------------------------------------------------

    public long ajouterAtelier(String titre) {
        Map<String, Object> out = ajouterAtelier.execute(new MapSqlParameterSource().addValue("p_titre", titre));
        return ((Number) out.get("p_id_atelier")).longValue();
    }

    public void modifierAtelier(long idAtelier, String titre) {
        modifierAtelier.execute(new MapSqlParameterSource()
                .addValue("p_id_atelier", idAtelier).addValue("p_titre", titre));
    }

    public void supprimerAtelier(long idAtelier) {
        supprimerAtelier.execute(new MapSqlParameterSource().addValue("p_id_atelier", idAtelier));
    }

    // ----- Groupes ----------------------------------------------------------

    public long creerGroupe(long idAtelier, String nomGroupe, LocalDate dateAtelier, int capacite) {
        Map<String, Object> out = creerGroupe.execute(new MapSqlParameterSource()
                .addValue("p_id_atelier", idAtelier).addValue("p_nom_groupe", nomGroupe)
                .addValue("p_date_atelier", Date.valueOf(dateAtelier)).addValue("p_capacite", capacite));
        return ((Number) out.get("p_id_groupe")).longValue();
    }

    public void modifierCapaciteGroupe(long idGroupe, int capacite) {
        modifierCapaciteGroupe.execute(new MapSqlParameterSource()
                .addValue("p_id_groupe", idGroupe).addValue("p_capacite", capacite));
    }

    public void cloturerInscriptions(long idGroupe) {
        cloturerInscriptions.execute(new MapSqlParameterSource().addValue("p_id_groupe", idGroupe));
    }

    public void rouvrirInscriptions(long idGroupe) {
        rouvrirInscriptions.execute(new MapSqlParameterSource().addValue("p_id_groupe", idGroupe));
    }

    // ----- Outils -----------------------------------------------------------

    private static SimpleJdbcCall call(DataSource ds, String procedure, SqlParameter... params) {
        // Compilé au premier appel (thread-safe) : pas de connexion requise au démarrage.
        return new SimpleJdbcCall(ds)
                .withProcedureName(procedure)
                .withoutProcedureColumnMetaDataAccess()   // paramètres déclarés explicitement
                .declareParameters(params);
    }

    private static SqlParameter in(String name, int type) {
        return new SqlParameter(name, type);
    }

    private static SqlOutParameter out(String name, int type) {
        return new SqlOutParameter(name, type);
    }
}
