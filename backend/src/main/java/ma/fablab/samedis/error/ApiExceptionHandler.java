package ma.fablab.samedis.error;

import java.sql.SQLException;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Traduit les erreurs en réponses JSON {code, message}, sans pile d'appels.
 * Les erreurs métier viennent d'Oracle (RAISE_APPLICATION_ERROR -200xx) : on lit
 * le code ORA et on renvoie le message français écrit dans la base.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /** Code Oracle (sans signe) -> statut HTTP. */
    private static final Map<Integer, HttpStatus> ORACLE_STATUS = Map.ofEntries(
            Map.entry(20001, HttpStatus.NOT_FOUND),             // étudiant / groupe introuvable
            Map.entry(20002, HttpStatus.CONFLICT),              // groupe fermé
            Map.entry(20003, HttpStatus.CONFLICT),              // inscription active existante
            Map.entry(20004, HttpStatus.NOT_FOUND),             // inscription introuvable
            Map.entry(20005, HttpStatus.CONFLICT),              // déjà annulée
            Map.entry(20006, HttpStatus.NOT_FOUND),             // atelier introuvable
            Map.entry(20007, HttpStatus.CONFLICT),              // atelier avec groupes
            Map.entry(20008, HttpStatus.CONFLICT),              // nom de groupe déjà utilisé
            Map.entry(20009, HttpStatus.NOT_FOUND),             // groupe introuvable
            Map.entry(20010, HttpStatus.FORBIDDEN),             // suppression d'inscription interdite
            Map.entry(20011, HttpStatus.CONFLICT),              // email déjà utilisé
            Map.entry(20012, HttpStatus.CONFLICT),              // capacité < confirmés
            Map.entry(20013, HttpStatus.NOT_FOUND),             // étudiant introuvable
            Map.entry(20014, HttpStatus.CONFLICT),              // étudiant avec inscriptions
            Map.entry(20015, HttpStatus.BAD_REQUEST),           // données invalides
            Map.entry(20016, HttpStatus.FORBIDDEN),             // inscription d'un autre étudiant
            Map.entry(20017, HttpStatus.CONFLICT),              // déjà confirmé dans l'atelier
            Map.entry(20098, HttpStatus.INTERNAL_SERVER_ERROR),
            Map.entry(20099, HttpStatus.INTERNAL_SERVER_ERROR));

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ApiError> handleDatabase(DataAccessException ex) {
        SQLException sql = findSqlException(ex);
        if (sql != null && sql.getErrorCode() >= 20000 && sql.getErrorCode() <= 20999) {
            int code = sql.getErrorCode();
            HttpStatus status = ORACLE_STATUS.getOrDefault(code, HttpStatus.INTERNAL_SERVER_ERROR);
            if (status.is5xxServerError()) {
                log.error("Erreur Oracle ORA-{} : {}", code, sql.getMessage());
            }
            return ResponseEntity.status(status)
                    .body(new ApiError("ORA-" + code, oracleMessage(sql.getMessage())));
        }
        log.error("Erreur d'accès aux données", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiError("ERREUR_BASE", "Erreur interne de la base de données."));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + " : " + f.getDefaultMessage())
                .collect(Collectors.joining(" ; "));
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION", message));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ApiError> handleBadRequest(Exception ex) {
        return ResponseEntity.badRequest().body(new ApiError("REQUETE_INVALIDE", "Requête invalide."));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ApiError("INTROUVABLE", "Ressource introuvable."));
    }

    @ExceptionHandler(AuthenticationFailedException.class)
    public ResponseEntity<ApiError> handleLogin(AuthenticationFailedException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ApiError("AUTH_INVALIDE", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleOther(Exception ex) {
        log.error("Erreur inattendue", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiError("ERREUR_INTERNE", "Erreur interne du serveur."));
    }

    private static SQLException findSqlException(Throwable t) {
        while (t != null) {
            if (t instanceof SQLException sql) {
                return sql;
            }
            t = t.getCause();
        }
        return null;
    }

    /**
     * "ORA-20003: Vous avez déjà ...\nORA-06512: at ..." -> "Vous avez déjà ..."
     * Pour les erreurs inattendues (-20098/-20099) on coupe le détail technique ": ORA-...".
     */
    static String oracleMessage(String raw) {
        if (raw == null) {
            return "Erreur de la base de données.";
        }
        String first = raw.lines().findFirst().orElse(raw);
        first = first.replaceFirst("^ORA-\\d{5}:\\s*", "");
        int technical = first.indexOf(" : ORA-");
        return technical > 0 ? first.substring(0, technical) + "." : first.trim();
    }
}
