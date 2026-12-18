import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

/** Cadre commun : barre latérale (menu propre à l'espace) + contenu. */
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
    <div className="shell">
      <aside className={`sidebar ${menuOuvert ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-logo">FL</span>
          <div>
            <strong>Samedis du FABLAB</strong>
            <small>{espace}</small>
          </div>
          <button className="menu-toggle" onClick={() => setMenuOuvert(!menuOuvert)} aria-label="Menu">☰</button>
        </div>
        <nav onClick={() => setMenuOuvert(false)}>
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}
                     className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="user-box">
          <div className="user-name">{nom}</div>
          <div className="muted small">{session?.email}</div>
          <button className="btn btn-ghost btn-sm" onClick={seDeconnecter}>Se déconnecter</button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
