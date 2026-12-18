package ma.fablab.samedis.db;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import ma.fablab.samedis.dto.AdminDtos.Atelier;
import ma.fablab.samedis.dto.AdminDtos.AtelierDemande;
import ma.fablab.samedis.dto.AdminDtos.Etudiant;
import ma.fablab.samedis.dto.AdminDtos.GroupeGestion;
import ma.fablab.samedis.dto.AdminDtos.Historique;
import ma.fablab.samedis.dto.AdminDtos.StatsGlobales;
import ma.fablab.samedis.dto.StudentDtos.AtelierAvecGroupes;
import ma.fablab.samedis.dto.StudentDtos.GroupeDisponible;
import ma.fablab.samedis.dto.StudentDtos.InscriptionPerso;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/**
 * Lectures en base : uniquement des SELECT sur les VUES (écrans) et les tables.
 * Les valeurs calculées (places, positions, taux) viennent des fonctions PL/SQL.
 */
@Repository
public class FablabViews {

    private final JdbcTemplate jdbc;

    public FablabViews(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ----- Écran des ateliers (étudiant) -----------------------------------

    /** v_ecran_ateliers, regroupée par atelier pour l'affichage. */
    public List<AtelierAvecGroupes> ateliersAvecGroupes() {
        Map<Long, String> titres = new LinkedHashMap<>();
        Map<Long, List<GroupeDisponible>> groupes = new LinkedHashMap<>();
        jdbc.query("""
                SELECT id_atelier, titre, id_groupe, nom_groupe, date_atelier, capacite,
                       statut_groupe, nb_confirmes, nb_attente, places_disponibles
                  FROM v_ecran_ateliers
                 ORDER BY titre, date_atelier, nom_groupe
                """, rs -> {
            long idAtelier = rs.getLong("id_atelier");
            titres.putIfAbsent(idAtelier, rs.getString("titre"));
            List<GroupeDisponible> liste = groupes.computeIfAbsent(idAtelier, k -> new ArrayList<>());
            long idGroupe = rs.getLong("id_groupe");
            if (!rs.wasNull()) {   // atelier sans groupe (LEFT JOIN)
                liste.add(new GroupeDisponible(idGroupe, rs.getString("nom_groupe"),
                        date(rs, "date_atelier"), rs.getInt("capacite"), rs.getString("statut_groupe"),
                        rs.getInt("nb_confirmes"), rs.getInt("nb_attente"), rs.getInt("places_disponibles")));
            }
        });
        List<AtelierAvecGroupes> result = new ArrayList<>();
        titres.forEach((id, titre) -> result.add(new AtelierAvecGroupes(id, titre, groupes.get(id))));
        return result;
    }

    // ----- Écran des inscriptions personnelles -----------------------------

    private static final String SELECT_INSCRIPTIONS = """
            SELECT id_inscription, id_etudiant, nom, prenom, email, filiere, id_atelier, titre_atelier,
                   id_groupe, nom_groupe, date_atelier, date_demande, statut, position_attente
              FROM v_ecran_inscriptions_perso
            """;

    private static final RowMapper<InscriptionPerso> INSCRIPTION_MAPPER = (rs, i) -> new InscriptionPerso(
            rs.getLong("id_inscription"), rs.getLong("id_etudiant"), rs.getString("nom"),
            rs.getString("prenom"), rs.getString("email"), rs.getString("filiere"),
            rs.getLong("id_atelier"), rs.getString("titre_atelier"), rs.getLong("id_groupe"),
            rs.getString("nom_groupe"), date(rs, "date_atelier"), timestamp(rs, "date_demande"),
            rs.getString("statut"), integer(rs, "position_attente"));

    public List<InscriptionPerso> inscriptionsEtudiant(long idEtudiant) {
        return jdbc.query(SELECT_INSCRIPTIONS + " WHERE id_etudiant = ? ORDER BY date_demande DESC, id_inscription DESC",
                INSCRIPTION_MAPPER, idEtudiant);
    }

    /** Toutes les inscriptions (responsable), filtrables par statut. */
    public List<InscriptionPerso> inscriptions(String statut) {
        if (statut == null || statut.isBlank()) {
            return jdbc.query(SELECT_INSCRIPTIONS + " ORDER BY date_demande DESC, id_inscription DESC",
                    INSCRIPTION_MAPPER);
        }
        return jdbc.query(SELECT_INSCRIPTIONS
                        + " WHERE statut = UPPER(?) ORDER BY titre_atelier, nom_groupe, date_demande, id_inscription",
                INSCRIPTION_MAPPER, statut);
    }

    // ----- Responsable -------------------------------------------------------

    public List<GroupeGestion> groupesGestion() {
        return jdbc.query("""
                SELECT id_groupe, id_atelier, titre_atelier, nom_groupe, date_atelier, capacite, statut,
                       nb_confirmes, nb_attente, nb_annulees, places_disponibles, taux_remplissage
                  FROM v_ecran_gestion_groupes
                 ORDER BY titre_atelier, date_atelier, nom_groupe
                """, (rs, i) -> new GroupeGestion(
                rs.getLong("id_groupe"), rs.getLong("id_atelier"), rs.getString("titre_atelier"),
                rs.getString("nom_groupe"), date(rs, "date_atelier"), rs.getInt("capacite"),
                rs.getString("statut"), rs.getInt("nb_confirmes"), rs.getInt("nb_attente"),
                rs.getInt("nb_annulees"), rs.getInt("places_disponibles"), rs.getBigDecimal("taux_remplissage")));
    }

    public List<Atelier> ateliers() {
        return jdbc.query("""
                SELECT a.id_atelier, a.titre, a.date_creation, COUNT(g.id_groupe) AS nb_groupes
                  FROM ATELIERS a
                  LEFT JOIN GROUPES g ON g.id_atelier = a.id_atelier
                 GROUP BY a.id_atelier, a.titre, a.date_creation
                 ORDER BY a.titre
                """, (rs, i) -> new Atelier(rs.getLong("id_atelier"), rs.getString("titre"),
                timestamp(rs, "date_creation"), rs.getInt("nb_groupes")));
    }

    public List<Etudiant> etudiants() {
        return jdbc.query("""
                SELECT e.id_etudiant, e.nom, e.prenom, e.email, e.filiere,
                       (SELECT COUNT(*) FROM INSCRIPTIONS i WHERE i.id_etudiant = e.id_etudiant) AS nb_inscriptions
                  FROM ETUDIANTS e
                 ORDER BY e.nom, e.prenom
                """, (rs, i) -> new Etudiant(rs.getLong("id_etudiant"), rs.getString("nom"),
                rs.getString("prenom"), rs.getString("email"), rs.getString("filiere"),
                rs.getInt("nb_inscriptions")));
    }

    public List<Historique> historique() {
        return jdbc.query("""
                SELECT id_historique, id_inscription, id_etudiant, etudiant, email, titre_atelier, nom_groupe,
                       operation, ancien_statut, nouveau_statut, date_operation
                  FROM v_historique_admin
                 ORDER BY date_operation DESC, id_historique DESC
                """, (rs, i) -> new Historique(rs.getLong("id_historique"), rs.getLong("id_inscription"),
                rs.getLong("id_etudiant"), rs.getString("etudiant"), rs.getString("email"),
                rs.getString("titre_atelier"), rs.getString("nom_groupe"), rs.getString("operation"),
                rs.getString("ancien_statut"), rs.getString("nouveau_statut"), timestamp(rs, "date_operation")));
    }

    public List<AtelierDemande> ateliersDemandes() {
        return jdbc.query("""
                SELECT id_atelier, titre, nb_demandes, nb_confirmees, nb_attente, nb_annulees, rang
                  FROM v_ateliers_demandes
                 ORDER BY rang, titre
                """, (rs, i) -> new AtelierDemande(rs.getLong("id_atelier"), rs.getString("titre"),
                rs.getInt("nb_demandes"), rs.getInt("nb_confirmees"), rs.getInt("nb_attente"),
                rs.getInt("nb_annulees"), rs.getInt("rang")));
    }

    public StatsGlobales statsGlobales() {
        return jdbc.queryForObject("SELECT * FROM v_stats_globales", (rs, i) -> new StatsGlobales(
                rs.getInt("nb_etudiants"), rs.getInt("nb_ateliers"), rs.getInt("nb_groupes"),
                rs.getInt("nb_confirmees"), rs.getInt("nb_attente"), rs.getInt("nb_annulees"),
                rs.getInt("capacite_totale"), rs.getBigDecimal("taux_remplissage_global")));
    }

    // ----- Authentification --------------------------------------------------

    /** Compte de connexion (APP_USERS) + nom/prénom de l'étudiant éventuel. */
    public record CompteUtilisateur(String email, String passwordHash, String role, Long idEtudiant,
                                    String nom, String prenom) { }

    public Optional<CompteUtilisateur> compteParEmail(String email) {
        return jdbc.query("""
                SELECT u.email, u.password_hash, u.role, u.id_etudiant, e.nom, e.prenom
                  FROM APP_USERS u
                  LEFT JOIN ETUDIANTS e ON e.id_etudiant = u.id_etudiant
                 WHERE u.email = LOWER(TRIM(?))
                """, (rs, i) -> new CompteUtilisateur(rs.getString("email"), rs.getString("password_hash"),
                rs.getString("role"), longOrNull(rs, "id_etudiant"), rs.getString("nom"),
                rs.getString("prenom")), email).stream().findFirst();
    }

    // ----- Conversions --------------------------------------------------------

    private static LocalDate date(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toLocalDateTime().toLocalDate();
    }

    private static LocalDateTime timestamp(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toLocalDateTime();
    }

    private static Integer integer(ResultSet rs, String col) throws SQLException {
        BigDecimal v = rs.getBigDecimal(col);
        return v == null ? null : v.intValue();
    }

    private static Long longOrNull(ResultSet rs, String col) throws SQLException {
        BigDecimal v = rs.getBigDecimal(col);
        return v == null ? null : v.longValue();
    }
}
