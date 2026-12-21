import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { messageErreur } from '../api/client';
import { homeOf, useAuth } from '../auth/AuthContext';
import { BrandMark } from '../layouts/Shell';

type Mode = 'connexion' | 'creation';

/**
 * Page d'accueil non connectée : connexion ou création de compte.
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
      <aside className="login-atelier">
        <div className="brand">
          <BrandMark />
          <span className="brand-text">
            <strong>Samedis du FABLAB</strong>
            <small>Faculté polydisciplinaire de Larache</small>
          </span>
        </div>
        <div className="login-accroche">
          <h1>Le samedi, on fabrique.</h1>
          <p>Choisissez un atelier, réservez votre place dans un groupe.
            Si c'est complet, la liste d'attente vous place dès qu'une place se libère.</p>
        </div>
        <FablabIllustration />
        <ul className="login-themes" aria-label="Thèmes des ateliers">
          <li>Impression 3D</li>
          <li>Raspberry Pi</li>
          <li>Objets connectés</li>
          <li>Maintenance PC</li>
        </ul>
      </aside>

      <div className="login-form-zone">
        <form className="login-form" onSubmit={onSubmit}>
          <h2>{creation ? 'Créer votre compte' : 'Connexion'}</h2>
          <p className="intro">
            {creation
              ? 'Pour les étudiants qui n\u2019ont pas encore de compte.'
              : 'Avec l\u2019email et le mot de passe de votre compte.'}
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
                <span>Filière <span className="hint">facultatif</span></span>
                <input maxLength={80} value={filiere} placeholder="Master DevOps et Cloud"
                       onChange={(e) => setFiliere(e.target.value)} />
              </label>
            </>
          )}

          <label>
            Email
            <input type="email" autoComplete="username" required maxLength={120} value={email}
                   onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@etu.uae.ac.ma" />
          </label>
          <label>
            <span>Mot de passe {creation && <span className="hint">8 caractères minimum</span>}</span>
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
            {busy ? 'Un instant…' : creation ? 'Créer mon compte' : 'Se connecter'}
          </button>

          <p className="login-switch">
            {creation ? 'Vous avez déjà un compte ? ' : 'Première fois au FABLAB ? '}
            <button type="button" className="link-btn" onClick={() => changerMode(creation ? 'connexion' : 'creation')}>
              {creation ? 'Se connecter' : 'Créer un compte'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}

/** Dessin au trait façon plan technique : imprimante 3D, carte Raspberry Pi, engrenage, pistes de circuit. */
function FablabIllustration() {
  const dents = Array.from({ length: 10 }, (_, i) => i * 36);
  return (
    <svg className="login-illus" viewBox="0 0 460 260" aria-hidden="true" fill="none"
         stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* Imprimante 3D */}
      <g>
        <rect x="20" y="30" width="150" height="190" rx="6" />
        <line x1="20" y1="70" x2="170" y2="70" />
        <rect x="70" y="62" width="34" height="18" rx="3" />
        <path d="M82 80 L87 92 L92 80" />
        <rect x="40" y="196" width="110" height="10" rx="2" />
        <path d="M68 196 L72 150 L118 150 L122 196" className="illus-accent" />
        <line x1="70" y1="172" x2="120" y2="172" className="illus-accent" />
        <line x1="71" y1="161" x2="119" y2="161" className="illus-accent" />
        <line x1="70" y1="184" x2="121" y2="184" className="illus-accent" />
        <line x1="40" y1="220" x2="40" y2="232" /><line x1="150" y1="220" x2="150" y2="232" />
      </g>
      {/* Carte Raspberry Pi */}
      <g>
        <rect x="210" y="120" width="170" height="110" rx="8" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={226 + i * 12} cy="134" r="2.2" />
        ))}
        <rect x="250" y="160" width="40" height="40" rx="3" />
        <path d="M258 160 v-6 M270 160 v-6 M282 160 v-6 M258 200 v6 M270 200 v6 M282 200 v6" />
        <rect x="380" y="150" width="20" height="24" rx="2" />
        <rect x="380" y="186" width="20" height="24" rx="2" />
        <rect x="314" y="170" width="38" height="28" rx="3" />
        <circle cx="222" cy="218" r="4" /><circle cx="368" cy="218" r="4" />
      </g>
      {/* Pistes de circuit */}
      <g className="illus-accent">
        <path d="M170 110 H192 L210 92 H262" />
        <circle cx="266" cy="92" r="4" />
        <path d="M170 130 H198 V150 H210" />
        <path d="M290 180 H306 V120" />
      </g>
      {/* Engrenage */}
      <g transform="translate(380 60)">
        {dents.map((a) => (
          <rect key={a} x="-6" y="-44" width="12" height="14" rx="2" transform={`rotate(${a})`} />
        ))}
        <circle r="31" />
        <circle r="11" />
      </g>
    </svg>
  );
}
