package ma.fablab.samedis;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.RepeatedTest;

/**
 * Concurrence réelle : deux sessions Oracle (deux connexions du pool, deux threads)
 * lancées au même instant grâce à un "portillon" (CountDownLatch).
 * RG04 / RG12 : SELECT ... FOR UPDATE sur la ligne du groupe sérialise les deux demandes.
 */
class ConcurrencyTest extends AbstractOracleIT {

    @RepeatedTest(5)
    void deuxDemandesSimultanees_pourLaDernierePlace_uneSeuleConfirmee() throws Exception {
        long groupe = nouveauGroupe(1);
        long e1 = nouvelEtudiant();
        long e2 = nouvelEtudiant();

        List<String> statuts = enParallele(
                () -> procedures.inscrireEtudiant(e1, groupe),
                () -> procedures.inscrireEtudiant(e2, groupe));

        assertThat(statuts).containsExactlyInAnyOrder("CONFIRMEE", "EN_ATTENTE");
        assertThat(nbConfirmes(groupe)).isEqualTo(1);   // jamais de dépassement
    }

    @RepeatedTest(5)
    void deuxDesistementsSimultanes_sansInterblocage_etDeuxPromotions() throws Exception {
        long groupe = nouveauGroupe(2);
        long a = nouvelEtudiant();
        long b = nouvelEtudiant();
        long c = nouvelEtudiant();
        long d = nouvelEtudiant();
        for (long e : new long[] {a, b, c, d}) {
            procedures.inscrireEtudiant(e, groupe);   // a, b CONFIRMEE ; c, d ATTENTE
        }
        long ia = idInscription(a, groupe);
        long ib = idInscription(b, groupe);

        // Verrou du groupe pris en premier par les deux sessions : pas de deadlock (ORA-00060).
        enParallele(
                () -> { procedures.annulerInscription(ia); return "ok"; },
                () -> { procedures.annulerInscription(ib); return "ok"; });

        assertThat(statut(ia)).isEqualTo("ANNULEE");
        assertThat(statut(ib)).isEqualTo("ANNULEE");
        assertThat(statut(idInscription(c, groupe))).isEqualTo("CONFIRMEE");
        assertThat(statut(idInscription(d, groupe))).isEqualTo("CONFIRMEE");
        assertThat(nbConfirmes(groupe)).isEqualTo(2);
    }

    /** Lance deux tâches au même instant et attend leurs résultats (exception propagée si échec). */
    private static List<String> enParallele(Callable<String> t1, Callable<String> t2) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch depart = new CountDownLatch(1);
        try {
            Future<String> f1 = pool.submit(() -> { depart.await(); return t1.call(); });
            Future<String> f2 = pool.submit(() -> { depart.await(); return t2.call(); });
            depart.countDown();   // top départ
            return List.of(f1.get(30, TimeUnit.SECONDS), f2.get(30, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }
    }
}
