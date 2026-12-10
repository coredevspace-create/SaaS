import type { Metadata } from 'next';
import Link from 'next/link';
import { EDITEUR, MEDIATEUR, nomEditeur } from '@/lib/legal';
import { PAY_AGE } from '@/lib/age';
import {
  ANNUAL_MONTHS_PAID,
  CARRY_OVER_MONTHS,
  CREDITS_PER_BLOCK,
  PLANS,
  QUALITY_MULTIPLIER,
  REGENERATIONS_OFFERTES,
  SECONDS_PER_BLOCK,
  annualPrice,
  creditsFor,
  formatCredits,
  formatEuros,
} from '@/lib/pricing';
import { getAffiliateSettings } from '@/lib/data/affiliation';
import { EnCours, Item, Liste, P, PageLegale, Section, lienClasse } from '../legal-bits';

/**
 * CONDITIONS GÉNÉRALES DE VENTE.
 *
 * Le contrat sur l'ARGENT : ce qui est vendu, à quel prix, ce qu'un crédit
 * paie, quand il est débité, comment on arrête. L'usage du service est dans
 * les conditions générales d'utilisation.
 *
 * TOUS LES CHIFFRES SONT LUS, AUCUN N'EST RECOPIÉ. Les prix et les règles de
 * crédit viennent de lib/pricing.ts, les paramètres de l'affiliation sont lus
 * en base (ils sont modifiables depuis l'administration). Un prix écrit en
 * dur dans un texte contractuel, c'est un prix qui finit par mentir : la
 * grille change sur la page Tarifs et personne ne pense aux conditions de
 * vente.
 *
 * Ce que ces conditions doivent dire, et pourquoi :
 * · articles L. 111-1 et L. 221-5 du code de la consommation — les
 *   caractéristiques essentielles, le prix, la durée, les modalités ;
 * · article L. 221-18 — les quatorze jours de rétractation ;
 * · article L. 221-28 1° et article L. 221-25 — la façon dont un service
 *   numérique exécuté immédiatement fait perdre ce droit, et la demande
 *   expresse qu'il faut avoir recueillie AVANT ;
 * · article L. 215-1 — la reconduction tacite et l'information annuelle ;
 * · article L. 215-1-1, issu de la loi du 16 août 2022 — la résiliation en
 *   ligne, aussi simple que la souscription ;
 * · articles L. 612-1 et R. 616-1 — le médiateur de la consommation.
 */
export const metadata: Metadata = {
  title: 'Conditions générales de vente',
  description:
    'Offres, prix, fonctionnement des crédits, paiement, droit de rétractation, remboursement et résiliation des abonnements Storybloc.',
};

const MAJ = '2026-12-09';

export default async function Page() {
  const editeur = nomEditeur();
  const aff = await getAffiliateSettings();
  const manquants = [editeur, EDITEUR.tva, MEDIATEUR.nom].filter((v) => !v).length;
  const taux = Math.round(aff.default_rate * 100);

  return (
    <PageLegale titre="Conditions générales de vente" miseAJour={MAJ} manquants={manquants}>
      <P>
        Les présentes conditions s’appliquent à toute souscription d’un abonnement au service{' '}
        {EDITEUR.marque}, édité par {editeur ?? <EnCours quoi="identité de l’éditeur" />}. Elles
        complètent les{' '}
        <Link href="/cgu" className={lienClasse}>
          conditions générales d’utilisation
        </Link>
        , qui régissent l’usage du service.
      </P>

      <Section titre="Les offres">
        <P>
          Trois abonnements sont proposés, sans engagement de durée. Les prix sont indiqués en euros,
          toutes taxes comprises, et s’entendent par mois.
        </P>
        <Liste>
          {PLANS.map((p) => (
            <Item key={p.id}>
              <strong className="text-fg">{p.name}</strong> — {formatEuros(p.monthly)} par mois, ou{' '}
              {formatEuros(annualPrice(p))} par an ({ANNUAL_MONTHS_PAID} mois payés, 12 mois
              servis). {formatCredits(p.credits)} crédits rechargés chaque mois, soit environ{' '}
              {p.videos60} vidéos de 60 secondes.
            </Item>
          ))}
        </Liste>
        <P>
          Les offres et leurs contenus peuvent évoluer. Un changement de prix ne s’applique jamais à
          une période déjà payée : il est annoncé par email au moins 30 jours avant l’échéance
          suivante, et l’abonné peut résilier avant cette date s’il le refuse.
        </P>
      </Section>

      <Section titre="Ce qu’un crédit paie">
        <P>
          L’unité de facturation est le crédit.{' '}
          <strong className="text-fg">
            {formatCredits(CREDITS_PER_BLOCK)} crédits = {SECONDS_PER_BLOCK} secondes de vidéo
            rendue
          </strong>{' '}
          : une vidéo de 60 secondes coûte {formatCredits(creditsFor(60))} crédits, une vidéo de 120
          secondes en coûte {formatCredits(creditsFor(120))}. Toute tranche de {SECONDS_PER_BLOCK}{' '}
          secondes entamée est due. Le mode qualité maximale, réservé à l’offre Pro, consomme{' '}
          {String(QUALITY_MULTIPLIER).replace('.', ',')} fois plus de crédits pour la même durée.
        </P>
        <Liste>
          <Item>
            <strong className="text-fg">Les crédits ne sont débités qu’au rendu final.</strong>{' '}
            Écrire
            une idée, obtenir un script, corriger le storyboard et écouter les voix ne consomment
            rien.
          </Item>
          <Item>
            {REGENERATIONS_OFFERTES} régénérations de scène sont offertes par projet. Au-delà, il
            faut créer un nouveau projet.
          </Item>
          <Item>
            Les crédits sont réservés au lancement du rendu, puis définitivement débités lorsque la
            vidéo est disponible.
          </Item>
          <Item>
            Les crédits mensuels non utilisés sont reportés{' '}
            {CARRY_OVER_MONTHS === 1 ? 'un mois' : `${CARRY_OVER_MONTHS} mois`}. Passé ce délai, ils
            sont perdus. Les crédits ne sont ni cessibles, ni échangeables contre de l’argent.
          </Item>
          <Item>
            Un contenu refusé par la modération ne consomme aucun crédit, puisque la vérification a
            lieu avant toute génération.
          </Item>
        </Liste>
      </Section>

      <Section titre="Si le rendu échoue">
        <P>
          <strong className="text-fg">Les crédits réservés sont rendus automatiquement</strong>{' '}
          lorsqu’un rendu échoue pour une raison technique : panne, indisponibilité d’un prestataire,
          erreur du moteur. Le remboursement est opéré par le système lui-même, sans démarche de
          l’abonné, et le projet reste modifiable pour relancer le rendu.
        </P>
        <P>
          En revanche, une vidéo correctement produite mais qui ne plaît pas n’ouvre pas droit à
          restitution : le service a été rendu. Les régénérations offertes et la possibilité de
          relire le storyboard avant le rendu existent pour éviter d’en arriver là.
        </P>
      </Section>

      <Section titre="Paiement">
        <P>
          Le paiement s’effectue en ligne par carte bancaire, via le prestataire Stripe. Aucun numéro
          de carte ne transite par {EDITEUR.marque} ni n’y est conservé. L’abonnement est prélevé
          d’avance, à la souscription puis à chaque échéance.
        </P>
        <Liste>
          <Item>La souscription est réservée aux personnes âgées d’au moins {PAY_AGE} ans.</Item>
          <Item>
            L’abonnement est reconduit tacitement à chaque échéance, pour la même durée, tant qu’il
            n’est pas résilié (article L. 215-1 du code de la consommation). Pour un abonnement
            annuel, l’abonné est informé par email, au plus tôt trois mois et au plus tard un mois
            avant la fin de la période, de la possibilité de ne pas reconduire.
          </Item>
          <Item>
            Une facture est émise à chaque paiement et reste accessible depuis l’espace Abonnement.
          </Item>
          <Item>
            En cas d’échec de prélèvement, l’accès aux crédits est suspendu jusqu’à régularisation.
            L’abonné en est informé par email avant toute suspension.
          </Item>
          <Item>
            <strong className="text-fg">TVA :</strong> {EDITEUR.tva ?? <EnCours quoi="régime de TVA applicable" />}
          </Item>
        </Liste>
      </Section>

      <Section titre="Droit de rétractation">
        <P>
          Le consommateur dispose en principe d’un délai de quatorze jours pour se rétracter
          (article L. 221-18 du code de la consommation).
        </P>
        <P>
          Ce service étant fourni immédiatement, l’abonné est invité, au moment de la souscription, à
          demander expressément que l’exécution commence avant la fin de ce délai et à reconnaître
          qu’il perdra alors son droit de rétractation une fois le service pleinement exécuté
          (articles L. 221-25 et L. 221-28 1°). Concrètement :
        </P>
        <Liste>
          <Item>
            tant qu’<strong className="text-fg">aucun crédit n’a été consommé</strong>, la
            rétractation reste possible pendant quatorze jours et l’abonnement est remboursé
            intégralement ;
          </Item>
          <Item>
            dès qu’un rendu a été lancé, le service est exécuté pour la part correspondante : la
            rétractation ne porte plus que sur la part non consommée, calculée au prorata des crédits
            restants.
          </Item>
        </Liste>
        <P>
          La demande de rétractation se fait par email à l’adresse figurant dans les{' '}
          <Link href="/mentions-legales" className={lienClasse}>
            mentions légales
          </Link>
          , sans forme particulière. Le remboursement intervient dans les quatorze jours suivant la
          demande, par le moyen de paiement utilisé lors de la souscription.
        </P>
      </Section>

      <Section titre="Résiliation">
        <P>
          L’abonnement est résiliable <strong className="text-fg">à tout moment, en ligne</strong>,
          depuis l’espace Abonnement — par le même chemin que la souscription, comme l’exige
          l’article L. 215-1-1 du code de la consommation. Aucun email ni courrier n’est nécessaire.
        </P>
        <Liste>
          <Item>
            La résiliation prend effet à la fin de la période déjà payée. Les crédits restants
            peuvent être utilisés jusque-là.
          </Item>
          <Item>Aucun prorata n’est remboursé sur la période en cours, celle-ci ayant été servie.</Item>
          <Item>
            Après la fin de l’abonnement, le compte reste accessible pour télécharger les vidéos
            encore conservées ; aucun nouveau rendu n’est possible sans crédits.
          </Item>
        </Liste>
      </Section>

      <Section titre="Programme d’affiliation">
        <P>
          Tout utilisateur peut recommander le service au moyen d’un lien personnel. Les paramètres
          ci-dessous sont ceux en vigueur ; ils peuvent être modifiés pour l’avenir, sans effet sur
          les commissions déjà validées.
        </P>
        <Liste>
          <Item>
            <strong className="text-fg">{taux} %</strong> des sommes encaissées, hors taxes, sur les
            abonnements des personnes amenées.
          </Item>
          <Item>
            Pendant {aff.commission_months} mois à compter du premier paiement du filleul.
          </Item>
          <Item>
            Attribution par cookie fonctionnel valable {aff.attribution_window_days} jours après le
            clic.
          </Item>
          <Item>
            Une commission est validée {aff.hold_days} jours après l’encaissement, le temps du délai
            de remboursement, et annulée si l’abonnement est remboursé ou contesté.
          </Item>
          <Item>
            Les commissions validées sont versées à partir de{' '}
            {formatEuros(aff.min_payout_cents / 100)}, sur demande, par virement.
          </Item>
          <Item>
            L’auto-parrainage, les faux comptes et le trafic trompeur annulent les commissions
            concernées.
          </Item>
        </Liste>
        <P>
          Les commissions constituent un revenu pour leur bénéficiaire, qui lui revient de déclarer
          selon sa propre situation fiscale.
        </P>
      </Section>

      <Section titre="Réclamations et médiation">
        <P>
          Toute réclamation peut être adressée à l’éditeur par email, aux coordonnées figurant dans
          les{' '}
          <Link href="/mentions-legales" className={lienClasse}>
            mentions légales
          </Link>
          . Une réponse est apportée dans un délai raisonnable.
        </P>
        <P>
          Conformément aux articles L. 612-1 et suivants du code de la consommation, le consommateur
          qui n’obtient pas satisfaction peut recourir gratuitement à un médiateur de la
          consommation :{' '}
          {MEDIATEUR.nom ? (
            <>
              <strong className="text-fg">{MEDIATEUR.nom}</strong>
              {MEDIATEUR.adresse ? `, ${MEDIATEUR.adresse}` : ''}
              {MEDIATEUR.site ? (
                <>
                  {' '}
                  —{' '}
                  <a href={MEDIATEUR.site} target="_blank" rel="noreferrer noopener" className={lienClasse}>
                    {MEDIATEUR.site.replace('https://', '')}
                  </a>
                </>
              ) : null}
              .
            </>
          ) : (
            <EnCours quoi="adhésion à un dispositif de médiation" />
          )}
        </P>
        <P>
          La plateforme européenne de règlement en ligne des litiges reste par ailleurs accessible à{' '}
          <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noreferrer noopener" className={lienClasse}>
            ec.europa.eu/consumers/odr
          </a>
          .
        </P>
      </Section>

      <Section titre="Droit applicable">
        <P>
          Les présentes conditions sont soumises au droit français. Le consommateur conserve le
          bénéfice des dispositions impératives de la loi de son pays de résidence au sein de l’Union
          européenne, ainsi que le droit de saisir la juridiction de son lieu de résidence.
        </P>
      </Section>
    </PageLegale>
  );
}
