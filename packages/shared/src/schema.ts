import { z } from 'zod';
import {
  ACCESSORIES,
  ANNOTATIONS,
  CAMERA_MOVES,
  CAMERA_TARGETS,
  CAMERA_TYPES,
  EXPRESSIONS,
  HAIRSTYLES,
  FX_KINDS,
  OUTFITS,
  POSES,
  RENDERED_SETS,
  SEATED_POSES,
  SET_INFO,
  SETS,
} from './catalog.ts';
import { sujetsTableau } from './tableau.ts';

/** Les trois couleurs de mot-clé relevées sur les vidéos de référence. */
export const HEADLINE_COLORS = ['white', 'yellow', 'red'] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'couleur hex attendue, ex #e8b89b');

/**
 * Un personnage est du CODE, pas un GLB : ces champs suffisent à le construire.
 *
 * Les quatre derniers sont arrivés après coup et portent tous une valeur par
 * défaut, pour que les personnages déjà enregistrés en base — où le style est
 * un jsonb — continuent de se lire sans migration.
 */
export const characterStyleSchema = z.object({
  name: z.string().min(1).max(24),
  skin: hex,
  hair: z.enum(HAIRSTYLES),
  hairColor: hex,
  outfitColor: hex,
  glasses: z.boolean().default(false),
  /** Tenue : c'est elle qui dit le rôle en un coup d'œil. */
  outfit: z.enum(OUTFITS).default('tshirt'),
  accessory: z.enum(ACCESSORIES).default('none'),
  /** Cils dessinés et rouge à lèvres : deux variantes de visage, pas un genre. */
  lashes: z.boolean().default(false),
  lipstick: z.boolean().default(false),
});

export const characterSlotSchema = z.object({
  ref: z.string().min(1).max(24),
  pose: z.enum(POSES),
  expression: z.enum(EXPRESSIONS),
  /** Emplacement nommé dans le décor, pas une position libre : Claude ne place
   *  jamais un personnage à des coordonnées, il choisit un ancrage existant. */
  anchor: z.number().int().min(0).max(5).default(0),
});

export const shotSpecSchema = z
  .object({
    shot_id: z.string().regex(/^s\d{2,3}$/),
    line: z.string().min(1).max(240),
    set: z.enum(SETS),
    camera: z.object({
      type: z.enum(CAMERA_TYPES),
      target: z.enum(CAMERA_TARGETS),
      move: z.enum(CAMERA_MOVES),
    }),
    characters: z.array(characterSlotSchema).max(4),
    /** Les élèves d'arrière-plan sont un NOMBRE, rendu en billboards instanciés.
     *  Jamais des meshes individuels : cf. le coût mesuré dans le bench. */
    extras: z.number().int().min(0).max(30).default(0),
    board: z
      .object({
        illustration: z.string().min(3).max(200),
        mode: z.enum(['svg', 'image']),
      })
      .nullable()
      .default(null),
    annotations: z.array(z.enum(ANNOTATIONS)).max(3).default([]),
    /**
     * Mot-clé en haut de l'image : « 0 LETTRE », « 2 ANS », « LE LENDEMAIN ».
     *
     * C'est le deuxième texte des vidéos de référence, distinct des
     * sous-titres : il ne suit pas la voix, il annonce. Un à trois mots, en
     * capitales, posés en haut du cadre pendant toute la durée du plan. La
     * mise en scène le choisit, et le laisse à `null` la plupart du temps :
     * sur chaque plan, il ne voudrait plus rien dire.
     */
    headline: z
      .object({
        text: z
          .string()
          .trim()
          .min(1)
          .max(22)
          .transform((t) => t.toUpperCase())
          .refine((t) => t.split(/\s+/).length <= 3, '1 à 3 mots au maximum'),
        color: z.enum(HEADLINE_COLORS).default('white'),
      })
      .nullable()
      .default(null),
    /**
     * Texte flottant façon interface de jeu : « −10 € », « Z z z », « HUSS ! ».
     * Relevé sur toutes les vidéos de référence — c'est une signature du
     * format, aussi reconnaissable que les sous-titres, et ça ne coûte rien
     * à rendre puisque c'est du HTML par-dessus le canvas.
     */
    fx: z
      .object({
        text: z.string().min(1).max(16),
        kind: z.enum(FX_KINDS),
        /** Position dans le cadre, en fraction : 0,5 = centre. */
        x: z.number().min(0).max(1).default(0.5),
        y: z.number().min(0).max(1).default(0.45),
      })
      .nullable()
      .default(null),
  })
  .strict()
  .superRefine((shot, ctx) => {
    const info = SET_INFO[shot.set];
    if (!info.rendered) {
      ctx.addIssue({
        code: 'custom',
        path: ['set'],
        message: `le décor "${shot.set}" n'est pas encore rendu ; décors disponibles : ${RENDERED_SETS.join(', ')}`,
      });
    }
    // Une caméra qui vise le tableau n'a de sens que dans un décor qui en a un.
    if (!info.targets.includes(shot.camera.target)) {
      ctx.addIssue({
        code: 'custom',
        path: ['camera', 'target'],
        message: `le décor "${shot.set}" n'a pas de cible "${shot.camera.target}" (cibles : ${info.targets.join(', ')})`,
      });
    }
    /**
     * Un plan sur le tableau n'a de sens que si le tableau MONTRE quelque
     * chose. La première vidéo en comptait quatre sur dix-sept, tous sur une
     * ardoise vide : du temps d'antenne payé pour un rectangle vert.
     *
     * « Montrer quelque chose » se vérifie ici, et pas à l'œil : le moteur ne
     * sait dessiner qu'un vocabulaire fini, et une description qu'il ne
     * reconnaît pas donne une ardoise propre.
     */
    if (shot.camera.target === 'board') {
      if (!shot.board) {
        ctx.addIssue({
          code: 'custom',
          path: ['camera', 'target'],
          message: 'plan sur le tableau alors que le tableau ne montre rien : renseigner board, ou viser autre chose',
        });
      } else if (sujetsTableau(shot.board.illustration).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['board', 'illustration'],
          message:
            `le moteur ne sait rien dessiner de « ${shot.board.illustration} », donc le tableau resterait vide ; ` +
            'employer un mot du vocabulaire, ou ne pas viser le tableau',
        });
      }
    }
    // Le mot-clé et le texte flottant occupent tous deux le haut du cadre, et
    // les deux ensemble donnent un empilement illisible. Un plan porte l'un ou
    // l'autre.
    if (shot.headline && shot.fx) {
      ctx.addIssue({
        code: 'custom',
        path: ['headline'],
        message: 'headline et fx sur le même plan : les deux se superposent en haut du cadre, choisir l\'un des deux',
      });
    }
    if (shot.board && !info.hasBoard) {
      ctx.addIssue({
        code: 'custom',
        path: ['board'],
        message: `le décor "${shot.set}" n'a pas de surface d'écran-rêve : board doit être null`,
      });
    }
    shot.characters.forEach((c, i) => {
      if (info.rendered && c.anchor >= info.anchors.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['characters', i, 'anchor'],
          message: `anchor ${c.anchor} inexistant dans "${shot.set}" (0 à ${info.anchors.length - 1})`,
        });
      } else if (SEATED_POSES.includes(c.pose) && !info.seatAnchors.includes(c.anchor)) {
        ctx.addIssue({
          code: 'custom',
          path: ['characters', i, 'pose'],
          message: `pose assise "${c.pose}" à l'anchor ${c.anchor}, où il n'y a pas de siège (sièges : ${info.seatAnchors.join(', ')})`,
        });
      }
    });
    // Les anchors doivent être distincts : deux personnages au même endroit se
    // superposent, et c'est invisible dans l'aperçu basse résolution.
    const refs = shot.characters.map((c) => c.ref);
    if (new Set(refs).size !== refs.length) {
      ctx.addIssue({ code: 'custom', path: ['characters'], message: 'un même personnage apparaît deux fois dans le plan' });
    }
    const anchors = shot.characters.map((c) => c.anchor);
    if (new Set(anchors).size !== anchors.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['characters'],
        message: 'deux personnages partagent le même anchor : chaque personnage du plan doit avoir un anchor distinct',
      });
    }
  });

export const wordSchema = z.object({
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
});

export const timelineShotSchema = z.object({
  spec: shotSpecSchema,
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
});

export const timelineSchema = z
  .object({
    catalogVersion: z.number().int(),
    fps: z.literal(30),
    width: z.literal(1080),
    height: z.literal(1920),
    cast: z.record(z.string(), characterStyleSchema),
    shots: z.array(timelineShotSchema).min(1),
    words: z.array(wordSchema),
    /** Narration : chemin relatif au dossier public du rendu, ou URL signée. */
    audio: z.string().nullable().default(null),
  })
  .superRefine((tl, ctx) => {
    tl.shots.forEach((s, i) => {
      if (s.endMs <= s.startMs) {
        ctx.addIssue({ code: 'custom', path: ['shots', i], message: 'plan de durée nulle ou négative' });
      }
      if (i > 0 && s.startMs !== tl.shots[i - 1]!.endMs) {
        ctx.addIssue({ code: 'custom', path: ['shots', i], message: 'trou ou chevauchement entre deux plans' });
      }
      for (const c of s.spec.characters) {
        if (!tl.cast[c.ref]) {
          ctx.addIssue({
            code: 'custom',
            path: ['shots', i, 'spec', 'characters'],
            message: `personnage "${c.ref}" absent du casting`,
          });
        }
      }
    });
  });

export type CharacterStyle = z.infer<typeof characterStyleSchema>;
export type CharacterSlot = z.infer<typeof characterSlotSchema>;
export type ShotSpec = z.infer<typeof shotSpecSchema>;
export type Word = z.infer<typeof wordSchema>;
export type TimelineShot = z.infer<typeof timelineShotSchema>;
export type Timeline = z.infer<typeof timelineSchema>;
