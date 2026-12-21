import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, messageErreur } from '../../api/client';
import type { Inscription, Message } from '../../api/types';
import { ConfirmDialog, Etat, formatDate, formatDateHeure, PageHeader, StatutBadge } from '../../components/ui';
import { useMesInscriptions } from './queries';

/** Fonctionnalités 4 et 5 : statut, position d'attente, désistement avec confirmation. */
export default function MesInscriptionsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useMesInscriptions();
  const [aAnnuler, setAAnnuler] = useState<Inscription | null>(null);

  const annuler = useMutation({
    mutationFn: async (id: number) =>
      (await api.post<Message>(`/api/student/inscriptions/${id}/annulation`)).data,
    onSuccess: (r) => {
      toast.success(r.message);
      setAAnnuler(null);
      queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (err) => {
      toast.error(messageErreur(err));
      setAAnnuler(null);
    },
  });

  return (
    <>
      <PageHeader title="Mes inscriptions" subtitle="Vos demandes, de la plus récente à la plus ancienne. En liste d'attente, votre position avance à chaque désistement." />
      <Etat isLoading={isLoading} error={error} vide={data?.length === 0}
            videMessage={<span>Vous n'avez encore aucune inscription. <Link to="/student/ateliers">Voir les ateliers</Link></span>}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Atelier</th><th>Date de l'atelier</th><th>Demandé le</th>
                <th>Statut</th><th className="num">Position</th><th><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {data?.map((i) => (
                <tr key={i.idInscription} className={i.statut === 'ANNULEE' ? 'row-muted' : ''}>
                  <td data-label="Atelier"><strong>{i.titreAtelier}</strong><span className="sous">{i.nomGroupe}</span></td>
                  <td data-label="Date">{formatDate(i.dateAtelier)}</td>
                  <td data-label="Demandé le" className="muted">{formatDateHeure(i.dateDemande)}</td>
                  <td data-label="Statut"><StatutBadge statut={i.statut} /></td>
                  <td data-label="Position" className="num">{i.positionAttente ? <span className="position">n° {i.positionAttente}</span> : <span className="muted">—</span>}</td>
                  <td className="cell-action">
                    {i.statut !== 'ANNULEE' && (
                      <button className="btn btn-danger-quiet btn-sm" onClick={() => setAAnnuler(i)}>Se désister</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Etat>

      <ConfirmDialog
        open={aAnnuler !== null}
        title="Se désister de ce groupe ?"
        confirmLabel="Me désister"
        danger
        busy={annuler.isPending}
        onCancel={() => setAAnnuler(null)}
        onConfirm={() => aAnnuler && annuler.mutate(aAnnuler.idInscription)}
      >
        {aAnnuler && (
          <p>
            Vous allez libérer votre place pour <strong>{aAnnuler.titreAtelier}</strong> ({aAnnuler.nomGroupe},{' '}
            {formatDate(aAnnuler.dateAtelier)}).
            {aAnnuler.statut === 'CONFIRMEE' && ' Elle sera attribuée au premier étudiant de la liste d\u2019attente.'}
            {' '}Vous ne pourrez pas annuler ce désistement.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
