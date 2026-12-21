import { useState } from 'react';
import { Etat, formatDateHeure, OperationBadge, PageHeader, StatutBadge } from '../../components/ui';
import { useHistorique } from './queries';

const OPERATIONS = [
  { value: '', label: 'Toutes' },
  { value: 'INSCRIPTION', label: 'Inscriptions' },
  { value: 'ANNULATION', label: 'Désistements' },
  { value: 'PROMOTION', label: 'Promotions' },
];

/** Journal écrit par le trigger trg_journal_inscriptions. */
export default function HistoriquePage() {
  const { data, isLoading, error } = useHistorique();
  const [operation, setOperation] = useState('');
  const lignes = (data ?? []).filter((h) => !operation || h.operation === operation);

  return (
    <>
      <PageHeader title="Historique" subtitle="Chaque changement de statut d'une inscription, enregistré automatiquement par la base." />
      <div className="filters">
        <div className="segment" role="tablist" aria-label="Type d'opération">
          {OPERATIONS.map((op) => (
            <button key={op.value} role="tab" aria-selected={operation === op.value} onClick={() => setOperation(op.value)}>
              {op.label}
            </button>
          ))}
        </div>
      </div>
      <Etat isLoading={isLoading} error={error} vide={lignes.length === 0} videMessage="Aucune opération de ce type.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Opération</th><th>Étudiant</th><th>Atelier et groupe</th><th>Statut</th></tr>
            </thead>
            <tbody>
              {lignes.map((h) => (
                <tr key={h.idHistorique}>
                  <td data-label="Date" className="muted">{formatDateHeure(h.dateOperation)}</td>
                  <td data-label="Opération"><OperationBadge operation={h.operation} /></td>
                  <td data-label="Étudiant"><strong>{h.etudiant}</strong><span className="sous">{h.email}</span></td>
                  <td data-label="Atelier">{h.titreAtelier}<span className="sous">{h.nomGroupe}</span></td>
                  <td data-label="Statut">
                    <span className="transition">
                      {h.ancienStatut && <StatutBadge statut={h.ancienStatut} />}
                      {h.ancienStatut && (
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-label="devient">
                          <path d="M5 3l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                      <StatutBadge statut={h.nouveauStatut} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>
    </>
  );
}
