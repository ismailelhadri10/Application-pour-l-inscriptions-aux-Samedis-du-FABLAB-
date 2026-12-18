package ma.fablab.samedis.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** DTO de l'authentification. */
public final class AuthDtos {

    private AuthDtos() { }

    public record LoginRequest(
            @NotBlank(message = "obligatoire") @Email(message = "format invalide") String email,
            @NotBlank(message = "obligatoire") String password) { }

    /** Création de compte par l'étudiant lui-même (page de connexion). */
    public record RegisterRequest(
            @NotBlank(message = "obligatoire") @Size(max = 50) String nom,
            @NotBlank(message = "obligatoire") @Size(max = 50) String prenom,
            @NotBlank(message = "obligatoire") @Email(message = "format invalide") @Size(max = 120) String email,
            @Size(max = 80) String filiere,
            @NotBlank(message = "obligatoire") @Size(min = 8, message = "8 caractères minimum") String password) { }

    public record LoginResponse(
            String token,
            Instant expiresAt,
            String email,
            String role,
            Long idEtudiant,
            String nom,
            String prenom) { }
}
