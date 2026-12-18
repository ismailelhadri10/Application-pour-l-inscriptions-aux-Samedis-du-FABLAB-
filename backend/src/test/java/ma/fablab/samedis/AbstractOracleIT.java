package ma.fablab.samedis;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.time.LocalDate;
import java.util.UUID;
import ma.fablab.samedis.db.FablabProcedures;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.Container.ExecResult;
import org.testcontainers.oracle.OracleContainer;
import org.testcontainers.utility.MountableFile;

/**
 * Base des tests d'intégration : UN conteneur Oracle 23ai Free partagé par toutes
 * les classes de test, initialisé avec les VRAIS scripts db/scripts (run_all.sh).
 * Chaque test crée ses propres ateliers/groupes/étudiants : pas de dépendance entre tests.
 */
@SpringBootTest
@AutoConfigureMockMvc   // un seul contexte Spring partagé par toutes les classes de test
public abstract class AbstractOracleIT {

    protected static final String MOT_DE_PASSE = "Password123!";

    static final OracleContainer ORACLE = new OracleContainer("gvenzl/oracle-free:23-slim-faststart")
            .withUsername("fablab")
            .withPassword("fablab")
            .withStartupTimeout(java.time.Duration.ofMinutes(5))
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("..", "db", "scripts").toAbsolutePath()),
                    "/opt/fablab/sql");

    static {
        ORACLE.start();
        try {
            ExecResult result = ORACLE.execInContainer("bash", "/opt/fablab/sql/run_all.sh");
            if (result.getExitCode() != 0) {
                throw new IllegalStateException("Échec de run_all.sh :\n" + result.getStdout() + result.getStderr());
            }
        } catch (Exception e) {
            throw new IllegalStateException("Initialisation Oracle impossible", e);
        }
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", ORACLE::getJdbcUrl);
        registry.add("spring.datasource.username", ORACLE::getUsername);
        registry.add("spring.datasource.password", ORACLE::getPassword);
    }

    @Autowired
    protected FablabProcedures procedures;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    protected PasswordEncoder passwordEncoder;

    // ----- Fabriques de données de test (via les procédures) ----------------

    protected long nouvelEtudiant() {
        String suffixe = UUID.randomUUID().toString().substring(0, 8);
        return procedures.ajouterEtudiantAvecCompte("Test", "Etudiant " + suffixe,
                "test." + suffixe + "@etu.fablab.ma", "Tests", passwordEncoder.encode(MOT_DE_PASSE));
    }

    protected String emailDe(long idEtudiant) {
        return jdbc.queryForObject("SELECT email FROM ETUDIANTS WHERE id_etudiant = ?", String.class, idEtudiant);
    }

    protected long nouveauGroupe(int capacite) {
        long idAtelier = procedures.ajouterAtelier("Atelier de test " + UUID.randomUUID());
        return procedures.creerGroupe(idAtelier, "G1", LocalDate.now().plusDays(7), capacite);
    }

    protected long idInscription(long idEtudiant, long idGroupe) {
        return jdbc.queryForObject("""
                SELECT MAX(id_inscription) FROM INSCRIPTIONS WHERE id_etudiant = ? AND id_groupe = ?
                """, Long.class, idEtudiant, idGroupe);
    }

    protected String statut(long idInscription) {
        return jdbc.queryForObject("SELECT statut FROM INSCRIPTIONS WHERE id_inscription = ?",
                String.class, idInscription);
    }

    protected int nbConfirmes(long idGroupe) {
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM INSCRIPTIONS WHERE id_groupe = ? AND statut = 'CONFIRMEE'",
                Integer.class, idGroupe);
        assertThat(n).isNotNull();
        return n;
    }
}
