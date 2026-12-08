import Image from 'next/image';
import { STORY_WALL, type StoryWallCard } from '@/lib/marketing';
import { cn } from '@/lib/utils';

/* ---------------------------------------------------------------------------
 * Le mur d'histoires : des idées qui défilent derrière la maquette.
 *
 * Décoratif, et assumé comme tel : `aria-hidden`, rien de focalisable, aucune
 * information qui n'existe qu'ici. Un lecteur d'écran n'a aucune raison de se
 * faire lire trente-cinq titres pour arriver au bouton de lecture.
 *
 * Tout le mouvement est en CSS (`transform` sur une piste par rangée). Aucun
 * calcul par image en JavaScript : c'est ce qui permet de laisser cinq
 * rangées tourner sans toucher au fil principal, et donc sans dégrader le
 * temps de blocage de la page.
 * ------------------------------------------------------------------------- */

/** Cartes par rangée.
 *
 *  Pas un réglage esthétique : une rangée doit être PLUS LARGE que la fenêtre,
 *  sinon la seconde copie n'arrive pas à temps et on voit un trou défiler.
 *  7 × 14,5 rem ≈ 1 624 px, donc large même à 1 440 px. */
const PAR_RANGEE = 7;

/**
 * Les rangées, de haut en bas. Les cartes sont CLAIRES, comme la page : ce
 * sont des fiches d'histoires posées sur le bureau, pas des écrans.
 *
 * Les durées sont volontairement toutes différentes et sans rapport simple
 * entre elles : à durées égales ou doubles, les rangées se resynchronisent
 * périodiquement et le mur se met à « respirer » d'un bloc.
 *
 * La profondeur vient de l'opacité seule sur les rangées du haut et du bas —
 * les deux mêmes qui disparaissent sur téléphone, où il ne reste que les trois
 * du milieu. Pas de flou : un `filter: blur` sur une rangée de 3 200 px de
 * large se repeint à chaque image et coûtait du temps de blocage mesurable à
 * Lighthouse, pour un gain que personne ne voit derrière les voiles.
 */
const RANGEES = [
  { duree: '68s', sens: 'normal', classe: 'hidden opacity-45 sm:flex' },
  { duree: '87s', sens: 'reverse', classe: 'opacity-80' },
  { duree: '74s', sens: 'normal', classe: 'opacity-100' },
  { duree: '93s', sens: 'reverse', classe: 'opacity-80' },
  { duree: '79s', sens: 'normal', classe: 'hidden opacity-45 sm:flex' },
] as const;

/** Les cartes d'une rangée, prises en continu dans la liste et rebouclées :
 *  5 × 7 = 35 pour 34 idées, donc une seule réapparaît, sur une autre rangée
 *  et à une autre vitesse. */
function cartesDe(rangee: number): StoryWallCard[] {
  const n = STORY_WALL.length;
  return Array.from({ length: PAR_RANGEE }, (_, k) => STORY_WALL[(rangee * PAR_RANGEE + k) % n]!);
}

/**
 * Le mur, sans habillage : c'est la section qui le positionne, le gèle et le
 * masque. Composant SERVEUR, passé en `children` à la section, qui est
 * cliente. Importé directement depuis un fichier « use client », ses
 * soixante-dix cartes partiraient dans le paquet JavaScript et seraient
 * hydratées dans le navigateur — pour un décor qui ne reçoit aucun clic.
 */
export function StoryWall() {
  return (
    <>
      {/* Sur téléphone, le portable prend toute la largeur : des rangées
          serrées au centre passeraient entièrement derrière lui. Elles
          s'écartent donc — mais dans une bande qui s'arrête avant le titre
          et avant le bouton, sinon le mur passe SOUS le texte et le rend
          illisible (vu à l'image, « devient une vidéo » sur une carte).
          Sur grand écran, elles se regroupent autour de la machine. */}
      <div className="absolute inset-x-0 top-[26%] bottom-[31%] flex flex-col justify-between gap-3.5 sm:inset-y-0 sm:justify-center sm:gap-4">
        {RANGEES.map((r, i) => (
          <div key={i} className={cn('flex', r.classe)}>
            <div
              className="mur-piste"
              style={{ '--duree': r.duree, '--sens': r.sens } as React.CSSProperties}
            >
              {/* Contenu dupliqué exactement une fois : voir le commentaire de
                  `@keyframes mur-defile` dans globals.css. */}
              {[0, 1].map((copie) =>
                cartesDe(i).map((c, k) => <CarteMur key={`${copie}-${k}`} carte={c} />),
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function CarteMur({ carte }: { carte: StoryWallCard }) {
  return (
    <div className="mr-3 flex w-[12rem] shrink-0 items-center gap-2.5 rounded-xl border border-line bg-raised p-2 shadow-[0_1px_2px_rgb(17_17_20/0.04),0_6px_16px_-10px_rgb(17_17_20/0.18)] sm:w-[13.75rem]">
      {/* Vignette 9:16, comme la vidéo qui en sortirait. Une image légère et
          rien d'autre : surtout pas une vidéo — cinq rangées de vidéos qui
          défilent, c'est une page qui chauffe pour un décor. */}
      <div className="relative h-[46px] w-[26px] shrink-0 overflow-hidden rounded-md bg-surface">
        {carte.poster && (
          <Image src={carte.poster} alt="" width={58} height={104} loading="lazy" className="size-full object-cover" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] leading-tight font-semibold text-fg">{carte.title}</p>
        {/* `whitespace-nowrap` : sans lui, « 60 s » se coupait en deux lignes
            quand la pastille de genre était longue. */}
        <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap">
          <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-px text-[9px] font-semibold text-accent-ink">
            {carte.genre}
          </span>
          <span className="shrink-0 text-[9.5px] text-subtle">{carte.duree}</span>
        </p>
      </div>

      {/* Les personnages, par leur initiale. Pas de prénom : une initiale
          n'évoque personne de réel, et c'est tout ce qu'on veut dire ici —
          « il y a deux ou trois personnages dans cette histoire ». */}
      <div className="flex shrink-0 -space-x-1.5">
        {carte.perso.map((p, i) => (
          <span
            key={i}
            className="grid size-[18px] place-items-center rounded-full border border-raised bg-surface text-[8.5px] font-semibold text-muted"
          >
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}
