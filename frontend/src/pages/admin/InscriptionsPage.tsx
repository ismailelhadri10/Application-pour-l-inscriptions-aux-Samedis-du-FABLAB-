import { useState } from 'react';
import { Etat, formatDate, formatDateHeure, PageHeader, StatutBadge } from '../../components/ui';
import { useGroupes, useInscriptions } from './queries';

const FILTRES = [
  { value: '', label: 'Toutes' },
  { value: 'CONFIRMEE', label: 'Inscrits (confirmées)' },
  { value: 'ATTENTE', label: "Liste d'attente" },
  { value: 'ANNULEE', label: 'Désistés' },
];

/** Lecture seule : qui est inscrit, qui attend (dans l'ordre), qui s'est désisté. */
export default function InscriptionsPage() {
  const [statut, setStatut] = useState('');
  const [idGroupe, setIdGroupe] = useState('');
  const groupes = useGroupes();
  const inscriptions = useInscriptions(statut);
  const { isLoading, error } = inscriptions;
  // Filtre par groupe (inscriptions confirmées / liste d'attente d'UN groupe).
  const data = idGroupe
    ? inscriptions.data?.filter((i) => String(i.idGroupe) === idGroupe)
    : inscriptions.data;
  const groupeChoisi = groupes.data?.find((g) => String(g.idGroupe) === idGroupe);

  return (
    <>
      <PageHeader title="Inscriptions" subtitle="Consultation des inscriptions, de la liste d'attente ordonnée et des désistements." />
      <div className="filters" role="tablist">
        {FILTRES.map((f) => (
          <button key={f.value} role="tab" aria-selected={statut === f.value}
                  className={`chip ${statut === f.value ? 'active' : ''}`} onClick={() => setStatut(f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="filters">
        <label className="small">
          Groupe{' '}
          <select value={idGroupe} onChange={(e) => setIdGroupe(e.target.value)}>
            <option value="">Tous les groupes</option>
            {groupes.data?.map((g) => (
              <option key={g.idGroupe} value={g.idGroupe}>{g.titreAtelier} — {g.nomGroupe}</option>
            ))}
          </select>
        </label>
        {groupeChoisi && (
          <span className="muted small">
            {groupeChoisi.nbConfirmes}/{groupeChoisi.capacite} confirmés · {groupeChoisi.placesDisponibles} place(s)
            disponible(s) · {groupeChoisi.nbAttente} en attente · remplissage {groupeChoisi.tauxRemplissage} %
          </span>
        )}
      </div>
      <Etat isLoading={isLoading} error={error} vide={data?.length === 0}>
        <div className="card table-card">
          <table>
            <thead>
              <tr><th>Étudiant</th><th>Atelier</th><th>Groupe</th><th>Date atelier</th><th>Demandé le</th>
                <th>Statut</th><th>Position</th></tr>
            </thead>
            <tbody>
              {data?.map((i) => (
                <tr key={i.idInscription}>
                  <td data-label="Étudiant"><strong>{i.prenom} {i.nom}</strong><div className="muted small">{i.email}</div></td>
                  <td data-label="Atelier">{i.titreAtelier}</td>
                  <td data-label="Groupe">{i.nomGroupe}</td>
                  <td data-label="Date atelier" className="small">{formatDate(i.dateAtelier)}</td>
                  <td data-label="Demandé le" className="small">{formatDateHeure(i.dateDemande)}</td>
                  <td data-label="Statut"><StatutBadge statut={i.statut} /></td>
                  <td data-label="Position">{i.positionAttente ? `n° ${i.positionAttente}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>
    </>
  );
}
