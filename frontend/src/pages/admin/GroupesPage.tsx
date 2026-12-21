import { useState, type FormEvent } from 'react';
import type { GroupeGestion } from '../../api/types';
import { ConfirmDialog, Etat, formatDate, GroupeBadge, PageHeader, Places } from '../../components/ui';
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
      <PageHeader title="Groupes" subtitle="Créez les groupes de chaque samedi, ajustez leur capacité et clôturez les inscriptions." />

      <form className="panel form-grid" onSubmit={onCreer}>
        <h2 className="span-all">Ajouter un groupe</h2>
        <label>Atelier
          <select required value={form.idAtelier} onChange={(e) => setForm({ ...form, idAtelier: e.target.value })}>
            <option value="">Choisir un atelier</option>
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

      <Etat isLoading={groupes.isLoading} error={groupes.error} vide={groupes.data?.length === 0} videMessage="Aucun groupe. Créez-en un avec le formulaire ci-dessus.">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Atelier et groupe</th><th>Date</th><th>État</th><th>Places</th>
                <th className="num">Attente</th><th className="num">Désistements</th><th>Capacité</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {groupes.data?.map((g) => {
                const saisie = capacites[g.idGroupe] ?? String(g.capacite);
                return (
                  <tr key={g.idGroupe}>
                    <td data-label="Groupe"><strong>{g.titreAtelier}</strong><span className="sous">{g.nomGroupe}</span></td>
                    <td data-label="Date">{formatDate(g.dateAtelier)}</td>
                    <td data-label="État"><GroupeBadge statut={g.statut} /></td>
                    <td data-label="Places" className="cell-places">
                      <Places confirmes={g.nbConfirmes} capacite={g.capacite} attente={g.nbAttente} compact />
                      <span className="sous">{g.nbConfirmes} sur {g.capacite}, {g.placesDisponibles} libre{g.placesDisponibles > 1 ? 's' : ''}</span>
                    </td>
                    <td data-label="Attente" className="num">{g.nbAttente}</td>
                    <td data-label="Désistements" className="num">{g.nbAnnulees}</td>
                    <td data-label="Capacité">
                      <div className="inline-edit">
                        <input type="number" min={1} value={saisie} aria-label="Capacité"
                               onChange={(e) => setCapacites({ ...capacites, [g.idGroupe]: e.target.value })} />
                        <button className="btn btn-quiet btn-sm" disabled={Number(saisie) === g.capacite || changerCapacite.isPending}
                                onClick={() => changerCapacite.mutate({ id: g.idGroupe, c: Number(saisie) },
                                  { onSettled: () => setCapacites((c) => { const n = { ...c }; delete n[g.idGroupe]; return n; }) })}>
                          Appliquer
                        </button>
                      </div>
                    </td>
                    <td className="cell-action">
                      {g.statut === 'OUVERT'
                        ? <button className="btn btn-danger-quiet btn-sm" onClick={() => setACloturer(g)}>Clôturer</button>
                        : <button className="btn btn-quiet btn-sm" onClick={() => rouvrir.mutate(g.idGroupe)}>Rouvrir</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aCloturer !== null} title="Clôturer les inscriptions ?" confirmLabel="Clôturer" danger
                     busy={cloturer.isPending} onCancel={() => setACloturer(null)}
                     onConfirm={() => aCloturer && cloturer.mutate(aCloturer.idGroupe)}>
        <p><strong>{aCloturer?.titreAtelier}, {aCloturer?.nomGroupe}</strong> n'acceptera plus de nouvelles demandes.
          Les désistements et le passage de la liste d'attente aux places libérées continuent de fonctionner.</p>
      </ConfirmDialog>
    </>
  );
}
