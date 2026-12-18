import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { messageErreur } from '../api/client';
import { homeOf, useAuth } from '../auth/AuthContext';

type Mode = 'connexion' | 'creation';

/**
 * Page d'accueil non connectée : deux onglets.
 *  - Connexion : compte existant -> redirection selon le rôle (ADMIN -> /admin, ETUDIANT -> /student).
 *  - Créer un compte : un nouvel étudiant crée son compte puis est connecté directement.
 *    Si l'email existe déjà, la base refuse (ORA-20011) et on propose de se connecter.
 */
export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('connexion');
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [filiere, setFiliere] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [emailExiste, setEmailExiste] = useState(false);

  const changerMode = (m: Mode) => {
    setMode(m);
    setErreur(null);
    setEmailExiste(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEmailExiste(false);

    if (mode === 'creation') {
      if (password.length < 8) return setErreur('Le mot de passe doit contenir au moins 8 caractères.');
      if (password !== confirmation) return setErreur('Les deux mots de passe ne correspondent pas.');
    }

    setBusy(true);
    try {
      const session = mode === 'connexion'
        ? await login(email, password)
        : await register({ nom, prenom, email, filiere, password });
      toast.success(mode === 'connexion'
        ? `Bienvenue${session.prenom ? ' ' + session.prenom : ''} !`
        : `Compte créé. Bienvenue ${session.prenom ?? ''} !`);
      navigate(homeOf(session.role), { replace: true });
    } catch (err) {
      const message = messageErreur(err);
      setErreur(message);
      // Email déjà utilisé : le compte existe, l'utilisateur doit simplement se connecter.
      if (mode === 'creation' && /déjà utilisé/i.test(message)) setEmailExiste(true);
    } finally {
      setBusy(false);
    }
  };

  const creation = mode === 'creation';

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={onSubmit}>
        <div className="brand brand-login">
          <span className="brand-logo">FL</span>
          <div>
            <strong>Samedis du FABLAB</strong>
            <small>Faculté polydisciplinaire de Larache</small>
          </div>
        </div>

        <div className="login-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!creation}
                  className={!creation ? 'active' : ''} onClick={() => changerMode('connexion')}>
            Connexion
          </button>
          <button type="button" role="tab" aria-selected={creation}
                  className={creation ? 'active' : ''} onClick={() => changerMode('creation')}>
            Créer un compte
          </button>
        </div>

        <p className="muted">
          {creation
            ? 'Nouvel étudiant ? Créez votre compte pour vous inscrire aux ateliers.'
            : 'Inscrivez-vous aux ateliers pratiques du samedi.'}
        </p>

        {creation && (
          <>
            <div className="login-row">
              <label>
                Prénom
                <input required maxLength={50} autoComplete="given-name" value={prenom}
                       onChange={(e) => setPrenom(e.target.value)} />
              </label>
              <label>
                Nom
                <input required maxLength={50} autoComplete="family-name" value={nom}
                       onChange={(e) => setNom(e.target.value)} />
              </label>
            </div>
            <label>
              Filière
              <input maxLength={80} value={filiere} placeholder="ex. Master DevOps et Cloud"
                     onChange={(e) => setFiliere(e.target.value)} />
            </label>
          </>
        )}

        <label>
          Email
          <input type="email" autoComplete="username" required maxLength={120} value={email}
                 onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@etu.fablab.ma" />
        </label>
        <label>
          Mot de passe
          <input type="password" autoComplete={creation ? 'new-password' : 'current-password'} required
                 minLength={creation ? 8 : undefined} value={password}
                 onChange={(e) => setPassword(e.target.value)} />
        </label>
        {creation && (
          <label>
            Confirmer le mot de passe
            <input type="password" autoComplete="new-password" required value={confirmation}
                   onChange={(e) => setConfirmation(e.target.value)} />
          </label>
        )}

        {erreur && (
          <div className="error-box" role="alert">
            {erreur}
            {emailExiste && (
              <> {' '}
                <button type="button" className="link-btn" onClick={() => changerMode('connexion')}>
                  Se connecter avec cet email
                </button>
              </>
            )}
          </div>
        )}

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Veuillez patienter…' : creation ? 'Créer mon compte' : 'Se connecter'}
        </button>

        <p className="login-switch muted">
          {creation ? 'Vous avez déjà un compte ? ' : 'Pas encore de compte ? '}
          <button type="button" className="link-btn" onClick={() => changerMode(creation ? 'connexion' : 'creation')}>
            {creation ? 'Se connecter' : 'Créer un compte'}
          </button>
        </p>
      </form>
    </div>
  );
}
