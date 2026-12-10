import Link from 'next/link';

/**
 * Les briques communes aux quatre pages légales.
 *
 * Elles existent pour une raison simple : ces pages se citent les unes les
 * autres et doivent dire la MÊME chose de la même façon. Une case manquante
 * s'affiche partout pareil, un titre de section se compose partout pareil, et
 * le jour où le ton change, il change à un seul endroit.
 *
 * Le texte, lui, reste écrit dans chaque page et pas dans messages/fr.ts :
 * chaque phrase est attachée à une obligation précise ou au fonctionnement
 * réel du produit, et il faut pouvoir la relire à côté de ce qu'elle engage.
 */

/**
 * Une information qu'on n'a pas encore.
 *
 * Elle s'affiche en orange, en clair, pour tout le monde — y compris pour
 * l'utilisateur. C'est volontaire : une page qui annonce ce qui lui manque est
 * honnête, une page qui comble ses trous avec une valeur plausible ne l'est
 * pas, et personne ne voit jamais l'erreur.
 */
export function EnCours({ quoi }: { quoi?: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-warn/40 bg-warn-soft px-2 py-0.5 text-[13px] font-semibold text-warn">
      En cours d’obtention{quoi ? ` — ${quoi}` : ''}
    </span>
  );
}

/** Une ligne « intitulé : valeur », ou la case orange si la valeur manque. */
export function Ligne({ quoi, valeur }: { quoi: string; valeur: string | null }) {
  return (
    <p className="mt-1.5 text-sm text-muted">
      <span className="font-semibold text-fg">{quoi} : </span>
      {valeur ?? <EnCours />}
    </p>
  );
}

export function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 scroll-mt-28" id={ancre(titre)}>
      <h2 className="h3">{titre}</h2>
      {children}
    </section>
  );
}

/** Un identifiant d'ancre lisible, pour pouvoir renvoyer vers une section précise. */
export const ancre = (titre: string) =>
  titre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export function P({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`mt-2 text-sm leading-relaxed text-muted ${className}`}>{children}</p>;
}

export function Liste({ children }: { children: React.ReactNode }) {
  return <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted">{children}</ul>;
}

export function Item({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-line-strong" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

export const lienClasse = 'font-semibold text-fg underline underline-offset-2 hover:no-underline';

/**
 * L'enveloppe d'une page légale : le titre, le bandeau, le texte, le retour.
 *
 * `manquants` est le nombre d'informations encore en cours d'obtention SUR
 * CETTE PAGE. À zéro, le bandeau disparaît : une page qui s'annonce incomplète
 * alors qu'elle ne l'est plus finit par être ignorée, bandeau compris.
 */
export function PageLegale({
  titre,
  miseAJour,
  manquants = 0,
  children,
}: {
  titre: string;
  /** Date de dernière mise à jour, au format AAAA-MM-JJ. */
  miseAJour: string;
  manquants?: number;
  children: React.ReactNode;
}) {
  const d = new Date(miseAJour);
  const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);

  return (
    <article className="mx-auto max-w-3xl px-4 pt-32 pb-24 sm:px-6">
      <h1 className="h2">{titre}</h1>
      <p className="mt-3 text-[13px] text-subtle">Dernière mise à jour : {jour}.</p>

      {manquants > 0 && (
        <p role="note" className="mt-6 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
          {manquants > 1
            ? `${manquants} informations sont encore en cours d’obtention et apparaissent`
            : '1 information est encore en cours d’obtention et apparaît'}{' '}
          en orange ci-dessous. Rien n’a été inventé pour combler ces trous.
        </p>
      )}

      {children}

      {/* Dit en bas, en gris, et pas en bandeau : ce n'est pas un avertissement
          à l'utilisateur, c'est la provenance du texte.

          La phrase « Il doit être relu par un juriste avant l'ouverture
          commerciale » a été retirée de l'affichage le 10/12/2026 : elle
          s'adressait à l'équipe, pas au lecteur, et sur une page de
          conditions contractuelles elle revenait à prévenir le client que le
          contrat qu'on lui oppose n'est pas sûr. La relecture reste à faire,
          et c'est écrit là où elle se pilote : docs/pages-legales.md. */}
      <p className="mt-12 border-t border-line pt-5 text-[12.5px] leading-relaxed text-subtle">
        Ce texte a été rédigé à partir du fonctionnement réel du service et des textes
        applicables en France.
      </p>

      <Link href="/" className="mt-14 inline-block text-sm font-semibold hover:underline">
        ← Retour à l’accueil
      </Link>
    </article>
  );
}
