package ma.fablab.samedis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** API : authentification JWT, séparation des espaces, codes HTTP issus d'Oracle. */
class ApiSecurityTest extends AbstractOracleIT {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private String login(String email, String password) throws Exception {
        String body = json.writeValueAsString(java.util.Map.of("email", email, "password", password));
        String response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(response).get("token").asText();
    }

    private String tokenEtudiant(long idEtudiant) throws Exception {
        return login(emailDe(idEtudiant), MOT_DE_PASSE);
    }

    private String tokenAdmin() throws Exception {
        return login("admin@fablab.ma", "Admin@2026");
    }

    private org.springframework.test.web.servlet.ResultActions inscrire(String token, long groupe) throws Exception {
        return mvc.perform(post("/api/student/inscriptions").header(HttpHeaders.AUTHORIZATION, token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"idGroupe\":" + groupe + "}"));
    }

    @Test
    void sansJeton_401() throws Exception {
        mvc.perform(get("/api/student/inscriptions")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("NON_AUTHENTIFIE"));
        mvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
    }

    @Test
    void mauvaisMotDePasse_401() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@fablab.ma\",\"password\":\"faux\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTH_INVALIDE"));
    }

    @Test
    void etudiant_neVoitPasLEspaceAdmin_403() throws Exception {
        String token = tokenEtudiant(nouvelEtudiant());
        mvc.perform(get("/api/admin/stats").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/inscriptions").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isForbidden());
    }

    @Test
    void admin_neVoitPasLEspaceEtudiant_403() throws Exception {
        String token = tokenAdmin();
        mvc.perform(get("/api/student/inscriptions").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/student/ateliers-groupes").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isForbidden());
    }

    @Test
    void inscription_puisDoublon_409() throws Exception {
        long groupe = nouveauGroupe(2);
        String token = tokenEtudiant(nouvelEtudiant());

        inscrire(token, groupe).andExpect(status().isCreated())
                .andExpect(jsonPath("$.statut").value("CONFIRMEE"));
        inscrire(token, groupe).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORA-20003"))
                .andExpect(jsonPath("$.message").value("Vous avez déjà une inscription active dans ce groupe."));
    }

    @Test
    void groupeComplet_statutAttente() throws Exception {
        long groupe = nouveauGroupe(1);
        inscrire(tokenEtudiant(nouvelEtudiant()), groupe).andExpect(jsonPath("$.statut").value("CONFIRMEE"));
        inscrire(tokenEtudiant(nouvelEtudiant()), groupe).andExpect(jsonPath("$.statut").value("EN_ATTENTE"));
    }

    @Test
    void capaciteSousLesConfirmes_409() throws Exception {
        long groupe = nouveauGroupe(2);
        procedures.inscrireEtudiant(nouvelEtudiant(), groupe);
        procedures.inscrireEtudiant(nouvelEtudiant(), groupe);

        mvc.perform(put("/api/admin/groupes/" + groupe + "/capacite").header(HttpHeaders.AUTHORIZATION, tokenAdmin())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"capacite\":1}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORA-20012"));
    }

    @Test
    void etudiant_neVoitQueSesInscriptions_etNePeutAnnulerCelleDUnAutre() throws Exception {
        long groupe = nouveauGroupe(3);
        long alice = nouvelEtudiant();
        long bob = nouvelEtudiant();
        procedures.inscrireEtudiant(alice, groupe);
        procedures.inscrireEtudiant(bob, groupe);
        long inscriptionDAlice = idInscription(alice, groupe);
        String tokenBob = tokenEtudiant(bob);

        // Bob ne voit que ses propres inscriptions.
        String body = mvc.perform(get("/api/student/inscriptions").header(HttpHeaders.AUTHORIZATION, tokenBob))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode liste = json.readTree(body);
        assertThat(liste).isNotEmpty();
        liste.forEach(n -> assertThat(n.get("idEtudiant").asLong()).isEqualTo(bob));

        // Bob ne peut pas désister Alice : refus par la base (-20016) -> 403.
        mvc.perform(post("/api/student/inscriptions/" + inscriptionDAlice + "/annulation")
                        .header(HttpHeaders.AUTHORIZATION, tokenBob))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ORA-20016"));
        assertThat(statut(inscriptionDAlice)).isEqualTo("CONFIRMEE");
    }

    @Test
    void desistementViaApi_promeutLeSuivant() throws Exception {
        long groupe = nouveauGroupe(1);
        long alice = nouvelEtudiant();
        long bob = nouvelEtudiant();
        procedures.inscrireEtudiant(alice, groupe);
        procedures.inscrireEtudiant(bob, groupe);

        mvc.perform(post("/api/student/inscriptions/" + idInscription(alice, groupe) + "/annulation")
                        .header(HttpHeaders.AUTHORIZATION, tokenEtudiant(alice)))
                .andExpect(status().isOk());

        assertThat(statut(idInscription(bob, groupe))).isEqualTo("CONFIRMEE");
    }
}
