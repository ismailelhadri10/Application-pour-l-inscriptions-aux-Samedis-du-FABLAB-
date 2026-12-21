import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Etat, GroupeBadge, PageHeader, Places } from '../../components/ui';
import { useStats } from './queries';

// Séries du graphique : mêmes couleurs que le plan des places (occupée / attente / désistée).
const SERIES = [
  { key: 'nbConfirmees', label: 'Confirmées', color: 'var(--series-1)' },
  { key: 'nbAttente', label: 'En attente', color: 'var(--series-2)' },
  { key: 'nbAnnulees', label: 'Désistements', color: 'var(--series-3)' },
] as const;

/** Tableau de bord : remplissage global, ateliers les plus demandés, état de chaque groupe. */
export default function DashboardPage() {
  const { data, isLoading, error } = useStats();
  // Sur un écran étroit, le tableau se lit mieux que le graphique : il devient la vue par défaut.
  const [etroit] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [vueTableau, setVueTableau] = useState(etroit);
  const g = data?.globales;
  const ateliers = data?.ateliersDemandes ?? [];
  const pct = g?.tauxRemplissageGlobal ?? 0;
  const libres = g ? Math.max(g.capaciteTotale - g.nbConfirmees, 0) : 0;

  return (
    <>
      <PageHeader title="Tableau de bord" />
      <Etat isLoading={isLoading} error={error}>
        {g && (
          <>
            <section className="remplissage" aria-label="Remplissage global">
              <div className="remplissage-chiffre">
                <span className="grand-nombre">{g.nbConfirmees}</span>
                <span className="sur">places occupées sur <strong>{g.capaciteTotale}</strong></span>
              </div>
              <div className="pct">{pct} %<small>{libres} place{libres > 1 ? 's' : ''} encore libre{libres > 1 ? 's' : ''}</small></div>
              <div className="remplissage-barre">
                <div className="jauge-globale" role="img" aria-label={`Remplissage global ${pct} %`}>
                  <span style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
              </div>
            </section>

            <dl className="faits">
              <div><dt>Étudiants</dt><dd>{g.nbEtudiants}</dd></div>
              <div><dt>Ateliers</dt><dd>{g.nbAteliers}</dd></div>
              <div><dt>Groupes</dt><dd>{g.nbGroupes}</dd></div>
              <div><dt>En liste d'attente</dt><dd className="attente">{g.nbAttente}</dd></div>
              <div><dt>Désistements</dt><dd>{g.nbAnnulees}</dd></div>
            </dl>
          </>
        )}

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Ateliers les plus demandés</h2>
              <p>Toutes les demandes reçues, classées par atelier.</p>
            </div>
            <div className="toggle" role="group" aria-label="Affichage">
              <button aria-pressed={!vueTableau} onClick={() => setVueTableau(false)}>Graphique</button>
              <button aria-pressed={vueTableau} onClick={() => setVueTableau(true)}>Tableau</button>
            </div>
          </div>
          {ateliers.length === 0 ? (
            <div className="etat">Aucune demande pour le moment.</div>
          ) : vueTableau ? (
            <div className="table-scroll">
            <table>
              <thead>
                <tr><th className="num">Rang</th><th>Atelier</th><th className="num">Demandes</th>
                  <th className="num">Confirmées</th><th className="num">En attente</th><th className="num">Désistements</th></tr>
              </thead>
              <tbody>
                {ateliers.map((a) => (
                  <tr key={a.idAtelier}>
                    <td className="num">{a.rang}</td><td>{a.titre}</td><td className="num"><strong>{a.nbDemandes}</strong></td>
                    <td className="num">{a.nbConfirmees}</td><td className="num">{a.nbAttente}</td><td className="num">{a.nbAnnulees}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          ) : (
            <div className="chart" style={{ height: Math.max(180, ateliers.length * 52 + 70) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ateliers} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                          barCategoryGap="30%">
                  <CartesianGrid horizontal={false} stroke="var(--line)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--ink-2)', fontSize: 12 }}
                         axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="titre" width={etroit ? 120 : 240} tickLine={false} axisLine={false}
                         tick={{ fill: 'var(--ink)', fontSize: 13 }} />
                  <Tooltip cursor={{ fill: 'var(--sheet-2)' }}
                           contentStyle={{ background: 'var(--sheet)', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--ink)', fontFamily: 'var(--font)' }}
                           labelStyle={{ fontWeight: 600, color: 'var(--ink)' }}
                           itemStyle={{ color: 'var(--ink)' }} />
                  <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 13, color: 'var(--ink-2)' }} />
                  {SERIES.map((s, i) => (
                    <Bar key={s.key} dataKey={s.key} name={s.label} stackId="demandes" fill={s.color}
                         stroke="var(--sheet)" strokeWidth={2}
                         radius={i === SERIES.length - 1 ? [0, 3, 3, 0] : 0} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="table-wrap">
          <div className="panel-head">
            <div>
              <h2>Remplissage des groupes</h2>
              <p>Un carré par place. En jaune, les étudiants en liste d'attente.</p>
            </div>
          </div>
          <table>
            <thead>
              <tr><th>Atelier et groupe</th><th>État</th><th>Places</th>
                <th className="num">Libres</th><th className="num">En attente</th></tr>
            </thead>
            <tbody>
              {data?.groupes.map((gr) => (
                <tr key={gr.idGroupe}>
                  <td data-label="Groupe"><strong>{gr.titreAtelier}</strong><span className="sous">{gr.nomGroupe}</span></td>
                  <td data-label="État"><GroupeBadge statut={gr.statut} /></td>
                  <td data-label="Places" className="cell-places">
                    <Places confirmes={gr.nbConfirmes} capacite={gr.capacite} attente={gr.nbAttente} compact />
                    <span className="sous">{gr.nbConfirmes} sur {gr.capacite}, soit {gr.tauxRemplissage} %</span>
                  </td>
                  <td data-label="Libres" className="num">{gr.placesDisponibles}</td>
                  <td data-label="En attente" className="num">{gr.nbAttente}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </Etat>
    </>
  );
}
