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
  const [confirmation, setConfirmation] = useState('');

  const reset = () => { setForm(VIDE); setConfirmation(''); setEdition(null); };
  const creer = useAdminAction((f: typeof VIDE) => post('/api/admin/etudiants', f), reset);
  const modifier = useAdminAction(({ id, f }: { id: number; f: typeof VIDE }) =>
    put(`/api/admin/etudiants/${id}`, { nom: f.nom, prenom: f.prenom, email: f.email, filiere: f.filiere }), reset);
  const supprimer = useAdminAction((id: number) => del(`/api/admin/etudiants/${id}`), () => setASupprimer(null));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (edition) modifier.mutate({ id: edition.idEtudiant, f: form });
    else if (form.motDePasse !== confirmation) return;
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
      <PageHeader title="Étudiants" subtitle="Chaque étudiant ajouté ici reçoit un compte pour se connecter." />

      <form className={`panel form-grid ${edition ? 'edition' : ''}`} onSubmit={onSubmit}>
        <h2 className="span-all">{edition ? `Modifier ${edition.prenom} ${edition.nom}` : 'Ajouter un étudiant'}</h2>
        <label>Nom<input required maxLength={50} {...champ('nom')} /></label>
        <label>Prénom<input required maxLength={50} {...champ('prenom')} /></label>
        <label>Email<input required type="email" autoComplete="off" {...champ('email')} /></label>
        <label><span>Filière <span className="hint">facultatif</span></span><input maxLength={80} {...champ('filiere')} /></label>
        {!edition && (
          <>
            <label>
              <span>Mot de passe initial <span className="hint">8 car. min.</span></span>
              <input required minLength={8} type="password" autoComplete="new-password" {...champ('motDePasse')} />
            </label>
            <label>
              Confirmer le mot de passe
              <input required type="password" autoComplete="new-password" value={confirmation}
                     onChange={(e) => {
                       setConfirmation(e.target.value);
                       e.target.setCustomValidity(e.target.value === form.motDePasse ? '' : 'Les deux mots de passe ne correspondent pas.');
                     }}
                     ref={(el) => el?.setCustomValidity(confirmation === form.motDePasse ? '' : 'Les deux mots de passe ne correspondent pas.')} />
            </label>
          </>
        )}
        <div className="form-actions span-all">
          {edition && <button type="button" className="btn btn-ghost" onClick={reset}>Annuler</button>}
          <button className="btn btn-primary" disabled={creer.isPending || modifier.isPending}>
            {edition ? 'Enregistrer les modifications' : 'Ajouter l\u2019étudiant'}
          </button>
        </div>
      </form>

      <Etat isLoading={isLoading} error={error} vide={data?.length === 0} videMessage="Aucun étudiant pour l'instant.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Étudiant</th><th>Email</th><th>Filière</th><th className="num">Inscriptions</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data?.map((et) => (
                <tr key={et.idEtudiant}>
                  <td data-label="Étudiant"><strong>{et.nom} {et.prenom}</strong></td>
                  <td data-label="Email" className="muted">{et.email}</td>
                  <td data-label="Filière">{et.filiere ?? <span className="muted">—</span>}</td>
                  <td data-label="Inscriptions" className="num">{et.nbInscriptions}</td>
                  <td className="cell-action">
                    <button className="btn btn-quiet btn-sm" onClick={() => editer(et)}>Modifier</button>
                    <button className="btn btn-danger-quiet btn-sm" onClick={() => setASupprimer(et)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog open={aSupprimer !== null} title="Supprimer cet étudiant ?" confirmLabel="Supprimer" danger
                     busy={supprimer.isPending} onCancel={() => setASupprimer(null)}
                     onConfirm={() => aSupprimer && supprimer.mutate(aSupprimer.idEtudiant)}>
        <p><strong>{aSupprimer?.prenom} {aSupprimer?.nom}</strong> et son compte seront supprimés.
          La suppression est refusée s'il a des inscriptions, pour garder l'historique complet.</p>
      </ConfirmDialog>
    </>
  );
}
