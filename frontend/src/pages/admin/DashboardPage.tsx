import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Etat, GroupeBadge, Jauge, PageHeader } from '../../components/ui';
import { useStats } from './queries';

// Séries du graphique : couleurs = variables CSS (palette catégorielle validée, clair/sombre).
const SERIES = [
  { key: 'nbConfirmees', label: 'Confirmées', color: 'var(--series-1)' },
  { key: 'nbAttente', label: 'En attente', color: 'var(--series-2)' },
  { key: 'nbAnnulees', label: 'Annulées', color: 'var(--series-3)' },
] as const;

/** Tableau de bord : indicateurs + "Ateliers les plus demandés" + remplissage des groupes. */
export default function DashboardPage() {
  const { data, isLoading, error } = useStats();
  const [vueTableau, setVueTableau] = useState(false);
  const g = data?.globales;
  const ateliers = data?.ateliersDemandes ?? [];

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Participation aux Samedis du FABLAB." />
      <Etat isLoading={isLoading} error={error}>
        {g && (
          <div className="kpis">
            <div className="kpi"><span>Étudiants</span><strong>{g.nbEtudiants}</strong></div>
            <div className="kpi"><span>Ateliers / groupes</span><strong>{g.nbAteliers} / {g.nbGroupes}</strong></div>
            <div className="kpi"><span>Inscriptions confirmées</span><strong>{g.nbConfirmees}</strong></div>
            <div className="kpi"><span>En liste d'attente</span><strong>{g.nbAttente}</strong></div>
            <div className="kpi"><span>Désistements</span><strong>{g.nbAnnulees}</strong></div>
            <div className="kpi"><span>Taux de remplissage global</span>
              <strong>{g.tauxRemplissageGlobal ?? 0} %</strong>
              <small className="muted">{g.nbConfirmees} / {g.capaciteTotale} places</small>
            </div>
          </div>
        )}

        <section className="card">
          <div className="card-title">
            <h2>Ateliers les plus demandés</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => setVueTableau(!vueTableau)}>
              {vueTableau ? 'Voir le graphique' : 'Voir le tableau'}
            </button>
          </div>
          {vueTableau ? (
            <table>
              <thead><tr><th>Rang</th><th>Atelier</th><th>Demandes</th><th>Confirmées</th><th>En attente</th><th>Annulées</th></tr></thead>
              <tbody>
                {ateliers.map((a) => (
                  <tr key={a.idAtelier}>
                    <td>{a.rang}</td><td>{a.titre}</td><td><strong>{a.nbDemandes}</strong></td>
                    <td>{a.nbConfirmees}</td><td>{a.nbAttente}</td><td>{a.nbAnnulees}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="chart" style={{ height: Math.max(180, ateliers.length * 56 + 70) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ateliers} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                          barCategoryGap="28%">
                  <CartesianGrid horizontal={false} stroke="var(--grid)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                         axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="titre" width={260} tickLine={false} axisLine={false}
                         tick={{ fill: 'var(--text-primary)', fontSize: 12 }} />
                  <Tooltip cursor={{ fill: 'var(--hover)' }}
                           contentStyle={{ background: 'var(--surface-raised)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
                           labelStyle={{ fontWeight: 600, color: 'var(--text-primary)' }}
                           itemStyle={{ color: 'var(--text-primary)' }} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 13, color: 'var(--text-primary)' }} />
                  {SERIES.map((s, i) => (
                    <Bar key={s.key} dataKey={s.key} name={s.label} stackId="demandes" fill={s.color}
                         stroke="var(--surface)" strokeWidth={2}
                         radius={i === SERIES.length - 1 ? [0, 4, 4, 0] : 0} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card table-card">
          <h2>Remplissage des groupes</h2>
          <table>
            <thead><tr><th>Atelier</th><th>Groupe</th><th>Statut</th><th>Remplissage</th><th>Places libres</th><th>Attente</th></tr></thead>
            <tbody>
              {data?.groupes.map((gr) => (
                <tr key={gr.idGroupe}>
                  <td data-label="Atelier">{gr.titreAtelier}</td>
                  <td data-label="Groupe">{gr.nomGroupe}</td>
                  <td data-label="Statut"><GroupeBadge statut={gr.statut} /></td>
                  <td data-label="Remplissage" className="cell-jauge">
                    <Jauge valeur={gr.nbConfirmes} max={gr.capacite} />
                    <span className="small">{gr.nbConfirmes}/{gr.capacite} · {gr.tauxRemplissage} %</span>
                  </td>
                  <td data-label="Places libres">{gr.placesDisponibles}</td>
                  <td data-label="Attente">{gr.nbAttente}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </Etat>
    </>
  );
}
