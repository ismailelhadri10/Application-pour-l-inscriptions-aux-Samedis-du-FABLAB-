package ma.fablab.samedis.student;

import jakarta.validation.Valid;
import java.util.List;
import ma.fablab.samedis.db.FablabProcedures;
import ma.fablab.samedis.db.FablabViews;
import ma.fablab.samedis.dto.StudentDtos.AtelierAvecGroupes;
import ma.fablab.samedis.dto.StudentDtos.InscriptionPerso;
import ma.fablab.samedis.dto.StudentDtos.InscriptionRequest;
import ma.fablab.samedis.dto.StudentDtos.InscriptionResultat;
import ma.fablab.samedis.dto.StudentDtos.Message;
import ma.fablab.samedis.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Espace ÉTUDIANT (/api/student/**, rôle ETUDIANT imposé par SecurityConfig).
 * L'identité de l'étudiant vient TOUJOURS du JWT (@AuthenticationPrincipal),
 * jamais du corps de la requête : un étudiant ne peut agir que pour lui-même.
 */
@RestController
@RequestMapping("/api/student")
public class StudentController {

    private final FablabProcedures procedures;
    private final FablabViews views;

    public StudentController(FablabProcedures procedures, FablabViews views) {
        this.procedures = procedures;
        this.views = views;
    }

    /** Fonctionnalités 1 et 2 : ateliers, groupes et places disponibles. */
    @GetMapping("/ateliers-groupes")
    public List<AtelierAvecGroupes> ateliersGroupes() {
        return views.ateliersAvecGroupes();
    }

    /** Fonctionnalité 3 : demande d'inscription -> CONFIRMEE ou ATTENTE (décidé par Oracle). */
    @PostMapping("/inscriptions")
    @ResponseStatus(HttpStatus.CREATED)
    public InscriptionResultat inscrire(@AuthenticationPrincipal AuthenticatedUser user,
                                        @Valid @RequestBody InscriptionRequest request) {
        String statut = procedures.inscrireEtudiant(user.idEtudiant(), request.idGroupe());
        String message = "CONFIRMEE".equals(statut)
                ? "Inscription confirmée."
                : "Groupe complet : vous êtes placé(e) en liste d'attente.";
        return new InscriptionResultat(request.idGroupe(), statut, message);
    }

    /** Fonctionnalité 4 : mes inscriptions (groupe, date, statut, position d'attente). */
    @GetMapping("/inscriptions")
    public List<InscriptionPerso> mesInscriptions(@AuthenticationPrincipal AuthenticatedUser user) {
        return views.inscriptionsEtudiant(user.idEtudiant());
    }

    /** Fonctionnalité 5 : se désister (appartenance vérifiée par la base, -20016 -> 403). */
    @PostMapping("/inscriptions/{idInscription}/annulation")
    public Message annuler(@AuthenticationPrincipal AuthenticatedUser user,
                           @PathVariable long idInscription) {
        procedures.annulerInscriptionEtudiant(idInscription, user.idEtudiant());
        return new Message("Désistement enregistré.");
    }
}
