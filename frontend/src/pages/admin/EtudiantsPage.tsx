import { useState, type FormEvent } from 'react';
import type { Etudiant } from '../../api/types';
import { ConfirmDialog, Etat, PageHeader } from '../../components/ui';
import { del, post, put, useAdminAction, useEtudiants } from './queries';

const VIDE = { nom: '', prenom: '', email: '', filiere: '', motDePasse: '' };

/** Gestion des étudiants : création (avec compte), modification, suppression. */
export default function EtudiantsPage() {
  const { data, isLoading, error } = useEtudiants();
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState<Etudiant | null>(null);
  const [aSupprimer, setASupprimer] = useState<Etudiant | null>(null);

  const reset = () => { setForm(VIDE); setEdition(null); };
  const creer = useAdminAction((f: typeof VIDE) => post('/api/admin/etudiants', f), reset);
  const modifier = useAdminAction(({ id, f }: { id: number; f: typeof VIDE }) =>
    put(`/api/admin/etudiants/${id}`, { nom: f.nom, prenom: f.prenom, email: f.email, filiere: f.filiere }), reset);
  const supprimer = useAdminAction((id: number) => del(`/api/admin/etudiants/${id}`), () => setASupprimer(null));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (edition) modifier.mutate({ id: edition.idEtudiant, f: form });
    else creer.mutate(form);
  };

  const editer = (et: Etudiant) => {
    setEdition(et);
    setForm({ nom: et.nom, prenom: et.prenom, email: et.email, filiere: et.filiere ?? '', motDePasse: '' });
  };

  const champ = (k: keyof typeof VIDE) => ({
    value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }),
  });

  return (
    <>
      <PageHeader title="Étudiants" subtitle="Chaque étudiant créé reçoit un compte de connexion." />

      <form className="card form-grid" onSubmit={onSubmit}>
        <h2 className="span-all">{edition ? `Modifier ${edition.prenom} ${edition.nom}` : 'Nouvel étudiant'}</h2>
        <label>Nom<input required maxLength={50} {...champ('nom')} /></label>
        <label>Prénom<input required maxLength={50} {...champ('prenom')} /></label>
        <label>Email<input required type="email" {...champ('email')} /></label>
        <label>Filière<input maxLength={80} {...champ('filiere')} /></label>
        {!edition && <label>Mot de passe initial<input required minLength={8} type="password" {...champ('motDePasse')} /></label>}
        <div className="form-actions span-all">
          {edition && <button type="button" className="btn btn-ghost" onClick={reset}>Annuler</button>}
          <button className="btn btn-primary" disabled={creer.isPending || modifier.isPending}>
            {edition ? 'Enregistrer' : 'Créer l\u2019étudiant'}
          </button>
        </div>
      </form>

      <Etat isLoading={isLoading} error={error} vide={data?.length === 0}>
        <div className="card table-card">
          <table>
            <thead><tr><th>Nom</th><th>Prénom</th><th>Email</th><th>Filière</th><th>Inscriptions</th><th></th></tr></thead>
            <tbody>
              {data?.map((et) => (
                <tr key={et.idEtudiant}>
                  <td data-label="Nom">{et.nom}</td>
                  <td data-label="Prénom">{et.prenom}</td>
                  <td data-label="Email" className="small">{et.email}</td>
                  <td data-label="Filière">{et.filiere ?? '—'}</td>
                  <td data-label="Inscriptions">{et.nbInscriptions}</td>
                  <td className="cell-action">
                    <button className="btn btn-ghost btn-sm" onClick={() => editer(et)}>Modifier</button>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => setASupprimer(et)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aSupprimer !== null} title="Supprimer l'étudiant" confirmLabel="Supprimer" danger
                     busy={supprimer.isPending} onCancel={() => setASupprimer(null)}
                     onConfirm={() => aSupprimer && supprimer.mutate(aSupprimer.idEtudiant)}>
        <p>Supprimer <strong>{aSupprimer?.prenom} {aSupprimer?.nom}</strong> et son compte ?
          Impossible s'il possède des inscriptions (elles sont conservées dans l'historique).</p>
      </ConfirmDialog>
    </>
  );
}
