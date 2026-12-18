import { useState } from 'react';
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
      <PageHeader title="Mes inscriptions" subtitle="Groupe choisi, date de l'atelier, statut et position d'attente." />
      <Etat isLoading={isLoading} error={error} vide={data?.length === 0}>
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Atelier</th><th>Groupe</th><th>Date de l'atelier</th><th>Demandé le</th>
                <th>Statut</th><th>Position</th><th></th>
              </tr>
            </thead>
            <tbody>
              {data?.map((i) => (
                <tr key={i.idInscription} className={i.statut === 'ANNULEE' ? 'row-muted' : ''}>
                  <td data-label="Atelier">{i.titreAtelier}</td>
                  <td data-label="Groupe">{i.nomGroupe}</td>
                  <td data-label="Date">{formatDate(i.dateAtelier)}</td>
                  <td data-label="Demandé le" className="small">{formatDateHeure(i.dateDemande)}</td>
                  <td data-label="Statut"><StatutBadge statut={i.statut} /></td>
                  <td data-label="Position">{i.positionAttente ? `n° ${i.positionAttente}` : '—'}</td>
                  <td className="cell-action">
                    {i.statut !== 'ANNULEE' && (
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => setAAnnuler(i)}>Se désister</button>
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
        title="Confirmer le désistement"
        confirmLabel="Oui, me désister"
        danger
        busy={annuler.isPending}
        onCancel={() => setAAnnuler(null)}
        onConfirm={() => aAnnuler && annuler.mutate(aAnnuler.idInscription)}
      >
        {aAnnuler && (
          <p>
            Vous allez libérer votre place pour <strong>{aAnnuler.titreAtelier}</strong> ({aAnnuler.nomGroupe},{' '}
            {formatDate(aAnnuler.dateAtelier)}).
            {aAnnuler.statut === 'CONFIRMEE' && ' Le premier étudiant en attente la récupérera automatiquement.'}
            {' '}Cette action est définitive.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
