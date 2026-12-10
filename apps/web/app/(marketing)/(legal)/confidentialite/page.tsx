import type { Metadata } from 'next';
import Link from 'next/link';
import { EDITEUR, HEBERGEUR_DONNEES, SOUS_TRAITANTS, nomEditeur } from '@/lib/legal';
import { MIN_AGE } from '@/lib/age';
import { JOURS_ATTRIBUTION } from '@/lib/affiliation/cookies';
import { EnCours, Item, Liste, P, PageLegale, Section, lienClasse } from '../legal-bits';

/**
 * POLITIQUE DE CONFIDENTIALITÉ.
 *
 * Ce que le RGPD demande d'écrire ici — articles 13 et 14 : qui traite,
 * quelles données, pour quoi faire, sur quelle base légale, avec qui elles
 * sont partagées, où elles vont, combien de temps on les garde, et quels
 * droits la personne a.
 *
 * DEUX RÈGLES DE RÉDACTION, et elles ne sont pas décoratives :
 *
 * 1. On ne décrit QUE des traitements qui existent. Chaque donnée citée est
 *    une colonne de la base ou un cookie réellement déposé. Annoncer une
 *    mesure d'audience qu'on n'a pas, ou taire un appel à un prestataire
 *    qu'on fait, sont deux façons de mentir — la seconde est juste plus
 *    fréquente.
 * 2. La liste des sous-traitants est lue dans lib/legal.ts, jamais recopiée.
 *    Le jour où un prestataire entre dans le produit, il entre à cet
 *    endroit-là, et les pages qui l'affichent suivent.
 */
export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Quelles données Storybloc collecte, pourquoi, avec quels prestataires, combien de temps elles sont conservées et comment exercer ses droits.',
};

const MAJ = '2026-12-09';

/** La liste des sous-traitants (article 28 du RGPD), lue dans lib/legal.ts. */
function Sous_traitants() {
  return (
    <>
      <P>
        Ces prestataires traitent des données pour le compte de {EDITEUR.marque}, sur ses
        instructions et dans le cadre d’un contrat de sous-traitance.
      </P>
      {/* Pas de <table> : à 390 px, six colonnes deviennent illisibles. Une
          liste de blocs dit la même chose et tient. */}
      <ul className="mt-4 space-y-3">
        {SOUS_TRAITANTS.map((s) => (
          <li key={s.nom} className="rounded-xl border border-line bg-raised p-3.5">
            <p className="text-sm font-semibold text-fg">{s.nom}</p>
            <p className="mt-1 text-sm text-muted">{s.role}</p>
            <p className="mt-1.5 text-[13px] text-subtle">
              {s.pays}
              {s.lieu ? ` · Données traitées : ${s.lieu}` : ''} ·{' '}
              <a href={s.site} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 hover:no-underline">
                {s.site.replace('https://', '')}
              </a>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  const editeur = nomEditeur();
  const manquants = [editeur, EDITEUR.email, HEBERGEUR_DONNEES.region].filter((v) => !v).length;

  return (
    <PageLegale titre="Politique de confidentialité" miseAJour={MAJ} manquants={manquants}>
      <P>
        Cette page explique quelles données {EDITEUR.marque} collecte, pourquoi, à qui elles sont
        transmises et combien de temps elles sont conservées. Elle est écrite pour être lue : les
        formulations vagues y sont évitées, et chaque donnée citée correspond à une information
        réellement enregistrée.
      </P>

      <Section titre="Responsable du traitement">
        <P>
          Le responsable du traitement est {editeur ?? <EnCours quoi="identité de l’éditeur" />},
          éditeur du service {EDITEUR.marque}. Pour toute question relative à vos données :{' '}
          {EDITEUR.email ? (
            <a href={`mailto:${EDITEUR.email}`} className={lienClasse}>
              {EDITEUR.email}
            </a>
          ) : (
            <EnCours quoi="adresse de contact" />
          )}
          . Les coordonnées complètes figurent dans les{' '}
          <Link href="/mentions-legales" className={lienClasse}>
            mentions légales
          </Link>
          .
        </P>
        <P>
          Compte tenu de la nature et du volume des traitements, aucun délégué à la protection des
          données n’a été désigné : la désignation n’est pas obligatoire ici (article 37 du RGPD).
        </P>
      </Section>

      <Section titre="Données collectées">
        <P>Seules les données nécessaires au fonctionnement du service sont collectées.</P>
        <Liste>
          <Item>
            <strong className="text-fg">Compte</strong> — adresse email, nom affiché, langue, et la
            date de naissance, enregistrée pour vérifier l’âge minimum et le droit de souscrire. La
            connexion se fait par code à usage unique reçu par email, par compte Google, ou par mot
            de passe ; dans ce dernier cas, le mot de passe n’est jamais stocké en clair, mais sous
            forme d’empreinte chiffrée par le prestataire d’authentification.
          </Item>
          <Item>
            <strong className="text-fg">Contenus créés</strong> — les idées, scripts, noms de
            personnages et paramètres saisis, puis ce qui en est produit : scénario, storyboard,
            voix off, sous-titres, vidéo.
          </Item>
          <Item>
            <strong className="text-fg">Abonnement</strong> — offre en cours, solde de crédits,
            historique des débits, identifiant client chez le prestataire de paiement et factures.{' '}
            <strong className="text-fg">Aucun numéro de carte bancaire</strong> n’atteint nos
            serveurs : il est saisi directement chez Stripe.
          </Item>
          <Item>
            <strong className="text-fg">Journal de modération</strong> — la décision prise sur une
            idée ou un script (acceptée, refusée), sa raison et un extrait du texte concerné. Il sert
            à comprendre les refus et à corriger les erreurs de la modération.
          </Item>
          <Item>
            <strong className="text-fg">Usage technique</strong> — appels aux prestataires d’IA et de
            rendu, durées et coûts correspondants, échecs de génération. Ces mesures servent à
            facturer correctement, à estimer les temps d’attente et à détecter les pannes.
          </Item>
          <Item>
            <strong className="text-fg">Affiliation</strong>, pour qui participe au programme — code
            personnel, clics attribués, filleuls, commissions et versements.
          </Item>
        </Liste>
        <P>
          Aucune donnée sensible au sens de l’article 9 du RGPD n’est demandée, et aucun profil
          publicitaire n’est constitué.
        </P>
      </Section>

      <Section titre="Pourquoi, et sur quelle base légale">
        <Liste>
          <Item>
            <strong className="text-fg">Fournir le service</strong> — créer le compte, générer et
            conserver les vidéos, gérer les crédits. Base : l’exécution du contrat (article 6.1.b).
          </Item>
          <Item>
            <strong className="text-fg">Encaisser les abonnements et facturer</strong>. Base :
            l’exécution du contrat, et l’obligation légale de conservation des pièces comptables
            (article 6.1.b et 6.1.c).
          </Item>
          <Item>
            <strong className="text-fg">Vérifier l’âge minimum</strong>. Base : l’obligation légale
            pesant sur le responsable de traitement quant au consentement des mineurs (article 6.1.c
            et article 8 du RGPD).
          </Item>
          <Item>
            <strong className="text-fg">Modérer les contenus</strong> avant génération, pour
            empêcher la production de contenus illicites. Base : l’intérêt légitime à ne pas
            produire de tels contenus, et le respect des obligations légales (article 6.1.f et
            6.1.c).
          </Item>
          <Item>
            <strong className="text-fg">Sécuriser le service</strong> et prévenir la fraude, y
            compris la fraude à l’affiliation. Base : l’intérêt légitime (article 6.1.f).
          </Item>
          <Item>
            <strong className="text-fg">Rattacher un filleul à un affilié</strong>, lorsque le
            programme est utilisé. Base : l’exécution du contrat d’affiliation (article 6.1.b).
          </Item>
          <Item>
            <strong className="text-fg">Écrire aux utilisateurs</strong> à propos de leur compte,
            d’un rendu terminé ou d’une évolution du service. Base : l’exécution du contrat. Aucun
            email de prospection n’est envoyé sans consentement préalable.
          </Item>
        </Liste>
      </Section>

      <Section titre="Ce que les prestataires d’IA reçoivent">
        <P>
          Produire une vidéo suppose d’envoyer du texte à des prestataires. C’est le point le plus
          important de cette page, et il mérite d’être dit sans détour :
        </P>
        <Liste>
          <Item>l’idée ou le script saisi est envoyé à OpenAI, qui en écrit l’intrigue et le script ;</Item>
          <Item>
            ce script est ensuite envoyé à Anthropic, qui le relit (modération) et le découpe en
            plans — c’est la mise en scène ;
          </Item>
          <Item>le texte de la narration est envoyé à ElevenLabs, qui le lit avec la voix choisie.</Item>
        </Liste>
        <P>
          Ces prestataires agissent comme sous-traitants. Leurs politiques respectives, relevées le
          10 décembre 2026, ne disent pas toutes la même chose quant à l’entraînement de leurs
          modèles, et il serait malhonnête de résumer les trois d’une phrase :
        </P>
        <Liste>
          <Item>
            <strong className="text-fg">OpenAI</strong> n’entraîne pas ses modèles sur les données
            envoyées à son interface de programmation depuis le 1<sup>er</sup> mars 2023, sauf
            adhésion explicite — que {EDITEUR.marque} n’a pas donnée. Les entrées et les sorties
            peuvent être conservées jusqu’à trente jours pour détecter les abus, puis sont
            supprimées.
          </Item>
          <Item>
            <strong className="text-fg">Anthropic</strong> s’interdit contractuellement d’entraîner
            ses modèles sur les contenus transmis par son interface de programmation commerciale.
          </Item>
          <Item>
            <strong className="text-fg">ElevenLabs</strong> se réserve, dans sa politique générale,
            le droit d’utiliser les contenus transmis pour améliorer ses services et ses modèles.
            Cet usage est désactivé sur le compte utilisé par {EDITEUR.marque}.
          </Item>
        </Liste>
        <P>
          Il reste prudent de ne pas saisir d’information confidentielle dans une idée de vidéo : ce
          texte sort de nos serveurs pour être traité.
        </P>
      </Section>

      <Section titre="Sous-traitants">
        <Sous_traitants />
      </Section>

      <Section titre="Transferts hors Union européenne">
        <P>
          La base de données et les fichiers sont hébergés dans l’Union européenne, dans la région{' '}
          {HEBERGEUR_DONNEES.region ?? <EnCours quoi="région du projet Supabase" />} .
        </P>
        <P>
          Plusieurs prestataires sont en revanche établis aux États-Unis, et certains traitements y
          ont lieu — l’exécution des pages, le paiement, la génération des textes, des voix et des
          images. Ces transferts sont encadrés par les clauses contractuelles types de la Commission
          européenne, et, pour les prestataires qui y sont certifiés, par le cadre de protection des
          données UE–États-Unis. Les contrats correspondants peuvent être communiqués sur demande.
        </P>
      </Section>

      <Section titre="Combien de temps">
        <Liste>
          <Item>
            <strong className="text-fg">Compte et contenus</strong> — tant que le compte est actif,
            puis supprimés dans les 30 jours suivant sa suppression.
          </Item>
          <Item>
            <strong className="text-fg">Vidéos rendues</strong> — 90 jours à compter de leur
            création. Le fichier vidéo, la narration, les aperçus et les sous-titres sont ensuite
            supprimés ; l’histoire et son script sont conservés avec le compte. Un email
            d’avertissement est envoyé sept jours avant l’échéance.
          </Item>
          <Item>
            <strong className="text-fg">Factures et pièces comptables</strong> — 10 ans, comme
            l’impose l’article L. 123-22 du code de commerce.
          </Item>
          <Item>
            <strong className="text-fg">Journal de modération</strong> — 12 mois, puis suppression.
          </Item>
          <Item>
            <strong className="text-fg">Mesures d’usage technique</strong> (coûts, durées, échecs) —
            24 mois, sous une forme rattachée au compte, puis agrégées.
          </Item>
          <Item>
            <strong className="text-fg">Cookies d’affiliation</strong> —{' '}
            {JOURS_ATTRIBUTION} jours à compter du clic.
          </Item>
        </Liste>
      </Section>

      <Section titre="Mineurs">
        <P>
          Le service n’est pas destiné aux enfants de moins de {MIN_AGE} ans. L’âge est demandé à la
          première connexion : en dessous de {MIN_AGE} ans, la session est fermée et{' '}
          <strong className="text-fg">aucune donnée n’est conservée</strong>. Si un compte était
          malgré tout créé par un enfant plus jeune, son titulaire légal peut en demander la
          suppression immédiate à l’adresse de contact.
        </P>
      </Section>

      <Section titre="Cookies">
        <P>
          {EDITEUR.marque} ne dépose <strong className="text-fg">aucun cookie publicitaire</strong>,
          et n’utilise aujourd’hui aucun outil de mesure d’audience tiers. Les seuls cookies déposés
          sont des cookies de première partie, strictement nécessaires :
        </P>
        <Liste>
          <Item>
            <strong className="text-fg">Session</strong> — le jeton qui maintient la connexion au
            compte.
          </Item>
          <Item>
            <strong className="text-fg">Affiliation</strong> — trois cookies : le code de l’affilié,
            un identifiant de visiteur tiré au hasard et la date du clic. Ils permettent de payer la
            personne qui a recommandé le service, durent {JOURS_ATTRIBUTION} jours, et ne contiennent
            ni adresse IP ni empreinte de navigateur.
          </Item>
        </Liste>
        <P>
          Ces cookies étant nécessaires au service demandé, ils sont dispensés de consentement
          (article 82 de la loi « Informatique et Libertés »). Si un outil de mesure d’audience était
          ajouté plus tard, un bandeau de consentement serait mis en place et cette page mise à jour.
        </P>
      </Section>

      <Section titre="Sécurité">
        <P>
          Les échanges sont chiffrés en transit. Les données sont cloisonnées par compte au niveau de
          la base elle-même : une requête ne peut atteindre que les lignes de l’utilisateur
          authentifié. Les fichiers audio, les rendus et les vignettes sont déposés dans des espaces
          privés, accessibles uniquement par des liens temporaires signés. L’accès administrateur est
          restreint et tracé.
        </P>
        <P>
          En cas de violation de données susceptible d’engendrer un risque élevé, les personnes
          concernées sont informées, conformément à l’article 34 du RGPD.
        </P>
      </Section>

      <Section titre="Vos droits">
        <P>
          Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation,
          d’opposition et de portabilité sur vos données (articles 15 à 22 du RGPD). Vous pouvez les
          exercer :
        </P>
        <Liste>
          <Item>
            depuis votre espace, pour l’essentiel : consulter et modifier votre nom affiché,
            supprimer un projet et les fichiers qui en dépendent ;
          </Item>
          <Item>
            par email, y compris pour la suppression complète du compte, à{' '}
            {EDITEUR.email ? (
              <a href={`mailto:${EDITEUR.email}`} className={lienClasse}>
                {EDITEUR.email}
              </a>
            ) : (
              <EnCours quoi="adresse de contact" />
            )}
            , pour tout le reste. Une réponse est apportée dans un délai d’un mois.
          </Item>
        </Liste>
        <P>
          Vous pouvez également introduire une réclamation auprès de la CNIL, 3 place de Fontenoy,
          TSA 80715, 75334 Paris Cedex 07 —{' '}
          <a href="https://www.cnil.fr" target="_blank" rel="noreferrer noopener" className={lienClasse}>
            cnil.fr
          </a>
          .
        </P>
      </Section>

      <Section titre="Modification de cette page">
        <P>
          Cette politique peut évoluer avec le service. Toute modification substantielle — nouvelle
          finalité, nouveau prestataire recevant des contenus — est annoncée par email avant son
          entrée en vigueur. La date de dernière mise à jour figure en haut de cette page.
        </P>
      </Section>
    </PageLegale>
  );
}
