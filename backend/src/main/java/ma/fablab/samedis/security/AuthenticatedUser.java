package ma.fablab.samedis.security;

/**
 * Utilisateur connecté, reconstruit à partir du JWT à chaque requête (API sans état).
 * idEtudiant est NULL pour le responsable (ADMIN).
 */
public record AuthenticatedUser(String email, String role, Long idEtudiant) {

    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_ETUDIANT = "ETUDIANT";
}
