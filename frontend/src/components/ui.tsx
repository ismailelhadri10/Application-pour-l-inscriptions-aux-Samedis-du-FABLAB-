import { useEffect, type ReactNode } from 'react';
import type { StatutGroupe, StatutInscription } from '../api/types';

// ----- Formatage (français) ------------------------------------------------
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('fr-FR', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function formatDateHeure(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ----- Badges ----------------------------------------------------------------
const LIBELLES: Record<StatutInscription, string> = {
  CONFIRMEE: 'Confirmée',
  ATTENTE: 'En attente',
  ANNULEE: 'Annulée',
};

export function StatutBadge({ statut }: { statut: StatutInscription }) {
  return <span className={`badge badge-${statut.toLowerCase()}`}>{LIBELLES[statut]}</span>;
}

export function GroupeBadge({ statut }: { statut: StatutGroupe }) {
  return <span className={`badge ${statut === 'OUVERT' ? 'badge-ouvert' : 'badge-ferme'}`}>
    {statut === 'OUVERT' ? 'Ouvert' : 'Clôturé'}
  </span>;
}

export function OperationBadge({ operation }: { operation: string }) {
  return <span className={`badge badge-op-${operation.toLowerCase()}`}>{operation}</span>;
}

// ----- Mise en page ----------------------------------------------------------
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Etat({ isLoading, error, vide, children }: {
  isLoading: boolean; error: unknown; vide?: boolean; children: ReactNode;
}) {
  if (isLoading) return <div className="card muted">Chargement…</div>;
  if (error) return <div className="card error-box">Impossible de charger les données.</div>;
  if (vide) return <div className="card muted">Aucune donnée pour le moment.</div>;
  return <>{children}</>;
}

/** Barre de remplissage d'un groupe (capacité). */
export function Jauge({ valeur, max }: { valeur: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((valeur * 100) / max)) : 0;
  return (
    <div className="jauge" aria-label={`${valeur} sur ${max}`}>
      <div className={`jauge-fill ${pct >= 100 ? 'plein' : ''}`} style={{ width: `${pct}%` }} />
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
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Annuler</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Patientez…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
