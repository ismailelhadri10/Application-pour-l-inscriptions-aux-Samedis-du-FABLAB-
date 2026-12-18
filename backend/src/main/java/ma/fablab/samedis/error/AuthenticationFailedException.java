package ma.fablab.samedis.error;

/** Identifiants de connexion incorrects (-> 401). */
public class AuthenticationFailedException extends RuntimeException {

    public AuthenticationFailedException() {
        super("Email ou mot de passe incorrect.");
    }
}
