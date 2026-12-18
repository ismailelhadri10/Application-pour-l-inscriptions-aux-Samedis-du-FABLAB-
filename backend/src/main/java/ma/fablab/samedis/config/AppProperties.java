package ma.fablab.samedis.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Propriétés "app.*" de application.yml (JWT et CORS). */
@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Cors cors) {

    public record Jwt(String secret, long expirationMinutes) { }

    public record Cors(List<String> allowedOrigins) { }
}
