import { useState } from 'react';
import { Etat, formatDate, formatDateHeure, PageHeader, Places, StatutBadge } from '../../components/ui';
import { useGroupes, useInscriptions } from './queries';

const FILTRES = [
  { value: '', label: 'Toutes' },
  { value: 'CONFIRMEE', label: 'Confirmées' },
  { value: 'ATTENTE', label: "Liste d'attente" },
  { value: 'ANNULEE', label: 'Désistements' },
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
      <PageHeader title="Inscriptions" subtitle="Qui a une place, qui attend et dans quel ordre, qui s'est désisté." />
      <div className="filters">
        <div className="segment" role="tablist" aria-label="Statut">
          {FILTRES.map((f) => (
            <button key={f.value} role="tab" aria-selected={statut === f.value} onClick={() => setStatut(f.value)}>
              {f.label}
            </button>
          ))}
        </div>
        <label className="filtre-groupe">
          Groupe
          <select value={idGroupe} onChange={(e) => setIdGroupe(e.target.value)}>
            <option value="">Tous les groupes</option>
            {groupes.data?.map((g) => (
              <option key={g.idGroupe} value={g.idGroupe}>{g.titreAtelier}, {g.nomGroupe}</option>
            ))}
          </select>
        </label>
      </div>
      {groupeChoisi && (
        <div className="panel">
          <div className="resume-groupe" style={{ marginBottom: 12 }}>
            <span><strong>{groupeChoisi.nbConfirmes}</strong> confirmés sur {groupeChoisi.capacite}</span>
            <span><strong>{groupeChoisi.placesDisponibles}</strong> libres</span>
            <span><strong>{groupeChoisi.nbAttente}</strong> en attente</span>
            <span>Remplissage <strong>{groupeChoisi.tauxRemplissage} %</strong></span>
          </div>
          <Places confirmes={groupeChoisi.nbConfirmes} capacite={groupeChoisi.capacite} attente={groupeChoisi.nbAttente} />
        </div>
      )}
      <Etat isLoading={isLoading} error={error} vide={data?.length === 0} videMessage="Aucune inscription ne correspond à ces filtres.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Étudiant</th><th>Atelier et groupe</th><th>Date de l'atelier</th><th>Demandé le</th>
                <th>Statut</th><th className="num">Position</th></tr>
            </thead>
            <tbody>
              {data?.map((i) => (
                <tr key={i.idInscription}>
                  <td data-label="Étudiant"><strong>{i.prenom} {i.nom}</strong><span className="sous">{i.email}</span></td>
                  <td data-label="Atelier">{i.titreAtelier}<span className="sous">{i.nomGroupe}</span></td>
                  <td data-label="Date">{formatDate(i.dateAtelier)}</td>
                  <td data-label="Demandé le" className="muted">{formatDateHeure(i.dateDemande)}</td>
                  <td data-label="Statut"><StatutBadge statut={i.statut} /></td>
                  <td data-label="Position" className="num">{i.positionAttente ? <span className="position">n° {i.positionAttente}</span> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>
    </>
  );
}
