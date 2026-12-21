import { useEffect, type ReactNode } from 'react';
import type { StatutGroupe, StatutInscription } from '../api/types';

// ----- Formatage (français) ------------------------------------------------
function toDate(iso: string): Date {
  return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return toDate(iso).toLocaleDateString('fr-FR', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function formatDateHeure(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** Découpe une date pour le talon des billets : « sam. » / « 14 » / « déc. ». */
export function dateParts(iso: string) {
  const d = toDate(iso);
  return {
    jour: d.toLocaleDateString('fr-FR', { weekday: 'short' }),
    num: d.toLocaleDateString('fr-FR', { day: 'numeric' }),
    mois: d.toLocaleDateString('fr-FR', { month: 'short' }),
    complet: d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  };
}

export function estPasse(iso: string): boolean {
  const auj = new Date();
  auj.setHours(0, 0, 0, 0);
  return toDate(iso) < auj;
}

// ----- Statuts -----------------------------------------------------------------
const LIBELLES: Record<StatutInscription, string> = {
  CONFIRMEE: 'Confirmée',
  ATTENTE: 'En attente',
  ANNULEE: 'Annulée',
};

/** Le carré devant le libellé reprend la légende des places (occupée / attente / libre). */
export function StatutBadge({ statut }: { statut: StatutInscription }) {
  return <span className={`statut statut-${statut.toLowerCase()}`}>{LIBELLES[statut]}</span>;
}

export function GroupeBadge({ statut }: { statut: StatutGroupe }) {
  return <span className={`etat-groupe ${statut === 'OUVERT' ? 'ouvert' : 'ferme'}`}>
    {statut === 'OUVERT' ? 'Ouvert' : 'Clôturé'}
  </span>;
}

const OPERATIONS: Record<string, string> = {
  INSCRIPTION: 'Inscription',
  ANNULATION: 'Désistement',
  PROMOTION: 'Promotion',
  MODIFICATION: 'Modification',
};

export function OperationBadge({ operation }: { operation: string }) {
  return <span className={`operation op-${operation.toLowerCase()}`}>{OPERATIONS[operation] ?? operation}</span>;
}

// ----- Mise en page ----------------------------------------------------------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Etat({ isLoading, error, vide, videMessage, children }: {
  isLoading: boolean; error: unknown; vide?: boolean; videMessage?: ReactNode; children: ReactNode;
}) {
  if (isLoading) return <div className="etat" aria-busy="true"><span className="loader" />Chargement</div>;
  if (error) return (
    <div className="etat etat-erreur" role="alert">
      Les données n'ont pas pu être chargées. Vérifiez que l'API est démarrée, puis rechargez la page.
    </div>
  );
  if (vide) return <div className="etat">{videMessage ?? 'Rien à afficher pour le moment.'}</div>;
  return <>{children}</>;
}

/**
 * Plan des places d'un groupe : un carré par place.
 * Occupée (encre), libre (contour), et la file d'attente en jaune après un espace.
 * Au-delà de 40 places, on bascule sur une barre continue pour rester lisible.
 */
export function Places({ confirmes, capacite, attente = 0, compact }: {
  confirmes: number; capacite: number; attente?: number; compact?: boolean;
}) {
  const occupees = Math.min(confirmes, capacite);
  const label = `${occupees} place${occupees > 1 ? 's' : ''} occupée${occupees > 1 ? 's' : ''} sur ${capacite}`
    + (attente > 0 ? `, ${attente} en attente` : '');

  if (capacite > 40) {
    const pct = capacite > 0 ? Math.round((occupees * 100) / capacite) : 0;
    return (
      <div className="places-barre" role="img" aria-label={label}>
        <span style={{ width: `${pct}%` }} />
      </div>
    );
  }

  const attenteVisible = Math.min(attente, 8);
  return (
    <div className={`places ${compact ? 'compact' : ''}`} role="img" aria-label={label}>
      {Array.from({ length: capacite }, (_, i) => (
        <span key={i} className={i < occupees ? 'place prise' : 'place'} />
      ))}
      {attenteVisible > 0 && <span className="places-sep" />}
      {Array.from({ length: attenteVisible }, (_, i) => <span key={`a${i}`} className="place attente" />)}
      {attente > attenteVisible && <span className="places-plus">+{attente - attenteVisible}</span>}
    </div>
  );
}

/** Talon de billet : la date du samedi, lisible d'un coup d'œil. */
export function Talon({ date, grand }: { date: string; grand?: boolean }) {
  const p = dateParts(date);
  return (
    <div className={`talon ${grand ? 'grand' : ''}`} title={p.complet}>
      <span className="talon-jour">{p.jour}</span>
      <span className="talon-num">{p.num}</span>
      <span className="talon-mois">{p.mois}</span>
    </div>
  );
}

// ----- Boîte de dialogue de confirmation -------------------------------------
export function ConfirmDialog({ open, title, children, confirmLabel, danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; children: ReactNode; confirmLabel: string; danger?: boolean;
  busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titre"
           onClick={(e) => e.stopPropagation()}>
        <h2 id="modal-titre">{title}</h2>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Annuler</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}
                  autoFocus>
            {busy ? 'Un instant…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
