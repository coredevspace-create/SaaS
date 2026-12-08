import type { Metadata } from 'next';
import Link from 'next/link';
import {
  EDITEUR,
  HEBERGEUR,
  HEBERGEUR_DONNEES,
  MEDIATEUR,
  champsACompleter,
  directeurPublication,
  nomEditeur,
  type Champ,
} from '@/lib/legal';
import { fr } from '@/messages/fr';

/**
 * MENTIONS LÉGALES.
 *
 * Ce que la loi demande, et où :
 *
 * · article 6 III 1° de la LCEN — l'éditeur. Pour une personne physique qui
 *   édite à titre professionnel : nom, prénom, domicile ou siège de
 *   l'activité, téléphone, numéro d'immatriculation s'il y en a un, et le
 *   nom du directeur de la publication ;
 * · article 6 III 2° — l'hébergeur : dénomination, adresse, téléphone ;
 * · article 19 — pour un professionnel : l'accès facile, direct et permanent
 *   à ces informations, plus le numéro de TVA intracommunautaire quand
 *   l'activité y est assujettie ;
 * · article R. 123-237-1 du code de commerce — la mention « entrepreneur
 *   individuel » ou « EI » accolée au nom ;
 * · articles L. 612-1 et R. 616-1 du code de la consommation — le médiateur
 *   de la consommation, coordonnées et site.
 *
 * Les VALEURS ne sont pas ici : elles sont dans lib/legal.ts, à un seul
 * endroit, et celles qui manquent s'affichent comme des cases à compléter,
 * visibles de tout le monde. Une page de mentions légales qui invente un
 * SIRET est pire qu'une page incomplète — l'erreur, elle, ne se voit pas.
 *
 * Le TEXTE, lui, est écrit ici et pas dans messages/fr.ts : chaque phrase est
 * attachée à une obligation précise et aux données de lib/legal.ts, et le
 * site est francophone. Le séparer en catalogue de chaînes rendrait plus
 * difficile de vérifier qu'il dit vrai.
 */
export const metadata: Metadata = {
  title: 'Mentions légales',
  description:
    "Éditeur, directeur de la publication, hébergeur et médiation de la consommation du site Storybloc.",
};

/**
 * Une valeur manquante : une case orange, lisible.
 *
 * `quoi` n'est donné que lorsque la case est SEULE dans sa phrase — sur une
 * ligne « Intitulé : … », l'intitulé est déjà écrit juste avant et le
 * répéter dans la case ne fait que du bruit.
 */
function ACompleter({ quoi }: { quoi?: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-warn/40 bg-warn-soft px-2 py-0.5 text-[13px] font-semibold text-warn">
      À compléter{quoi ? ` — ${quoi}` : ''}
    </span>
  );
}

/** Une ligne « intitulé : valeur », ou la case à compléter si la valeur manque. */
function Ligne({ quoi, valeur }: { quoi: string; valeur: Champ }) {
  return (
    <p className="mt-1.5 text-sm text-muted">
      <span className="font-semibold text-fg">{quoi} : </span>
      {valeur ?? <ACompleter />}
    </p>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="h3">{titre}</h2>
      {children}
    </section>
  );
}

export default function Page() {
  const manquants = champsACompleter();
  const lien = 'font-semibold text-fg underline underline-offset-2 hover:no-underline';

  return (
    <article className="mx-auto max-w-3xl px-4 pt-32 pb-24 sm:px-6">
      <h1 className="h2">Mentions légales</h1>

      {/* Le bandeau ne s'affiche que s'il reste vraiment quelque chose à
          fournir, et il dit COMBIEN : une page qui s'annonce incomplète sans
          dire où finit par être ignorée. */}
      {manquants > 0 && (
        <p
          role="note"
          className="mt-6 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn"
        >
          {manquants} information{manquants > 1 ? 's' : ''} d’identité rest
          {manquants > 1 ? 'ent' : 'e'} à fournir avant l’ouverture au public&nbsp;:
          {manquants > 1 ? ' elles apparaissent' : ' elle apparaît'} ci-dessous en orange. Rien
          n’a été inventé pour combler les trous.
        </p>
      )}

      <Section titre="Éditeur du site">
        <p className="mt-2 text-sm text-muted">
          Le site {EDITEUR.marque} est édité par&nbsp;:
        </p>
        <Ligne quoi="Éditeur" valeur={nomEditeur()} />
        <Ligne quoi="Siège de l’activité" valeur={EDITEUR.adresse} />
        <Ligne quoi="Téléphone" valeur={EDITEUR.telephone} />
        <Ligne quoi="Email" valeur={EDITEUR.email} />
        <Ligne quoi="SIRET" valeur={EDITEUR.siret} />
        <Ligne quoi="Immatriculation" valeur={EDITEUR.immatriculation} />
        <Ligne quoi="TVA intracommunautaire" valeur={EDITEUR.tva} />
      </Section>

      <Section titre="Directeur de la publication">
        <Ligne quoi="Directeur de la publication" valeur={directeurPublication()} />
      </Section>

      <Section titre="Hébergeur du site">
        <p className="mt-2 text-sm text-muted">
          Le site est hébergé par <strong className="text-fg">{HEBERGEUR.denomination}</strong> (
          {HEBERGEUR.precision}), {HEBERGEUR.adresse}.{' '}
          {HEBERGEUR.telephone ? (
            <>Téléphone&nbsp;: {HEBERGEUR.telephone}.</>
          ) : (
            <>
              L’hébergeur ne publie pas de numéro de téléphone sur ses pages légales&nbsp;; il
              peut être joint à l’adresse {HEBERGEUR.contact}.
            </>
          )}{' '}
          <a href={HEBERGEUR.site} className={lien} target="_blank" rel="noreferrer noopener">
            {HEBERGEUR.site.replace('https://', '')}
          </a>
          .
        </p>
      </Section>

      <Section titre="Hébergement des données">
        <p className="mt-2 text-sm text-muted">
          Les comptes, les projets et les fichiers produits sont conservés chez{' '}
          <strong className="text-fg">{HEBERGEUR_DONNEES.denomination}</strong> (
          {HEBERGEUR_DONNEES.precision}), {HEBERGEUR_DONNEES.adresse}, dans une région
          européenne&nbsp;: la base de données d’un projet et ses sauvegardes restent dans la
          région choisie à sa création, elle-même opérée par {HEBERGEUR_DONNEES.sousJacent}
        </p>
        <Ligne quoi="Région du projet" valeur={HEBERGEUR_DONNEES.region} />
        <p className="mt-3 text-sm text-muted">
          Le détail des traitements, des durées de conservation et des autres prestataires est
          dans la{' '}
          <Link href="/confidentialite" className={lien}>
            politique de confidentialité
          </Link>
          .
        </p>
      </Section>

      <Section titre="Propriété intellectuelle">
        <p className="mt-2 text-sm text-muted">
          La marque {EDITEUR.marque}, le site, son code, ses textes et ses éléments graphiques
          sont protégés. Toute reproduction ou réutilisation, totale ou partielle, sans
          autorisation écrite préalable est interdite.
        </p>
        <p className="mt-3 text-sm text-muted">
          Les vidéos produites par un utilisateur à partir de ses propres idées lui
          appartiennent, dans les conditions prévues par les{' '}
          <Link href="/cgu" className={lien}>
            conditions d’utilisation
          </Link>
          . Les vidéos montrées en exemple sur la page d’accueil ont été publiées par leurs
          créateurs sur leurs comptes&nbsp;: elles ne sont ni produites ni détenues par
          {' '}{EDITEUR.marque}, et chaque exemple renvoie à sa publication d’origine.
        </p>
      </Section>

      <Section titre="Données personnelles">
        <p className="mt-2 text-sm text-muted">
          Les traitements, leurs bases légales, les sous-traitants, les durées de conservation et
          la façon d’exercer tes droits (accès, rectification, effacement, portabilité,
          opposition) sont décrits dans la{' '}
          <Link href="/confidentialite" className={lien}>
            politique de confidentialité
          </Link>
          . Une réclamation peut être adressée à la CNIL,{' '}
          <a href="https://www.cnil.fr" className={lien} target="_blank" rel="noreferrer noopener">
            cnil.fr
          </a>
          .
        </p>
      </Section>

      <Section titre="Médiation de la consommation">
        {MEDIATEUR.nom ? (
          <>
            <p className="mt-2 text-sm text-muted">
              Conformément à l’article L. 612-1 du code de la consommation, un consommateur peut
              recourir gratuitement au médiateur suivant après une réclamation écrite restée sans
              réponse satisfaisante&nbsp;:
            </p>
            <Ligne quoi="Médiateur" valeur={MEDIATEUR.nom} />
            <Ligne quoi="Adresse" valeur={MEDIATEUR.adresse} />
            <Ligne quoi="Site" valeur={MEDIATEUR.site} />
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">
            L’adhésion à un dispositif de médiation de la consommation, obligatoire pour vendre à
            des consommateurs (article L. 612-1 du code de la consommation), n’est pas encore
            prise. Ses coordonnées seront publiées ici.{' '}
            <ACompleter quoi="médiateur de la consommation (nom, adresse, site)" />
          </p>
        )}
      </Section>

      <Section titre="Contact">
        <p className="mt-2 text-sm text-muted">
          Pour toute question sur le site ou sur ces mentions&nbsp;:{' '}
          {EDITEUR.email ?? <ACompleter quoi="adresse de contact" />}
        </p>
      </Section>

      <Link href="/" className="mt-14 inline-block text-sm font-semibold hover:underline">
        ← {fr.legal.back}
      </Link>
    </article>
  );
}
