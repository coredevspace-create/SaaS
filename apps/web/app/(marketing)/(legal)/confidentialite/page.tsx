import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';
import { SOUS_TRAITANTS } from '@/lib/legal';

export const metadata: Metadata = { title: 'Politique de confidentialité' };

const SOUS_TRAITANTS_TITRE = 'Sous-traitants';

/**
 * La liste des sous-traitants (article 28 du RGPD).
 *
 * Elle est lue dans lib/legal.ts et pas écrite à la main ici : le jour où un
 * prestataire est ajouté au produit, il est ajouté à cet endroit-là, et les
 * deux pages qui l'affichent suivent. ElevenLabs (voix) et Google (images
 * Gemini) y figurent parce que les phases 4 à 6 les font entrer dans le
 * traitement — le script d'un utilisateur part chez le premier, la
 * description d'un personnage chez le second.
 *
 * Le reste de la page reste à rédiger : une politique de confidentialité est
 * un texte juridique, pas un tableau, et on n'en invente pas le contenu.
 */
function TableauSousTraitants() {
  return (
    <>
      <p className="mt-2 text-sm text-muted">
        Ces prestataires traitent des données pour le compte de Storybloc, sur ses instructions
        et dans le cadre d’un contrat de sous-traitance.
      </p>
      {/* Pas de <table> : à 390 px, six colonnes de tableau deviennent
          illisibles. Une liste de blocs dit la même chose et tient. */}
      <ul className="mt-4 space-y-3">
        {SOUS_TRAITANTS.map((s) => (
          <li key={s.nom} className="rounded-xl border border-line bg-raised p-3.5">
            <p className="text-sm font-semibold text-fg">{s.nom}</p>
            <p className="mt-1 text-sm text-muted">{s.role}</p>
            <p className="mt-1.5 text-[13px] text-subtle">
              {s.pays}
              {s.lieu ? ` · Données traitées : ${s.lieu}` : ''} ·{' '}
              <a
                href={s.site}
                target="_blank"
                rel="noreferrer noopener"
                className="underline underline-offset-2 hover:no-underline"
              >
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
  return (
    <LegalPage
      title="Politique de confidentialité"
      sections={[
        'Responsable du traitement',
        'Données collectées',
        'Finalités et bases légales',
        SOUS_TRAITANTS_TITRE,
        'Transferts hors Union européenne',
        'Durées de conservation',
        'Mineurs',
        "Cookies et mesure d'audience",
        'Tes droits',
      ]}
      contenus={{ [SOUS_TRAITANTS_TITRE]: <TableauSousTraitants /> }}
    />
  );
}
