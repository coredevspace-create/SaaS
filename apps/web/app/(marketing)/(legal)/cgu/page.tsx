import type { Metadata } from 'next';
import Link from 'next/link';
import { EDITEUR, nomEditeur } from '@/lib/legal';
import { MIN_AGE, PAY_AGE } from '@/lib/age';
import { JOURS_ATTRIBUTION } from '@/lib/affiliation/cookies';
import { EnCours, Item, Liste, P, PageLegale, Section, lienClasse } from '../legal-bits';

/**
 * CONDITIONS GÉNÉRALES D'UTILISATION.
 *
 * Le contrat d'USAGE du service : qui peut créer un compte, ce qu'on a le
 * droit d'y faire, à qui appartient ce qui en sort. Ce qui concerne l'ARGENT
 * — offres, crédits, paiement, rétractation, résiliation — est dans les
 * conditions générales de vente, et ne doit pas être écrit deux fois.
 *
 * Chaque règle écrite ici correspond à un comportement réel du produit, et
 * la plupart renvoient à l'endroit du code qui l'applique :
 *
 * · l'âge minimum — lib/age.ts (MIN_AGE, PAY_AGE) et app/(auth)/bienvenue ;
 * · la modération préalable — apps/worker/src/moderation.ts, appelée AVANT
 *   le moindre appel payant ;
 * · les 5 régénérations offertes et le débit au rendu — les fonctions SQL
 *   reserve_credits / refund_credits ;
 * · la fenêtre d'attribution de l'affiliation — lib/affiliation/cookies.ts.
 *
 * Les valeurs chiffrées sont IMPORTÉES, jamais recopiées : une règle écrite
 * dans un texte juridique et une constante du code qui divergent, c'est une
 * promesse que le produit ne tient plus sans que personne ne s'en aperçoive.
 */
export const metadata: Metadata = {
  title: "Conditions générales d'utilisation",
  description:
    "Qui peut utiliser Storybloc, ce qui est autorisé, à qui appartiennent les vidéos générées, et dans quelles conditions un compte peut être suspendu.",
};

const MAJ = '2026-12-09';

export default function Page() {
  const editeur = nomEditeur();

  return (
    <PageLegale titre="Conditions générales d’utilisation" miseAJour={MAJ} manquants={editeur ? 0 : 1}>
      <P>
        Les présentes conditions régissent l’utilisation du service {EDITEUR.marque}, accessible en
        ligne et édité par {editeur ?? <EnCours quoi="identité de l’éditeur" />}. Elles sont
        acceptées au moment de la création du compte. Les conditions financières (offres, crédits,
        paiement, rétractation, résiliation) figurent dans les{' '}
        <Link href="/cgv" className={lienClasse}>
          conditions générales de vente
        </Link>
        , et le traitement des données personnelles dans la{' '}
        <Link href="/confidentialite" className={lienClasse}>
          politique de confidentialité
        </Link>
        .
      </P>

      <Section titre="Objet">
        <P>
          {EDITEUR.marque} est un service en ligne qui transforme une idée écrite en une vidéo
          verticale animée en 3D, avec une voix off, des sous-titres et une description. L’utilisateur
          écrit une idée ou colle un script ; le service en déduit un scénario, une mise en scène,
          une narration et un montage, puis produit un fichier vidéo que l’utilisateur télécharge.
        </P>
        <P>
          Le service est fourni « en l’état », depuis un navigateur. Aucune installation, aucune
          compétence en animation ne sont nécessaires.
        </P>
      </Section>

      <Section titre="Compte et âge minimum">
        <P>
          L’utilisation du service suppose un compte personnel, créé avec une adresse email valide
          ou via un compte Google. La connexion se fait par un code à usage unique envoyé par email,
          par ce compte Google, ou par mot de passe.
        </P>
        <Liste>
          <Item>
            <strong className="text-fg">{MIN_AGE} ans minimum.</strong> Conformément à l’article
            45 de la loi « Informatique et Libertés », un mineur de moins de {MIN_AGE} ans ne peut
            consentir seul au traitement de ses données. En dessous de cet âge, aucun compte n’est
            créé et aucune information n’est conservée.
          </Item>
          <Item>
            <strong className="text-fg">{PAY_AGE} ans pour payer.</strong> Entre {MIN_AGE} et{' '}
            {PAY_AGE} ans, le service reste utilisable mais la souscription d’un abonnement est
            réservée aux personnes majeures.
          </Item>
          <Item>
            Le compte est personnel. L’utilisateur est responsable de l’accès à sa boîte email,
            qui vaut clé de son compte, et de tout ce qui est fait depuis son compte.
          </Item>
          <Item>Un seul compte par personne. Les comptes multiples créés pour contourner une limite, un essai ou un programme d’affiliation peuvent être fermés.</Item>
        </Liste>
      </Section>

      <Section titre="Ce que l’utilisateur écrit">
        <P>
          L’utilisateur reste responsable des idées, scripts, noms et descriptions qu’il saisit. En
          les saisissant, il déclare disposer des droits nécessaires et ne pas porter atteinte aux
          droits de tiers.
        </P>
        <P>
          Ces textes sont transmis aux prestataires techniques qui produisent la vidéo (génération du
          script, synthèse de la voix, génération des images). La liste de ces prestataires et ce
          qu’ils reçoivent sont détaillés dans la{' '}
          <Link href="/confidentialite" className={lienClasse}>
            politique de confidentialité
          </Link>
          .
        </P>
      </Section>

      <Section titre="Contenus interdits et modération">
        <P>
          Chaque idée et chaque script sont examinés automatiquement <strong className="text-fg">avant</strong>{' '}
          toute génération. Lorsqu’un contenu est refusé, l’utilisateur en est informé et la raison
          du refus lui est donnée. Aucun crédit n’est consommé par un refus.
        </P>
        <P>Sont notamment interdits :</P>
        <Liste>
          <Item>
            tout contenu romantique ou sexuel impliquant des personnages mineurs,{' '}
            <strong className="text-fg">sans exception</strong> ;
          </Item>
          <Item>les personnes réelles, identifiables ou nommées, ainsi que les marques, logos et personnages protégés par le droit d’auteur ;</Item>
          <Item>la violence graphique, la haine, le harcèlement, les menaces, et la discrimination fondée sur une caractéristique protégée ;</Item>
          <Item>les contenus illicites, trompeurs ou destinés à nuire, y compris les fausses informations présentées comme réelles ;</Item>
          <Item>les tentatives de contourner la modération, par reformulation ou par découpage de l’idée en fragments.</Item>
        </Liste>
        <P>
          Cette vérification est automatisée. Elle n’est pas infaillible : elle peut refuser un
          contenu acceptable, et laisser passer un contenu qui aurait dû être refusé. L’utilisateur
          reste, dans tous les cas, responsable de ce qu’il publie.
        </P>
      </Section>

      <Section titre="À qui appartiennent les vidéos">
        <P>
          <strong className="text-fg">Les vidéos produites appartiennent à l’utilisateur.</strong> Il
          peut les publier, les monétiser et les diffuser où il le souhaite, sans mention
          d’attribution, y compris à des fins commerciales. {EDITEUR.marque} ne revendique aucun
          droit sur les vidéos générées.
        </P>
        <P>
          En revanche, le service lui-même — le site, le moteur de rendu, les décors, les modèles 3D,
          les polices, l’interface et le code — reste la propriété de l’éditeur et de ses
          concédants. Son utilisation est concédée le temps de l’abonnement, pour le seul usage du
          service, sans droit de reproduction, de décompilation ni de revente.
        </P>
        <P>
          Deux limites tiennent à la nature des outils employés et non à une réserve de l’éditeur :
          une génération automatique peut produire des résultats proches pour des demandes proches,
          et aucune garantie d’exclusivité ou d’originalité absolue ne peut donc être donnée sur une
          vidéo. Les voix de synthèse, quant à elles, sont fournies par un prestataire et restent
          soumises à ses propres conditions, qui interdisent notamment de les faire passer pour la
          voix d’une personne réelle.
        </P>
      </Section>

      <Section titre="Ce que le service garantit, et ce qu’il ne garantit pas">
        <P>
          L’éditeur s’engage à mettre en œuvre les moyens raisonnables pour que le service soit
          disponible et que les vidéos soient produites dans des délais normaux. Il s’agit d’une
          obligation de moyens.
        </P>
        <Liste>
          <Item>
            Le service repose sur des prestataires tiers (hébergement, modèles d’intelligence
            artificielle, synthèse vocale, rendu). Une panne, une limite ou un changement de l’un
            d’eux peut interrompre ou dégrader le service.
          </Item>
          <Item>
            Les contenus sont générés automatiquement : ils peuvent comporter des erreurs, des
            approximations ou des formulations inattendues. Il revient à l’utilisateur de relire la
            vidéo avant de la publier.
          </Item>
          <Item>
            Aucune performance n’est garantie sur les plateformes de diffusion : ni nombre de vues,
            ni portée, ni revenus. Le service produit une vidéo, pas une audience.
          </Item>
          <Item>
            Les durées de rendu affichées sont des estimations, calculées sur les rendus réellement
            observés. Elles ne constituent pas un engagement contractuel.
          </Item>
        </Liste>
        <P>
          La responsabilité de l’éditeur ne peut être engagée pour les dommages indirects, notamment
          la perte de chance, de chiffre d’affaires, d’audience ou de données. Aucune de ces
          stipulations ne limite les droits que la loi reconnaît au consommateur, notamment la
          garantie de conformité des contenus et services numériques des articles L. 224-25-12 et
          suivants du code de la consommation.
        </P>
      </Section>

      <Section titre="Conservation des vidéos">
        <P>
          Les vidéos produites sont conservées 90 jours à compter de leur création. Passé ce délai,
          le fichier vidéo, la narration, les aperçus et les sous-titres sont supprimés
          automatiquement ; l’histoire et son script restent consultables dans l’espace de
          l’utilisateur. Un message d’avertissement est envoyé sept jours avant l’échéance. Il
          appartient à l’utilisateur de télécharger ses fichiers avant cette date. Les durées de
          conservation détaillées figurent dans la{' '}
          <Link href="/confidentialite" className={lienClasse}>
            politique de confidentialité
          </Link>
          .
        </P>
      </Section>

      <Section titre="Programme d’affiliation">
        <P>
          Le service propose un programme d’affiliation : un utilisateur peut partager un lien
          personnel et percevoir une commission sur les abonnements souscrits par les personnes
          qu’il a amenées. L’attribution repose sur un cookie fonctionnel déposé lors du clic et
          valable {JOURS_ATTRIBUTION} jours. Les règles de calcul, de validation et de versement des
          commissions figurent dans les{' '}
          <Link href="/cgv" className={lienClasse}>
            conditions générales de vente
          </Link>
          .
        </P>
        <P>
          L’auto-parrainage, l’achat de trafic trompeur, le spam et la création de faux comptes
          entraînent l’annulation des commissions concernées et, le cas échéant, la fermeture du
          compte.
        </P>
      </Section>

      <Section titre="Suspension et fermeture du compte">
        <P>
          L’utilisateur peut supprimer ses projets à tout moment depuis son espace, et demander la
          suppression complète de son compte par email, à l’adresse figurant dans les mentions
          légales. La suppression du compte entraîne celle de ses projets et de ses vidéos ; elle est
          définitive et prend effet sous 30 jours.
        </P>
        <P>
          L’éditeur peut suspendre ou fermer un compte en cas de manquement aux présentes conditions
          — notamment en cas de contenu interdit, de fraude, d’atteinte à la sécurité du service ou
          d’impayé. Sauf manquement grave ou illicite, la suspension est précédée d’un avertissement
          et l’utilisateur peut présenter ses observations. Les sommes dues pour la période déjà
          servie restent acquises ; les crédits non consommés d’un compte fermé pour manquement ne
          sont pas remboursés.
        </P>
      </Section>

      <Section titre="Modification des conditions">
        <P>
          Ces conditions peuvent être modifiées, notamment pour suivre l’évolution du service ou de
          la réglementation. Toute modification substantielle est annoncée par email au moins 30
          jours avant son entrée en vigueur. L’utilisateur qui la refuse peut résilier son
          abonnement sans frais avant cette date.
        </P>
      </Section>

      <Section titre="Droit applicable et litiges">
        <P>
          Les présentes conditions sont soumises au droit français. En cas de difficulté,
          l’utilisateur est invité à contacter l’éditeur d’abord : la plupart des différends se
          règlent ainsi. Les coordonnées figurent dans les{' '}
          <Link href="/mentions-legales" className={lienClasse}>
            mentions légales
          </Link>
          , qui précisent également le dispositif de médiation de la consommation applicable aux
          consommateurs. À défaut d’accord, les tribunaux français sont compétents ; le consommateur
          conserve le droit de saisir la juridiction de son lieu de résidence.
        </P>
      </Section>
    </PageLegale>
  );
}
