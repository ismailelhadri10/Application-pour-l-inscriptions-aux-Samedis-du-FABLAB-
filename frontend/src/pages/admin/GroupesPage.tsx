import { useState, type FormEvent } from 'react';
import type { GroupeGestion } from '../../api/types';
import { ConfirmDialog, Etat, formatDate, GroupeBadge, Jauge, PageHeader } from '../../components/ui';
import { post, put, useAdminAction, useAteliers, useGroupes } from './queries';

/** Créer les groupes, définir leur capacité, clôturer / rouvrir les inscriptions. */
export default function GroupesPage() {
  const groupes = useGroupes();
  const ateliers = useAteliers();
  const [form, setForm] = useState({ idAtelier: '', nomGroupe: '', dateAtelier: '', capacite: '10' });
  const [capacites, setCapacites] = useState<Record<number, string>>({});
  const [aCloturer, setACloturer] = useState<GroupeGestion | null>(null);

  const creer = useAdminAction((f: typeof form) => post('/api/admin/groupes', {
    idAtelier: Number(f.idAtelier), nomGroupe: f.nomGroupe, dateAtelier: f.dateAtelier, capacite: Number(f.capacite),
  }), () => setForm({ ...form, nomGroupe: '' }));
  const changerCapacite = useAdminAction(({ id, c }: { id: number; c: number }) =>
    put(`/api/admin/groupes/${id}/capacite`, { capacite: c }));
  const cloturer = useAdminAction((id: number) => post(`/api/admin/groupes/${id}/cloture`), () => setACloturer(null));
  const rouvrir = useAdminAction((id: number) => post(`/api/admin/groupes/${id}/reouverture`));

  const onCreer = (e: FormEvent) => { e.preventDefault(); creer.mutate(form); };

  return (
    <>
      <PageHeader title="Groupes" subtitle="Capacité, remplissage et clôture des inscriptions." />

      <form className="card form-grid" onSubmit={onCreer}>
        <h2 className="span-all">Nouveau groupe</h2>
        <label>Atelier
          <select required value={form.idAtelier} onChange={(e) => setForm({ ...form, idAtelier: e.target.value })}>
            <option value="">— choisir —</option>
            {ateliers.data?.map((a) => <option key={a.idAtelier} value={a.idAtelier}>{a.titre}</option>)}
          </select>
        </label>
        <label>Nom du groupe<input required maxLength={50} value={form.nomGroupe}
                                   onChange={(e) => setForm({ ...form, nomGroupe: e.target.value })} placeholder="Groupe 1" /></label>
        <label>Date (samedi)<input required type="date" value={form.dateAtelier}
                                   onChange={(e) => setForm({ ...form, dateAtelier: e.target.value })} /></label>
        <label>Capacité<input required type="number" min={1} value={form.capacite}
                              onChange={(e) => setForm({ ...form, capacite: e.target.value })} /></label>
        <div className="form-actions span-all">
          <button className="btn btn-primary" disabled={creer.isPending}>Créer le groupe</button>
        </div>
      </form>

      <Etat isLoading={groupes.isLoading} error={groupes.error} vide={groupes.data?.length === 0}>
        <div className="card table-card">
          <table>
            <thead>
              <tr><th>Atelier</th><th>Groupe</th><th>Date</th><th>Statut</th><th>Remplissage</th>
                <th>Attente</th><th>Annulées</th><th>Capacité</th><th></th></tr>
            </thead>
            <tbody>
              {groupes.data?.map((g) => {
                const saisie = capacites[g.idGroupe] ?? String(g.capacite);
                return (
                  <tr key={g.idGroupe}>
                    <td data-label="Atelier">{g.titreAtelier}</td>
                    <td data-label="Groupe">{g.nomGroupe}</td>
                    <td data-label="Date" className="small">{formatDate(g.dateAtelier)}</td>
                    <td data-label="Statut"><GroupeBadge statut={g.statut} /></td>
                    <td data-label="Remplissage" className="cell-jauge">
                      <Jauge valeur={g.nbConfirmes} max={g.capacite} />
                      <span className="small">{g.nbConfirmes}/{g.capacite} · {g.placesDisponibles} libre(s)</span>
                    </td>
                    <td data-label="Attente">{g.nbAttente}</td>
                    <td data-label="Annulées">{g.nbAnnulees}</td>
                    <td data-label="Capacité">
                      <div className="inline-edit">
                        <input type="number" min={1} value={saisie} aria-label="Capacité"
                               onChange={(e) => setCapacites({ ...capacites, [g.idGroupe]: e.target.value })} />
                        <button className="btn btn-ghost btn-sm" disabled={Number(saisie) === g.capacite || changerCapacite.isPending}
                                onClick={() => changerCapacite.mutate({ id: g.idGroupe, c: Number(saisie) },
                                  { onSettled: () => setCapacites((c) => { const n = { ...c }; delete n[g.idGroupe]; return n; }) })}>
                          OK
                        </button>
                      </div>
                    </td>
                    <td className="cell-action">
                      {g.statut === 'OUVERT'
                        ? <button className="btn btn-danger-ghost btn-sm" onClick={() => setACloturer(g)}>Clôturer</button>
                        : <button className="btn btn-ghost btn-sm" onClick={() => rouvrir.mutate(g.idGroupe)}>Rouvrir</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aCloturer !== null} title="Clôturer les inscriptions" confirmLabel="Clôturer" danger
                     busy={cloturer.isPending} onCancel={() => setACloturer(null)}
                     onConfirm={() => aCloturer && cloturer.mutate(aCloturer.idGroupe)}>
        <p>Plus aucune nouvelle demande ne sera acceptée pour <strong>{aCloturer?.titreAtelier} — {aCloturer?.nomGroupe}</strong>.
          Les désistements et promotions restent possibles.</p>
      </ConfirmDialog>
    </>
  );
}
