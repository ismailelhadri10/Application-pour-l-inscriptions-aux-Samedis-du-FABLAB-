import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, messageErreur } from '../../api/client';
import type { GroupeDisponible, InscriptionResultat } from '../../api/types';
import { Etat, formatDate, GroupeBadge, Jauge, PageHeader } from '../../components/ui';
import { qk, useAteliersGroupes, useMesInscriptions } from './queries';

/**
 * Fonctionnalités 1, 2 et 3 : ateliers, groupes, places disponibles, "S'inscrire".
 * Pas de sélection d'étudiant : c'est l'utilisateur connecté (id pris dans le JWT par l'API).
 */
export default function AteliersGroupesPage() {
  const queryClient = useQueryClient();
  const ateliers = useAteliersGroupes();
  const mesInscriptions = useMesInscriptions();

  // Groupes où j'ai déjà une inscription active (affichage seulement ; la base fait foi).
  const actives = (mesInscriptions.data ?? []).filter((i) => i.statut !== 'ANNULEE');
  const groupesActifs = new Map(actives.map((i) => [i.idGroupe, i.statut]));
  // Ateliers où j'ai déjà une place CONFIRMEE : un seul groupe par atelier.
  const ateliersConfirmes = new Set(actives.filter((i) => i.statut === 'CONFIRMEE').map((i) => i.idAtelier));
  const ateliersEnAttente = new Set(actives.filter((i) => i.statut === 'ATTENTE').map((i) => i.idAtelier));

  const inscrire = useMutation({
    mutationFn: async (idGroupe: number) =>
      (await api.post<InscriptionResultat>('/api/student/inscriptions', { idGroupe })).data,
    onSuccess: (r) => {
      if (r.statut === 'CONFIRMEE') toast.success(r.message);
      else toast(r.message, { icon: '⏳' });
      queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (err) => {
      toast.error(messageErreur(err));
      queryClient.invalidateQueries({ queryKey: qk.ateliers });
    },
  });

  return (
    <>
      <PageHeader title="Ateliers et groupes"
                  subtitle="Choisissez un groupe : s'il est complet, vous rejoignez la liste d'attente." />
      <Etat isLoading={ateliers.isLoading} error={ateliers.error} vide={ateliers.data?.length === 0}>
        <div className="ateliers">
          {ateliers.data?.map((a) => (
            <section key={a.idAtelier} className="card">
              <h2>{a.titre}</h2>
              {a.groupes.length === 0 && <p className="muted">Aucun groupe programmé pour le moment.</p>}
              {ateliersConfirmes.has(a.idAtelier) ? (
                <p className="muted small">Vous avez une place confirmée dans cet atelier : désistez-vous pour changer de groupe.</p>
              ) : ateliersEnAttente.has(a.idAtelier) && (
                <p className="muted small">Vous êtes en attente : si vous obtenez une place dans un autre groupe de cet atelier,
                  vos autres demandes en attente seront annulées automatiquement.</p>
              )}
              <div className="groupes">
                {a.groupes.map((g) => (
                  <CarteGroupe key={g.idGroupe} groupe={g} monStatut={groupesActifs.get(g.idGroupe)}
                               atelierPris={ateliersConfirmes.has(a.idAtelier)}
                               busy={inscrire.isPending && inscrire.variables === g.idGroupe}
                               onInscrire={() => inscrire.mutate(g.idGroupe)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </Etat>
    </>
  );
}

function CarteGroupe({ groupe: g, monStatut, atelierPris, busy, onInscrire }: {
  groupe: GroupeDisponible; monStatut?: string; atelierPris: boolean; busy: boolean; onInscrire: () => void;
}) {
  const complet = g.placesDisponibles <= 0;
  const ferme = g.statut === 'FERME';

  let action;
  if (monStatut === 'CONFIRMEE') action = <span className="tag tag-ok">✓ Inscrit(e)</span>;
  else if (monStatut === 'ATTENTE') action = <span className="tag tag-wait">En attente</span>;
  else if (ferme) action = <button className="btn btn-sm" disabled>Clôturé</button>;
  else if (atelierPris) action = <button className="btn btn-sm" disabled>Déjà inscrit(e) à l'atelier</button>;
  else action = (
    <button className={`btn btn-sm ${complet ? 'btn-secondary' : 'btn-primary'}`} onClick={onInscrire} disabled={busy}>
      {busy ? '…' : complet ? "Rejoindre l'attente" : "S'inscrire"}
    </button>
  );

  return (
    <div className={`groupe ${ferme ? 'groupe-ferme' : ''}`}>
      <div className="groupe-head">
        <strong>{g.nomGroupe}</strong>
        <GroupeBadge statut={g.statut} />
      </div>
      <div className="muted small">{formatDate(g.dateAtelier)}</div>
      <Jauge valeur={g.nbConfirmes} max={g.capacite} />
      <div className="groupe-stats small">
        <span><strong>{Math.max(g.placesDisponibles, 0)}</strong> place(s) libre(s) / {g.capacite}</span>
        {g.nbAttente > 0 && <span className="muted">{g.nbAttente} en attente</span>}
      </div>
      <div className="groupe-action">{action}</div>
    </div>
  );
}
