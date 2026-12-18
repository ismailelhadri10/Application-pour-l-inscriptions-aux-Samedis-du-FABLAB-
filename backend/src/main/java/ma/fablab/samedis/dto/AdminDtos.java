package ma.fablab.samedis.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** DTO de l'espace responsable (/api/admin/**). */
public final class AdminDtos {

    private AdminDtos() { }

    // ----- Ateliers ------------------------------------------------------
    public record Atelier(long idAtelier, String titre, LocalDateTime dateCreation, int nbGroupes) { }

    public record AtelierRequest(@NotBlank(message = "obligatoire") @Size(max = 150) String titre) { }

    // ----- Groupes -------------------------------------------------------
    /** Ligne de la vue v_ecran_gestion_groupes. */
    public record GroupeGestion(
            long idGroupe,
            long idAtelier,
            String titreAtelier,
            String nomGroupe,
            LocalDate dateAtelier,
            int capacite,
            String statut,
            int nbConfirmes,
            int nbAttente,
            int nbAnnulees,
            int placesDisponibles,
            BigDecimal tauxRemplissage) { }

    public record GroupeRequest(
            @NotNull(message = "obligatoire") Long idAtelier,
            @NotBlank(message = "obligatoire") @Size(max = 50) String nomGroupe,
            @NotNull(message = "obligatoire") LocalDate dateAtelier,
            @NotNull(message = "obligatoire") @Positive(message = "doit être > 0") Integer capacite) { }

    public record CapaciteRequest(
            @NotNull(message = "obligatoire") @Positive(message = "doit être > 0") Integer capacite) { }

    // ----- Étudiants -----------------------------------------------------
    public record Etudiant(long idEtudiant, String nom, String prenom, String email, String filiere,
                           int nbInscriptions) { }

    public record EtudiantCreation(
            @NotBlank(message = "obligatoire") @Size(max = 50) String nom,
            @NotBlank(message = "obligatoire") @Size(max = 50) String prenom,
            @NotBlank(message = "obligatoire") @Email(message = "format invalide") String email,
            @Size(max = 80) String filiere,
            @NotBlank(message = "obligatoire") @Size(min = 8, message = "8 caractères minimum") String motDePasse) { }

    public record EtudiantModification(
            @NotBlank(message = "obligatoire") @Size(max = 50) String nom,
            @NotBlank(message = "obligatoire") @Size(max = 50) String prenom,
            @NotBlank(message = "obligatoire") @Email(message = "format invalide") String email,
            @Size(max = 80) String filiere) { }

    // ----- Historique et statistiques -------------------------------------
    /** Ligne de la vue v_historique_admin. */
    public record Historique(
            long idHistorique,
            long idInscription,
            long idEtudiant,
            String etudiant,
            String email,
            String titreAtelier,
            String nomGroupe,
            String operation,
            String ancienStatut,
            String nouveauStatut,
            LocalDateTime dateOperation) { }

    /** Ligne de la vue v_ateliers_demandes. */
    public record AtelierDemande(long idAtelier, String titre, int nbDemandes, int nbConfirmees,
                                 int nbAttente, int nbAnnulees, int rang) { }

    /** Vue v_stats_globales. */
    public record StatsGlobales(int nbEtudiants, int nbAteliers, int nbGroupes, int nbConfirmees,
                                int nbAttente, int nbAnnulees, int capaciteTotale,
                                BigDecimal tauxRemplissageGlobal) { }

    public record Statistiques(StatsGlobales globales, List<AtelierDemande> ateliersDemandes,
                               List<GroupeGestion> groupes) { }

    public record IdResponse(long id, String message) { }
}
