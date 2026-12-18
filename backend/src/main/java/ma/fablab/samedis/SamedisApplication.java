package ma.fablab.samedis;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Point d'entrée de l'API "Samedis du FABLAB".
 * L'API est volontairement FINE : toutes les règles de gestion (RG01..RG12) sont
 * dans Oracle (procédures, triggers, contraintes). Java ne fait qu'authentifier,
 * appeler les procédures et lire les vues.
 * (UserDetailsServiceAutoConfiguration exclu : l'authentification est faite par JWT.)
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
public class SamedisApplication {

    public static void main(String[] args) {
        SpringApplication.run(SamedisApplication.class, args);
    }
}
