import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Check } from 'lucide-react';
import { MacFrame } from '@/components/ui/mac-frame';
import { PhoneFrame } from '@/components/ui/phone-frame';
import { fr } from '@/messages/fr';
import { Section, SectionHeading } from './section';

/**
 * Démo de l'éditeur : une capture de la vraie interface (page
 * /app/projets/[id] rendue avec les données d'exemple).
 *
 * DEUX captures, pas une redimensionnée :
 *  - bureau   : les trois colonnes, dans le châssis façon portable ;
 *  - mobile   : l'éditeur tel qu'il est sur un téléphone — l'aperçu 9:16 et
 *               l'identité de la scène choisie — dans le cadre de téléphone.
 * Sous 768 px, les trois colonnes se réduisaient à une bouillie de 3 px de
 * haut par ligne : illisible, et trompeur sur ce qu'on voit vraiment depuis un
 * téléphone, qui est l'écran de droite.
 *
 * Les captures sont en THÈME SOMBRE : en clair, elles faisaient un trou de
 * lumière au milieu d'une page noire. Régénérer : tests/capture-editor.mjs.
 *
 * Chargement : chaque <img> est en `loading="lazy"`, et le cadre qui ne
 * correspond pas à la largeur de l'écran est en `display:none`. Un élément
 * masqué n'entre jamais dans la zone d'affichage, donc le navigateur ne
 * télécharge pas son image — c'est ce que vérifie tests/editeur-images.mjs,
 * qui échoue si l'une des deux captures part en trop.
 */
const SHOT = '/examples/editeur.jpg';
const SHOT_MOBILE = '/examples/editeur-mobile.jpg';
const ALT =
  "L'éditeur de storyboard : la liste des scènes à gauche, l'aperçu vertical au centre, les réglages de la scène à droite.";
const ALT_MOBILE = "L'éditeur sur téléphone : l'aperçu vertical de la scène choisie, avec ses onglets Scènes, Aperçu et Réglages.";

// Évalué au build : tant qu'une capture n'existe pas, on montre un cadre vide
// plutôt qu'une image cassée.
const existe = (f: string) => existsSync(join(process.cwd(), 'public', f));

function Vide() {
  return <div className="grid size-full place-items-center p-4 text-center text-sm text-muted">Capture de l'éditeur à venir</div>;
}

export function EditorDemo() {
  const e = fr.editor;
  const [shot, shotMobile] = [existe(SHOT), existe(SHOT_MOBILE)];
  return (
    <Section aria-labelledby="editeur-title" className="bg-surface/60">
      <SectionHeading id="editeur-title" eyebrow={e.eyebrow} titleStart={e.titleStart} titleEnd={e.titleEnd} lead={e.lead} />
      <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        {e.points.map((p) => (
          <li key={p} className="inline-flex items-center gap-2">
            <Check aria-hidden className="size-4 text-gain" strokeWidth={2.5} /> {p}
          </li>
        ))}
      </ul>

      <figure className="mx-auto mt-12 w-full max-w-4xl min-w-0">
        {/* Téléphone — jusqu'à 767 px. */}
        <div className="md:hidden">
          <PhoneFrame>
            {shotMobile ? (
              /* Bande noire de 5,7 % en haut : la place qu'occupe la barre
                 d'état sur un vrai téléphone, et où se pose l'îlot du cadre.
                 Sans elle, l'îlot tombait en plein milieu du titre du projet.
                 `object-top` fait que ce qui sort du cadre sort par le bas,
                 où il n'y a que du fond. */
              /* eslint-disable-next-line @next/next/no-img-element -- art direction : deux fichiers de formats différents, ce que next/image ne sait pas faire. */
              <img
                src={SHOT_MOBILE}
                alt={ALT_MOBILE}
                width={780}
                height={1690}
                loading="lazy"
                decoding="async"
                className="absolute inset-x-0 bottom-0 top-[5.7%] w-full object-cover object-top"
              />
            ) : (
              <Vide />
            )}
          </PhoneFrame>
        </div>

        {/* Ordinateur — à partir de 768 px. */}
        <div className="hidden md:block">
          <MacFrame model="book" aspect="aspect-[16/10]">
            {shot ? (
              /* eslint-disable-next-line @next/next/no-img-element -- idem. */
              <img src={SHOT} alt={ALT} width={2880} height={1800} loading="lazy" decoding="async" className="size-full object-cover" />
            ) : (
              <Vide />
            )}
          </MacFrame>
        </div>

        <figcaption className="mt-4 text-center text-xs text-subtle">{e.note}</figcaption>
      </figure>
    </Section>
  );
}
