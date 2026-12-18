// Types TypeScript alignés sur les DTO Java (records) de l'API.

export type Role = 'ADMIN' | 'ETUDIANT';
export type StatutInscription = 'CONFIRMEE' | 'ATTENTE' | 'ANNULEE';
export type StatutGroupe = 'OUVERT' | 'FERME';

export interface LoginResponse {
  token: string;
  expiresAt: string;
  email: string;
  role: Role;
  idEtudiant: number | null;
  nom: string | null;
  prenom: string | null;
}

export interface RegisterRequest {
  nom: string;
  prenom: string;
  email: string;
  filiere: string;
  password: string;
}

export interface ApiError {
  code: string;
  message: string;
}

// ----- Espace étudiant -------------------------------------------------
export interface GroupeDisponible {
  idGroupe: number;
  nomGroupe: string;
  dateAtelier: string;
  capacite: number;
  statut: StatutGroupe;
  nbConfirmes: number;
  nbAttente: number;
  placesDisponibles: number;
}

export interface AtelierAvecGroupes {
  idAtelier: number;
  titre: string;
  groupes: GroupeDisponible[];
}

export interface InscriptionResultat {
  idGroupe: number;
  /** Paramètre OUT de inscrire_etudiant : CONFIRMEE ou EN_ATTENTE. */
  statut: 'CONFIRMEE' | 'EN_ATTENTE';
  message: string;
}

export interface Inscription {
  idInscription: number;
  idEtudiant: number;
  nom: string;
  prenom: string;
  email: string;
  filiere: string | null;
  idAtelier: number;
  titreAtelier: string;
  idGroupe: number;
  nomGroupe: string;
  dateAtelier: string;
  dateDemande: string;
  statut: StatutInscription;
  positionAttente: number | null;
}

export interface Message {
  message: string;
}

// ----- Espace responsable ----------------------------------------------
export interface Atelier {
  idAtelier: number;
  titre: string;
  dateCreation: string;
  nbGroupes: number;
}

export interface GroupeGestion {
  idGroupe: number;
  idAtelier: number;
  titreAtelier: string;
  nomGroupe: string;
  dateAtelier: string;
  capacite: number;
  statut: StatutGroupe;
  nbConfirmes: number;
  nbAttente: number;
  nbAnnulees: number;
  placesDisponibles: number;
  tauxRemplissage: number;
}

export interface Etudiant {
  idEtudiant: number;
  nom: string;
  prenom: string;
  email: string;
  filiere: string | null;
  nbInscriptions: number;
}

export interface Historique {
  idHistorique: number;
  idInscription: number;
  idEtudiant: number;
  etudiant: string;
  email: string;
  titreAtelier: string;
  nomGroupe: string;
  operation: 'INSCRIPTION' | 'ANNULATION' | 'PROMOTION' | 'MODIFICATION';
  ancienStatut: StatutInscription | null;
  nouveauStatut: StatutInscription;
  dateOperation: string;
}

export interface AtelierDemande {
  idAtelier: number;
  titre: string;
  nbDemandes: number;
  nbConfirmees: number;
  nbAttente: number;
  nbAnnulees: number;
  rang: number;
}

export interface StatsGlobales {
  nbEtudiants: number;
  nbAteliers: number;
  nbGroupes: number;
  nbConfirmees: number;
  nbAttente: number;
  nbAnnulees: number;
  capaciteTotale: number;
  tauxRemplissageGlobal: number | null;
}

export interface Statistiques {
  globales: StatsGlobales;
  ateliersDemandes: AtelierDemande[];
  groupes: GroupeGestion[];
}

export interface IdResponse {
  id: number;
  message: string;
}
