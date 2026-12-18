import { useState, type FormEvent } from 'react';
import type { Atelier } from '../../api/types';
import { ConfirmDialog, Etat, formatDate, PageHeader } from '../../components/ui';
import { del, post, put, useAdminAction, useAteliers } from './queries';

/** Ajouter, modifier, supprimer un atelier (suppression refusée par la base s'il a des groupes). */
export default function AteliersPage() {
  const { data, isLoading, error } = useAteliers();
  const [titre, setTitre] = useState('');
  const [edition, setEdition] = useState<Atelier | null>(null);
  const [aSupprimer, setASupprimer] = useState<Atelier | null>(null);

  const reset = () => { setTitre(''); setEdition(null); };
  const creer = useAdminAction((t: string) => post('/api/admin/ateliers', { titre: t }), reset);
  const modifier = useAdminAction(({ id, t }: { id: number; t: string }) => put(`/api/admin/ateliers/${id}`, { titre: t }), reset);
  const supprimer = useAdminAction((id: number) => del(`/api/admin/ateliers/${id}`), () => setASupprimer(null));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (edition) modifier.mutate({ id: edition.idAtelier, t: titre });
    else creer.mutate(titre);
  };

  return (
    <>
      <PageHeader title="Ateliers" subtitle="Un atelier est proposé en plusieurs groupes (créés dans « Groupes »)." />
      <form className="card form-inline" onSubmit={onSubmit}>
        <label className="grow">{edition ? 'Nouveau titre' : 'Titre du nouvel atelier'}
          <input required maxLength={150} value={titre} onChange={(e) => setTitre(e.target.value)}
                 placeholder="Atelier 3 — Installer un système d'exploitation" />
        </label>
        {edition && <button type="button" className="btn btn-ghost" onClick={reset}>Annuler</button>}
        <button className="btn btn-primary" disabled={creer.isPending || modifier.isPending}>
          {edition ? 'Enregistrer' : 'Ajouter'}
        </button>
      </form>

      <Etat isLoading={isLoading} error={error} vide={data?.length === 0}>
        <div className="card table-card">
          <table>
            <thead><tr><th>Titre</th><th>Créé le</th><th>Groupes</th><th></th></tr></thead>
            <tbody>
              {data?.map((a) => (
                <tr key={a.idAtelier}>
                  <td data-label="Titre">{a.titre}</td>
                  <td data-label="Créé le">{formatDate(a.dateCreation)}</td>
                  <td data-label="Groupes">{a.nbGroupes}</td>
                  <td className="cell-action">
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEdition(a); setTitre(a.titre); }}>Modifier</button>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => setASupprimer(a)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aSupprimer !== null} title="Supprimer l'atelier" confirmLabel="Supprimer" danger
                     busy={supprimer.isPending} onCancel={() => setASupprimer(null)}
                     onConfirm={() => aSupprimer && supprimer.mutate(aSupprimer.idAtelier)}>
        <p>Supprimer <strong>{aSupprimer?.titre}</strong> ? Refusé si l'atelier possède des groupes.</p>
      </ConfirmDialog>
    </>
  );
}
