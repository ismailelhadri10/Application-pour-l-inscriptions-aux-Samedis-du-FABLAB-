import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

/** Logo : une plaque de bouleau et quatre places, dont une en attente. */
export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="7" fill="#e8d7b5" />
      <rect x="7" y="7" width="8.5" height="8.5" rx="1.8" fill="#1b2b44" />
      <rect x="18.5" y="7" width="8.5" height="8.5" rx="1.8" fill="#1b2b44" />
      <rect x="7" y="18.5" width="8.5" height="8.5" rx="1.8" fill="#1b2b44" />
      <rect x="18.5" y="18.5" width="8.5" height="8.5" rx="1.8" fill="#f2c230" />
    </svg>
  );
}

/** Cadre commun : bandeau avec la navigation propre à l'espace, puis le contenu. */
export function Shell({ espace, items }: { espace: string; items: NavItem[] }) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuOuvert, setMenuOuvert] = useState(false);

  const seDeconnecter = () => {
    logout();
    queryClient.clear();   // aucune donnée d'un compte ne reste en cache pour le suivant
    navigate('/login', { replace: true });
  };

  const nom = session?.prenom ? `${session.prenom} ${session.nom}` : session?.email;

  return (
    <div className={`shell shell-${items.length > 4 ? 'admin' : 'etudiant'}`}>
      <header className={`topbar ${menuOuvert ? 'open' : ''}`}>
        <div className="topbar-inner">
          <NavLink to={items[0].to} className="brand" onClick={() => setMenuOuvert(false)}>
            <BrandMark />
            <span className="brand-text">
              <strong>Samedis du FABLAB</strong>
              <small>{espace}</small>
            </span>
          </NavLink>
          <button className="menu-toggle" onClick={() => setMenuOuvert(!menuOuvert)}
                  aria-expanded={menuOuvert} aria-controls="navigation">
            {menuOuvert ? 'Fermer' : 'Menu'}
          </button>
          <nav id="navigation" className="tabs" aria-label="Navigation principale" onClick={() => setMenuOuvert(false)}>
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}
                       className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <div className="account-name">
              <strong>{nom}</strong>
              {session?.prenom && <small>{session.email}</small>}
            </div>
            <button className="btn btn-sm btn-band" onClick={seDeconnecter}>Se déconnecter</button>
          </div>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
