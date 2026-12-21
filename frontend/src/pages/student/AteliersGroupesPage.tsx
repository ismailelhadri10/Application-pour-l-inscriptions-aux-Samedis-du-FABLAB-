import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api, messageErreur } from '../../api/client';
import type { GroupeDisponible, InscriptionResultat } from '../../api/types';
import { Etat, PageHeader, Places, Talon } from '../../components/ui';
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
      else toast(r.message, { icon: <span className="place attente" /> });
      queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (err) => {
      toast.error(messageErreur(err));
      queryClient.invalidateQueries({ queryKey: qk.ateliers });
    },
  });

  return (
    <>
      <PageHeader title="Ateliers"
                  subtitle="Chaque atelier est proposé en plusieurs groupes. Réservez dans celui qui vous convient : s'il est complet, vous rejoignez sa liste d'attente." />
      <div className="legende" style={{ marginBottom: 28 }} aria-hidden="true">
        <span><i className="place prise" /> Place occupée</span>
        <span><i className="place" /> Place libre</span>
        <span><i className="place attente" /> En liste d'attente</span>
      </div>
      <Etat isLoading={ateliers.isLoading} error={ateliers.error} vide={ateliers.data?.length === 0}
            videMessage="Aucun atelier n'est programmé pour l'instant. Revenez après l'annonce du prochain samedi.">
        {ateliers.data?.map((a) => (
          <section key={a.idAtelier} className="section" aria-labelledby={`atelier-${a.idAtelier}`}>
            <h2 id={`atelier-${a.idAtelier}`}>{a.titre}</h2>
            {ateliersConfirmes.has(a.idAtelier) ? (
              <p className="section-note">Vous avez une place dans cet atelier. Pour changer de groupe, désistez-vous d'abord dans Mes inscriptions.</p>
            ) : ateliersEnAttente.has(a.idAtelier) ? (
              <p className="section-note">Vous êtes en attente. Si une place se libère pour vous dans un groupe, vos autres demandes pour cet atelier sont retirées.</p>
            ) : <p className="section-note">{a.groupes.length} groupe{a.groupes.length > 1 ? 's' : ''}</p>}
            {a.groupes.length === 0
              ? <div className="etat">Aucun groupe programmé pour cet atelier.</div>
              : (
                <div className="billets">
                  {a.groupes.map((g) => (
                    <Billet key={g.idGroupe} groupe={g} monStatut={groupesActifs.get(g.idGroupe)}
                            atelierPris={ateliersConfirmes.has(a.idAtelier)}
                            busy={inscrire.isPending && inscrire.variables === g.idGroupe}
                            onInscrire={() => inscrire.mutate(g.idGroupe)} />
                  ))}
                </div>
              )}
          </section>
        ))}
      </Etat>
    </>
  );
}

/** Un groupe = un billet : talon daté, plan des places, action. */
function Billet({ groupe: g, monStatut, atelierPris, busy, onInscrire }: {
  groupe: GroupeDisponible; monStatut?: string; atelierPris: boolean; busy: boolean; onInscrire: () => void;
}) {
  const libres = Math.max(g.placesDisponibles, 0);
  const complet = libres === 0;
  const ferme = g.statut === 'FERME';

  let action;
  if (monStatut === 'CONFIRMEE') action = <span className="inscrit">Votre place est réservée</span>;
  else if (monStatut === 'ATTENTE') action = <span className="en-attente">Vous êtes dans la file</span>;
  else if (ferme) action = <span className="muted small">Inscriptions clôturées</span>;
  else if (atelierPris) action = <span className="muted small">Déjà inscrit dans un autre groupe</span>;
  else action = (
    <button className={`btn btn-sm ${complet ? 'btn-attente' : 'btn-primary'}`} onClick={onInscrire} disabled={busy}>
      {busy ? 'Réservation…' : complet ? "Rejoindre la file d'attente" : 'Réserver une place'}
    </button>
  );

  const classe = ['billet', ferme && 'ferme', monStatut === 'CONFIRMEE' && 'mien', monStatut === 'ATTENTE' && 'mien-attente']
    .filter(Boolean).join(' ');

  return (
    <article className={classe}>
      <Talon date={g.dateAtelier} />
      <div className="billet-corps">
        <div className="billet-tete">
          <h3>{g.nomGroupe}</h3>
          <span className="billet-compte">
            {complet
              ? <strong>Complet</strong>
              : <><strong>{libres}</strong> libre{libres > 1 ? 's' : ''} sur {g.capacite}</>}
          </span>
        </div>
        <Places confirmes={g.nbConfirmes} capacite={g.capacite} attente={g.nbAttente} />
        <div className="billet-pied">
          <span className="small muted">{g.nbAttente > 0 ? `${g.nbAttente} en attente` : ''}</span>
          {action}
        </div>
      </div>
    </article>
  );
}
