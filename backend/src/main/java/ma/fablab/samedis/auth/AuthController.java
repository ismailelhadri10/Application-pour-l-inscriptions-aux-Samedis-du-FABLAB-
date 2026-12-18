package ma.fablab.samedis.auth;

import jakarta.validation.Valid;
import ma.fablab.samedis.db.FablabProcedures;
import ma.fablab.samedis.db.FablabViews;
import ma.fablab.samedis.dto.AuthDtos.LoginRequest;
import ma.fablab.samedis.dto.AuthDtos.LoginResponse;
import ma.fablab.samedis.dto.AuthDtos.RegisterRequest;
import ma.fablab.samedis.error.AuthenticationFailedException;
import ma.fablab.samedis.security.AuthenticatedUser;
import ma.fablab.samedis.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * POST /api/auth/login : vérifie email + mot de passe (BCrypt, table APP_USERS)
 * et renvoie un JWT valable 1 h contenant l'email, le rôle et l'id étudiant.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final FablabProcedures procedures;
    private final FablabViews views;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(FablabProcedures procedures, FablabViews views, PasswordEncoder passwordEncoder,
                          JwtService jwtService) {
        this.procedures = procedures;
        this.views = views;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        var compte = views.compteParEmail(request.email())
                .filter(c -> passwordEncoder.matches(request.password(), c.passwordHash()))
                .orElseThrow(AuthenticationFailedException::new);   // même message : on ne révèle pas si l'email existe
        return session(compte);
    }

    /**
     * POST /api/auth/register : un étudiant crée lui-même son compte (rôle ETUDIANT uniquement).
     * L'étudiant et son compte sont créés en UNE transaction Oracle (ajouter_etudiant_avec_compte) ;
     * email déjà utilisé -> ORA-20011 (409). En cas de succès, l'étudiant est connecté directement.
     */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public LoginResponse register(@Valid @RequestBody RegisterRequest request) {
        procedures.ajouterEtudiantAvecCompte(request.nom(), request.prenom(), request.email(),
                request.filiere(), passwordEncoder.encode(request.password()));
        var compte = views.compteParEmail(request.email()).orElseThrow(AuthenticationFailedException::new);
        return session(compte);
    }

    private LoginResponse session(FablabViews.CompteUtilisateur compte) {
        var user = new AuthenticatedUser(compte.email(), compte.role(), compte.idEtudiant());
        var token = jwtService.generate(user);
        return new LoginResponse(token.token(), token.expiresAt(), compte.email(), compte.role(),
                compte.idEtudiant(), compte.nom(), compte.prenom());
    }
}
