package ma.fablab.samedis.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import ma.fablab.samedis.config.AppProperties;
import org.springframework.stereotype.Service;

/**
 * Création et vérification des jetons JWT (HMAC-SHA256).
 * Contenu du jeton : sub = email, role = ADMIN|ETUDIANT, idEtudiant (null pour ADMIN).
 */
@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMinutes;

    public JwtService(AppProperties props) {
        this.key = Keys.hmacShaKeyFor(props.jwt().secret().getBytes(StandardCharsets.UTF_8));
        this.expirationMinutes = props.jwt().expirationMinutes();
    }

    public record IssuedToken(String token, Instant expiresAt) { }

    public IssuedToken generate(AuthenticatedUser user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(expirationMinutes, ChronoUnit.MINUTES);
        String token = Jwts.builder()
                .subject(user.email())
                .claim("role", user.role())
                .claim("idEtudiant", user.idEtudiant())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(key)
                .compact();
        return new IssuedToken(token, expiresAt);
    }

    /** Retourne l'utilisateur si le jeton est valide (signature + expiration), sinon vide. */
    public Optional<AuthenticatedUser> parse(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).build()
                    .parseSignedClaims(token).getPayload();
            Number idEtudiant = claims.get("idEtudiant", Number.class);
            return Optional.of(new AuthenticatedUser(
                    claims.getSubject(),
                    claims.get("role", String.class),
                    idEtudiant == null ? null : idEtudiant.longValue()));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
