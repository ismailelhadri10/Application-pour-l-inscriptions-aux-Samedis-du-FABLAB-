package ma.fablab.samedis.error;

/**
 * Corps JSON de toutes les erreurs de l'API : {"code": "...", "message": "..."}.
 * Pour une erreur métier Oracle, code = "ORA-200xx" et message = texte français de la base.
 */
public record ApiError(String code, String message) { }
