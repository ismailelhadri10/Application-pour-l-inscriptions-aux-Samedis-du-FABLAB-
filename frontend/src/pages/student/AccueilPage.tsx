import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { dateParts, Etat, estPasse, StatutBadge, Talon } from '../../components/ui';
import { useMesInscriptions } from './queries';

export default function AccueilPage() {
  const { session } = useAuth();
  const { data, isLoading, error } = useMesInscriptions();

  // Inscriptions actives à venir, de la plus proche à la plus lointaine.
  const aVenir = (data ?? [])
    .filter((i) => i.statut !== 'ANNULEE' && !estPasse(i.dateAtelier))
    .sort((a, b) => a.dateAtelier.localeCompare(b.dateAtelier));
  const [prochain, ...suivants] = aVenir;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Bonjour {session?.prenom ?? ''}</h1>
        </div>
      </header>

      <Etat isLoading={isLoading} error={error}>
        {prochain ? (
          <section className="prochain" aria-labelledby="prochain-titre">
            <Talon date={prochain.dateAtelier} grand />
            <div className="prochain-corps">
              <p className="surtitre">
                Votre prochain samedi, le {dateParts(prochain.dateAtelier).complet}
              </p>
              <h2 id="prochain-titre">{prochain.titreAtelier}</h2>
              <div className="prochain-meta">
                <span><strong>{prochain.nomGroupe}</strong></span>
                <StatutBadge statut={prochain.statut} />
                {prochain.positionAttente && (
                  <span>Vous êtes <strong className="position">n° {prochain.positionAttente}</strong> dans la file</span>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="prochain">
            <div className="prochain-vide">
              <h2>Aucun atelier prévu pour vous</h2>
              <p>Les groupes des prochains samedis sont ouverts. Réservez une place pour apparaître ici.</p>
              <Link to="/student/ateliers" className="btn btn-primary">Choisir un atelier</Link>
            </div>
          </section>
        )}

        {suivants.length > 0 && (
          <section className="section">
            <div className="panel-head">
              <h2>Ensuite</h2>
              <Link to="/student/inscriptions" className="btn btn-quiet btn-sm">Toutes mes inscriptions</Link>
            </div>
            <div className="panel">
              <ul className="lignes">
                {suivants.map((i) => (
                  <li key={i.idInscription}>
                    <div>
                      <div className="ligne-titre">{i.titreAtelier}</div>
                      <div className="ligne-sous">
                        <span>{i.nomGroupe}</span>
                        <span>{dateParts(i.dateAtelier).complet}</span>
                      </div>
                    </div>
                    <div className="ligne-fin">
                      {i.positionAttente && <span className="small muted">n° {i.positionAttente}</span>}
                      <StatutBadge statut={i.statut} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </Etat>

      <section className="section" aria-labelledby="regles-titre">
        <h2 id="regles-titre">Comment les places sont attribuées</h2>
        <p className="section-note">Chaque groupe a un nombre de places fixe, attribuées dans l'ordre des demandes.</p>
        <div className="regles">
          <div className="regle">
            <span className="place prise" />
            <p><strong>Place libre, place confirmée</strong>
              S'il reste une place dans le groupe, votre inscription est confirmée immédiatement.</p>
          </div>
          <div className="regle">
            <span className="place attente" />
            <p><strong>Groupe complet, liste d'attente</strong>
              Vous prenez la suite de la file, et votre position s'affiche dans vos inscriptions.</p>
          </div>
          <div className="regle">
            <span className="place" />
            <p><strong>Un désistement libère une place</strong>
              Elle revient automatiquement au premier de la file, sans démarche de sa part.</p>
          </div>
        </div>
      </section>
    </>
  );
}
