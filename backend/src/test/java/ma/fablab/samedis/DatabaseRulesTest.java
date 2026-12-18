package ma.fablab.samedis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.SQLException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;

/** Règles de gestion appliquées PAR LA BASE (procédures, triggers, index). */
class DatabaseRulesTest extends AbstractOracleIT {

    @Test
    void groupeComplet_nouvelleDemandeEnAttente() {                       // RG05, RG06, RG07
        long groupe = nouveauGroupe(1);
        long e1 = nouvelEtudiant();
        long e2 = nouvelEtudiant();

        assertThat(procedures.inscrireEtudiant(e1, groupe)).isEqualTo("CONFIRMEE");
        assertThat(procedures.inscrireEtudiant(e2, groupe)).isEqualTo("EN_ATTENTE");

        Integer position = jdbc.queryForObject("SELECT fn_position_attente(?) FROM DUAL",
                Integer.class, idInscription(e2, groupe));
        assertThat(position).isEqualTo(1);
        assertThat(nbConfirmes(groupe)).isEqualTo(1);                      // RG04
    }

    @Test
    void desistement_promeutLePremierEnAttente_dansLaMemeTransaction() {  // RG07, RG08, RG09, RG12
        long groupe = nouveauGroupe(1);
        long e1 = nouvelEtudiant();
        long e2 = nouvelEtudiant();
        long e3 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, groupe);
        procedures.inscrireEtudiant(e2, groupe);
        procedures.inscrireEtudiant(e3, groupe);
        long i1 = idInscription(e1, groupe);
        long i2 = idInscription(e2, groupe);
        long i3 = idInscription(e3, groupe);

        procedures.annulerInscription(i1);   // UN appel = annulation + promotion + COMMIT

        assertThat(statut(i1)).isEqualTo("ANNULEE");
        assertThat(statut(i2)).isEqualTo("CONFIRMEE");
        assertThat(statut(i3)).isEqualTo("ATTENTE");
        assertThat(jdbc.queryForObject("SELECT fn_position_attente(?) FROM DUAL", Integer.class, i3))
                .isEqualTo(1);   // positions réorganisées

        List<String> operations = jdbc.queryForList("""
                SELECT h.operation FROM HISTORIQUE_INSCRIPTIONS h
                  JOIN INSCRIPTIONS i ON i.id_inscription = h.id_inscription
                 WHERE i.id_groupe = ? ORDER BY h.id_historique
                """, String.class, groupe);
        assertThat(operations).containsExactly("INSCRIPTION", "INSCRIPTION", "INSCRIPTION", "ANNULATION", "PROMOTION");
    }

    @Test
    void doubleInscription_refuseeAvec20003() {                          // RG03, RG11
        long groupe = nouveauGroupe(3);
        long e1 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, groupe);

        assertThatThrownBy(() -> procedures.inscrireEtudiant(e1, groupe))
                .satisfies(ex -> assertThat(oracleCode(ex)).isEqualTo(20003));
    }

    @Test
    void reinscriptionApresDesistement_autorisee() {                     // index fonctionnel
        long groupe = nouveauGroupe(3);
        long e1 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, groupe);
        procedures.annulerInscription(idInscription(e1, groupe));

        assertThat(procedures.inscrireEtudiant(e1, groupe)).isEqualTo("CONFIRMEE");
    }

    @Test
    void deleteInscription_interditAvec20010() {                          // RG10
        long groupe = nouveauGroupe(1);
        long e1 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, groupe);
        long i1 = idInscription(e1, groupe);

        assertThatThrownBy(() -> jdbc.update("DELETE FROM INSCRIPTIONS WHERE id_inscription = ?", i1))
                .satisfies(ex -> assertThat(oracleCode(ex)).isEqualTo(20010));
        assertThat(statut(i1)).isEqualTo("CONFIRMEE");
    }

    @Test
    void capaciteSousLesConfirmes_refuseeAvec20012() {                   // RG04
        long groupe = nouveauGroupe(2);
        procedures.inscrireEtudiant(nouvelEtudiant(), groupe);
        procedures.inscrireEtudiant(nouvelEtudiant(), groupe);

        assertThatThrownBy(() -> procedures.modifierCapaciteGroupe(groupe, 1))
                .satisfies(ex -> assertThat(oracleCode(ex)).isEqualTo(20012));
    }

    @Test
    void hausseDeCapacite_promeutLesPremiersEnAttente() {
        long groupe = nouveauGroupe(1);
        long e1 = nouvelEtudiant();
        long e2 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, groupe);
        procedures.inscrireEtudiant(e2, groupe);

        procedures.modifierCapaciteGroupe(groupe, 2);

        assertThat(statut(idInscription(e2, groupe))).isEqualTo("CONFIRMEE");
    }

    @Test
    void groupeCloture_refuseAvec20002() {
        long groupe = nouveauGroupe(5);
        procedures.cloturerInscriptions(groupe);

        assertThatThrownBy(() -> procedures.inscrireEtudiant(nouvelEtudiant(), groupe))
                .satisfies(ex -> assertThat(oracleCode(ex)).isEqualTo(20002));
    }

    @Test
    void confirmeDansUnGroupe_autreGroupeDuMemeAtelierRefuseAvec20017() {
        long atelier = procedures.ajouterAtelier("Atelier de test " + java.util.UUID.randomUUID());
        long g1 = procedures.creerGroupe(atelier, "G1", java.time.LocalDate.now().plusDays(7), 3);
        long g2 = procedures.creerGroupe(atelier, "G2", java.time.LocalDate.now().plusDays(14), 3);
        long e1 = nouvelEtudiant();
        procedures.inscrireEtudiant(e1, g1);

        assertThatThrownBy(() -> procedures.inscrireEtudiant(e1, g2))
                .satisfies(ex -> assertThat(oracleCode(ex)).isEqualTo(20017));
    }

    @Test
    void enAttenteDansG1_confirmeDansG2_attenteG1Annulee() {
        long atelier = procedures.ajouterAtelier("Atelier de test " + java.util.UUID.randomUUID());
        long g1 = procedures.creerGroupe(atelier, "G1", java.time.LocalDate.now().plusDays(7), 1);
        long g2 = procedures.creerGroupe(atelier, "G2", java.time.LocalDate.now().plusDays(14), 1);
        long autre = nouvelEtudiant();
        long e1 = nouvelEtudiant();
        long e2 = nouvelEtudiant();
        procedures.inscrireEtudiant(autre, g1);                              // G1 complet
        assertThat(procedures.inscrireEtudiant(e1, g1)).isEqualTo("EN_ATTENTE");
        assertThat(procedures.inscrireEtudiant(e2, g1)).isEqualTo("EN_ATTENTE");

        assertThat(procedures.inscrireEtudiant(e1, g2)).isEqualTo("CONFIRMEE");

        assertThat(statut(idInscription(e1, g1))).isEqualTo("ANNULEE");       // plus comptée
        assertThat(jdbc.queryForObject("SELECT fn_position_attente(?) FROM DUAL", Integer.class,
                idInscription(e2, g1))).isEqualTo(1);

        // Promotion en G1 : l'attente de e1 (annulée) est ignorée, e2 est promu.
        procedures.annulerInscription(idInscription(autre, g1));
        assertThat(statut(idInscription(e2, g1))).isEqualTo("CONFIRMEE");
    }

    @Test
    void promotion_annuleLesAutresAttentesDeLAtelier() {
        long atelier = procedures.ajouterAtelier("Atelier de test " + java.util.UUID.randomUUID());
        long g1 = procedures.creerGroupe(atelier, "G1", java.time.LocalDate.now().plusDays(7), 1);
        long g2 = procedures.creerGroupe(atelier, "G2", java.time.LocalDate.now().plusDays(14), 1);
        long a = nouvelEtudiant();
        long b = nouvelEtudiant();
        long e = nouvelEtudiant();
        procedures.inscrireEtudiant(a, g1);
        procedures.inscrireEtudiant(b, g2);
        procedures.inscrireEtudiant(e, g1);                                  // attente G1
        procedures.inscrireEtudiant(e, g2);                                  // attente G2

        procedures.annulerInscription(idInscription(a, g1));

        assertThat(statut(idInscription(e, g1))).isEqualTo("CONFIRMEE");
        assertThat(statut(idInscription(e, g2))).isEqualTo("ANNULEE");
    }

    /** Code ORA (positif) de l'erreur Oracle à l'origine de l'exception Spring. */
    static int oracleCode(Throwable ex) {
        assertThat(ex).isInstanceOf(DataAccessException.class);
        Throwable t = ex;
        while (t != null && !(t instanceof SQLException)) {
            t = t.getCause();
        }
        assertThat(t).isNotNull();
        return ((SQLException) t).getErrorCode();
    }
}
