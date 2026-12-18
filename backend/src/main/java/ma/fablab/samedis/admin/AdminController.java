package ma.fablab.samedis.admin;

import jakarta.validation.Valid;
import java.util.List;
import ma.fablab.samedis.db.FablabProcedures;
import ma.fablab.samedis.db.FablabViews;
import ma.fablab.samedis.dto.AdminDtos.Atelier;
import ma.fablab.samedis.dto.AdminDtos.AtelierRequest;
import ma.fablab.samedis.dto.AdminDtos.CapaciteRequest;
import ma.fablab.samedis.dto.AdminDtos.Etudiant;
import ma.fablab.samedis.dto.AdminDtos.EtudiantCreation;
import ma.fablab.samedis.dto.AdminDtos.EtudiantModification;
import ma.fablab.samedis.dto.AdminDtos.GroupeGestion;
import ma.fablab.samedis.dto.AdminDtos.GroupeRequest;
import ma.fablab.samedis.dto.AdminDtos.Historique;
import ma.fablab.samedis.dto.AdminDtos.IdResponse;
import ma.fablab.samedis.dto.AdminDtos.Statistiques;
import ma.fablab.samedis.dto.StudentDtos.InscriptionPerso;
import ma.fablab.samedis.dto.StudentDtos.Message;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Espace RESPONSABLE FABLAB (/api/admin/**, rôle ADMIN imposé par SecurityConfig).
 * Chaque écriture = un appel de procédure ; chaque lecture = une vue.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final FablabProcedures procedures;
    private final FablabViews views;
    private final PasswordEncoder passwordEncoder;

    public AdminController(FablabProcedures procedures, FablabViews views, PasswordEncoder passwordEncoder) {
        this.procedures = procedures;
        this.views = views;
        this.passwordEncoder = passwordEncoder;
    }

    // ----- Tableau de bord ---------------------------------------------------

    @GetMapping("/stats")
    public Statistiques stats() {
        return new Statistiques(views.statsGlobales(), views.ateliersDemandes(), views.groupesGestion());
    }

    // ----- Ateliers ----------------------------------------------------------

    @GetMapping("/ateliers")
    public List<Atelier> ateliers() {
        return views.ateliers();
    }

    @PostMapping("/ateliers")
    @ResponseStatus(HttpStatus.CREATED)
    public IdResponse ajouterAtelier(@Valid @RequestBody AtelierRequest request) {
        return new IdResponse(procedures.ajouterAtelier(request.titre()), "Atelier créé.");
    }

    @PutMapping("/ateliers/{id}")
    public Message modifierAtelier(@PathVariable long id, @Valid @RequestBody AtelierRequest request) {
        procedures.modifierAtelier(id, request.titre());
        return new Message("Atelier modifié.");
    }

    @DeleteMapping("/ateliers/{id}")
    public Message supprimerAtelier(@PathVariable long id) {
        procedures.supprimerAtelier(id);
        return new Message("Atelier supprimé.");
    }

    // ----- Groupes -----------------------------------------------------------

    @GetMapping("/groupes")
    public List<GroupeGestion> groupes() {
        return views.groupesGestion();
    }

    @PostMapping("/groupes")
    @ResponseStatus(HttpStatus.CREATED)
    public IdResponse creerGroupe(@Valid @RequestBody GroupeRequest r) {
        long id = procedures.creerGroupe(r.idAtelier(), r.nomGroupe(), r.dateAtelier(), r.capacite());
        return new IdResponse(id, "Groupe créé.");
    }

    @PutMapping("/groupes/{id}/capacite")
    public Message modifierCapacite(@PathVariable long id, @Valid @RequestBody CapaciteRequest r) {
        procedures.modifierCapaciteGroupe(id, r.capacite());
        return new Message("Capacité mise à jour.");
    }

    @PostMapping("/groupes/{id}/cloture")
    public Message cloturer(@PathVariable long id) {
        procedures.cloturerInscriptions(id);
        return new Message("Inscriptions clôturées.");
    }

    @PostMapping("/groupes/{id}/reouverture")
    public Message rouvrir(@PathVariable long id) {
        procedures.rouvrirInscriptions(id);
        return new Message("Inscriptions rouvertes.");
    }

    // ----- Étudiants ---------------------------------------------------------

    @GetMapping("/etudiants")
    public List<Etudiant> etudiants() {
        return views.etudiants();
    }

    /** Crée l'étudiant ET son compte (une seule transaction Oracle). Le hash BCrypt est calculé ici. */
    @PostMapping("/etudiants")
    @ResponseStatus(HttpStatus.CREATED)
    public IdResponse ajouterEtudiant(@Valid @RequestBody EtudiantCreation r) {
        long id = procedures.ajouterEtudiantAvecCompte(r.nom(), r.prenom(), r.email(), r.filiere(),
                passwordEncoder.encode(r.motDePasse()));
        return new IdResponse(id, "Étudiant et compte créés.");
    }

    @PutMapping("/etudiants/{id}")
    public Message modifierEtudiant(@PathVariable long id, @Valid @RequestBody EtudiantModification r) {
        procedures.modifierEtudiant(id, r.nom(), r.prenom(), r.email(), r.filiere());
        return new Message("Étudiant modifié.");
    }

    @DeleteMapping("/etudiants/{id}")
    public Message supprimerEtudiant(@PathVariable long id) {
        procedures.supprimerEtudiant(id);
        return new Message("Étudiant supprimé.");
    }

    // ----- Inscriptions et historique (lecture seule) -------------------------

    /** Qui est inscrit (CONFIRMEE), qui attend (ATTENTE), qui s'est désisté (ANNULEE). */
    @GetMapping("/inscriptions")
    public List<InscriptionPerso> inscriptions(@RequestParam(required = false) String statut) {
        return views.inscriptions(statut);
    }

    @GetMapping("/historique")
    public List<Historique> historique() {
        return views.historique();
    }
}
