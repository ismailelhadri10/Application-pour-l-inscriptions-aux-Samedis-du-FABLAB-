package ma.fablab.samedis.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** DTO de l'espace étudiant (/api/student/**). */
public final class StudentDtos {

    private StudentDtos() { }

    /** Un groupe tel qu'affiché à l'étudiant (vue v_ecran_ateliers). */
    public record GroupeDisponible(
            long idGroupe,
            String nomGroupe,
            LocalDate dateAtelier,
            int capacite,
            String statut,
            int nbConfirmes,
            int nbAttente,
            int placesDisponibles) { }

    /** Un atelier et ses groupes. */
    public record AtelierAvecGroupes(
            long idAtelier,
            String titre,
            List<GroupeDisponible> groupes) { }

    /** Corps de POST /api/student/inscriptions : l'id étudiant vient du JWT, jamais du corps. */
    public record InscriptionRequest(
            @NotNull(message = "obligatoire") @Positive(message = "doit être positif") Long idGroupe) { }

    /** Résultat d'une demande d'inscription (paramètre OUT p_statut). */
    public record InscriptionResultat(long idGroupe, String statut, String message) { }

    /** Une ligne de la vue v_ecran_inscriptions_perso. */
    public record InscriptionPerso(
            long idInscription,
            long idEtudiant,
            String nom,
            String prenom,
            String email,
            String filiere,
            long idAtelier,
            String titreAtelier,
            long idGroupe,
            String nomGroupe,
            LocalDate dateAtelier,
            LocalDateTime dateDemande,
            String statut,
            Integer positionAttente) { }

    public record Message(String message) { }
}
