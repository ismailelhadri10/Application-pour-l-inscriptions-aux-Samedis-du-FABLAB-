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
      <PageHeader title="Ateliers" subtitle="Un atelier se déroule en plusieurs groupes, que vous créez ensuite dans Groupes." />
      <form className={`panel form-inline ${edition ? 'edition' : ''}`} onSubmit={onSubmit}>
        <label className="grow">{edition ? 'Nouveau titre' : 'Titre du nouvel atelier'}
          <input required maxLength={150} value={titre} onChange={(e) => setTitre(e.target.value)}
                 placeholder="Installer un système d'exploitation" />
        </label>
        {edition && <button type="button" className="btn btn-ghost" onClick={reset}>Annuler</button>}
        <button className="btn btn-primary" disabled={creer.isPending || modifier.isPending}>
          {edition ? 'Enregistrer le titre' : 'Ajouter l\u2019atelier'}
        </button>
      </form>

      <Etat isLoading={isLoading} error={error} vide={data?.length === 0} videMessage="Aucun atelier. Ajoutez le premier avec le formulaire ci-dessus.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Titre</th><th>Créé le</th><th className="num">Groupes</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data?.map((a) => (
                <tr key={a.idAtelier}>
                  <td data-label="Titre"><strong>{a.titre}</strong></td>
                  <td data-label="Créé le" className="muted">{formatDate(a.dateCreation)}</td>
                  <td data-label="Groupes" className="num">{a.nbGroupes}</td>
                  <td className="cell-action">
                    <button className="btn btn-quiet btn-sm" onClick={() => { setEdition(a); setTitre(a.titre); }}>Modifier</button>
                    <button className="btn btn-danger-quiet btn-sm" onClick={() => setASupprimer(a)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aSupprimer !== null} title="Supprimer cet atelier ?" confirmLabel="Supprimer" danger
                     busy={supprimer.isPending} onCancel={() => setASupprimer(null)}
                     onConfirm={() => aSupprimer && supprimer.mutate(aSupprimer.idAtelier)}>
        <p><strong>{aSupprimer?.titre}</strong> sera supprimé. La suppression est refusée tant que l'atelier a des groupes.</p>
      </ConfirmDialog>
    </>
  );
}
