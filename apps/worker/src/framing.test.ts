import { strict as assert } from 'node:assert';
import test from 'node:test';
import {
  BOARD_MAX_MS,
  CAMERA_MOVES,
  CAMERA_TYPES,
  POSES,
  ancrages,
  bandeVisage,
  buildTimeline,
  cadrer,
  gene,
  sujetDepuis,
  verifierCadrage,
  RECUL_MIN,
  type Piece,
  type ShotSpec,
  type Sujet,
  type Word,
} from '@storybloc/shared';

/**
 * Le contrat de cadrage, vérifié sans lancer un rendu.
 *
 * Les deux défauts que ces tests existent pour empêcher ont tous deux été
 * trouvés à l'œil, sur une vidéo déjà produite et facturée :
 *
 *  - la caméra à quarante centimètres du centre d'un personnage collé au mur,
 *    qui rendait deux plans en aplat brun ;
 *  - des plans où le haut du crâne du personnage visé sortait de l'image.
 *
 * Aucun des deux ne faisait échouer quoi que ce soit. D'où ces assertions :
 * elles portent sur la géométrie, pas sur les pixels, et tournent en
 * millisecondes.
 */

const PIECE: Piece = {
  minX: -7.1, maxX: 7.1,
  minY: 0.35, maxY: 3.55,
  minZ: -8.6, maxZ: 2.15,
};
const RATIO = 1080 / 1920;

const sujetA = (anchor: number, pose: ShotSpec['characters'][number]['pose']): Sujet => {
  const a = ancrages('classroom_day')[anchor]!;
  return sujetDepuis(a.pos, pose, a.facing);
};

/**
 * Écart, en degrés, entre la direction du regard du sujet et la direction de
 * la caméra vue depuis lui. Zéro : la caméra est pile en face. Cent quatre-
 * vingts : elle filme la nuque.
 */
const ecartDeFace = (sujet: Sujet, pos: readonly [number, number, number]): number => {
  const vers = Math.atan2(pos[0] - sujet.x, pos[2] - sujet.z);
  const d = Math.abs(((vers - sujet.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return (d * 180) / Math.PI;
};

test('cadrage : le visage du personnage visé tient dans l’image, quel que soit le plan', () => {
  const echecs: string[] = [];
  const deDos: string[] = [];
  for (const type of CAMERA_TYPES) {
    for (const move of CAMERA_MOVES) {
      for (const pose of POSES) {
        for (let anchor = 0; anchor < 6; anchor++) {
          for (const progress of [0, 0.5, 1]) {
            const sujet = sujetA(anchor, pose);
            const s = cadrer({
              type, target: 'hero', move, progress,
              sujet, point: [0, 1.15, 0], obstacles: [], piece: PIECE, ratio: RATIO,
            });
            const v = verifierCadrage(s, sujet, [], RATIO);
            if (!v.dansLeCadre) echecs.push(`${type}/${move}/${pose}/ancre ${anchor}/t=${progress}`);
            // Un visage dans le cadre ne sert à rien s'il est tourné : la
            // caméra doit rester dans l'arc de face du personnage.
            const ecart = ecartDeFace(sujet, s.pos);
            if (ecart > 80)
              deDos.push(`${type}/${move}/${pose}/ancre ${anchor}/t=${progress} : ${ecart.toFixed(0)}°`);
          }
        }
      }
    }
  }
  assert.deepEqual(echecs, [], `plans dont le visage sort du cadre :\n${echecs.join('\n')}`);
  assert.deepEqual(deDos, [], `plans pris de dos ou de profil :\n${deDos.join('\n')}`);
});

test('cadrage : la caméra garde toujours le recul minimal', () => {
  const trop: string[] = [];
  for (const type of CAMERA_TYPES) {
    if (type === 'top_down') continue; // vue de dessus : le recul est vertical
    for (const pose of POSES) {
      for (let anchor = 0; anchor < 6; anchor++) {
        const sujet = sujetA(anchor, pose);
        const s = cadrer({
          type, target: 'hero', move: 'static', progress: 0.5,
          sujet, point: [0, 1.15, 0], obstacles: [], piece: PIECE, ratio: RATIO,
        });
        const v = verifierCadrage(s, sujet, [], RATIO);
        // Deux centimètres de tolérance : le décalage latéral du plan peut
        // ronger le recul calculé sans que l'image en souffre.
        if (v.recul < RECUL_MIN - 0.02) trop.push(`${type}/${pose}/ancre ${anchor} : ${v.recul.toFixed(2)} m`);
      }
    }
  }
  assert.deepEqual(trop, [], `caméras trop près du sujet :\n${trop.join('\n')}`);
});

test('cadrage : la caméra ne filme pas à travers la tête d’un autre personnage', () => {
  const masques: string[] = [];
  // Le cas qui faisait mal : le héros au premier rang, un voisin de chaque
  // côté, et un personnage debout devant le tableau.
  const dispositions: [number, number[]][] = [
    [0, [1, 2]],
    [0, [1, 2, 3]],
    [3, [0, 1, 2]],
    [1, [0, 2]],
    [2, [0, 1, 3]],
  ];
  for (const type of CAMERA_TYPES) {
    for (const [cible, autres] of dispositions) {
      const sujet = sujetA(cible, 'seated');
      const obstacles = autres.map((a) => sujetA(a, a === 3 ? 'standing' : 'seated'));
      const s = cadrer({
        type, target: 'hero', move: 'static', progress: 0.5,
        sujet, point: [0, 1.15, 0], obstacles, piece: PIECE, ratio: RATIO,
      });
      const v = verifierCadrage(s, sujet, obstacles, RATIO);
      if (!v.degage) masques.push(`${type} : cible ${cible}, autres ${autres.join('+')}`);
    }
  }
  assert.deepEqual(masques, [], `plans masqués par une autre tête :\n${masques.join('\n')}`);
});

test('cadrage : en gros plan, les yeux sont au tiers supérieur et le menton reste visible', () => {
  for (const pose of ['standing', 'seated'] as const) {
    const sujet = sujetA(0, pose);
    const s = cadrer({
      type: 'close_up', target: 'hero', move: 'static', progress: 0.5,
      sujet, point: [0, 1.15, 0], obstacles: [], piece: PIECE, ratio: RATIO,
    });
    const v = verifierCadrage(s, sujet, [], RATIO);
    // Le menton doit être dans l'image avec de la marge, pas collé au bord.
    assert.ok(v.margeBas > 0.1, `menton trop bas en ${pose} (marge ${v.margeBas.toFixed(2)})`);
    assert.ok(v.margeHaut > 0.05, `crâne trop haut en ${pose} (marge ${v.margeHaut.toFixed(2)})`);
    // Et le cadre doit être serré : un « gros plan » qui laisse la moitié de
    // l'image au-dessus de la tête n'en est pas un.
    assert.ok(v.margeHaut < 0.75, `gros plan trop large en ${pose} (marge ${v.margeHaut.toFixed(2)})`);
  }
});

test('gene : une tête sur la ligne de vue est signalée, une tête derrière le sujet ne l’est pas', () => {
  const sujet = sujetDepuis([0, 0, 0], 'standing');
  const devant = sujetDepuis([0, 0, 2], 'standing');   // entre la caméra et le sujet
  const derriere = sujetDepuis([0, 0, -2], 'standing'); // au-delà du sujet
  const cam: [number, number, number] = [0, sujet.yeux, 4];
  const look: [number, number, number] = [sujet.x, sujet.yeux, sujet.z];

  assert.ok(gene(cam, look, [devant]) > 0, 'une tête interposée doit être signalée');
  assert.equal(gene(cam, look, [derriere]), 0, 'une tête derrière le sujet ne gêne pas');
  assert.ok(gene([0, sujet.yeux, 0.1], look, [sujet]) > 0, 'une caméra dans une tête doit être signalée');
});

test('tableau : un plan sur le tableau ne dépasse jamais 1,5 s', () => {
  // Une seule ligne de voix, deux plans : sans plafond, chacun durerait 3 s.
  const mots: Word[] = [
    { text: 'Le', startMs: 0, endMs: 300 },
    { text: 'cheval', startMs: 300, endMs: 6000 },
  ];
  const plan = (over: Partial<ShotSpec>): ShotSpec => ({
    shot_id: 's01',
    line: 'Le cheval',
    set: 'classroom_day',
    camera: { type: 'wide', target: 'hero', move: 'static' },
    characters: [{ ref: 'moi', pose: 'seated', expression: 'neutral', anchor: 0 }],
    extras: 0,
    board: null,
    annotations: [],
    headline: null,
    fx: null,
    ...over,
  });

  const tl = buildTimeline(
    [
      plan({
        shot_id: 's01',
        camera: { type: 'over_shoulder', target: 'board', move: 'static' },
        board: { illustration: 'un cheval', mode: 'svg' },
      }),
      plan({ shot_id: 's02' }),
    ],
    mots,
  );

  assert.equal(tl.length, 2);
  assert.ok(tl[0]!.endMs - tl[0]!.startMs <= BOARD_MAX_MS, `plan de tableau de ${tl[0]!.endMs - tl[0]!.startMs} ms`);
  // Le temps retiré va au plan suivant : pas de trou dans la bande.
  assert.equal(tl[1]!.startMs, tl[0]!.endMs);
  assert.equal(tl[tl.length - 1]!.endMs, 6000);
});

test('sous-titres : la bande du visage est connue, et laisse la place en bas', () => {
  const sujet = sujetA(0, 'standing');
  const s = cadrer({
    type: 'close_up', target: 'hero', move: 'static', progress: 0.5,
    sujet, point: [0, 1.15, 0], obstacles: [], piece: PIECE, ratio: RATIO,
  });
  const v = bandeVisage(s, sujet, RATIO);
  assert.ok(v, 'le visage doit être dans le cadre en gros plan');
  assert.ok(v!.haut >= 0 && v!.bas <= 1, `bande hors cadre : ${JSON.stringify(v)}`);
  assert.ok(v!.bas > v!.haut, 'la bande doit avoir une hauteur');
  // Un gros plan 9:16 laisse forcément de la place sous le menton : c'est là
  // que le sous-titre se pose.
  assert.ok(v!.bas < 0.9, `pas de place sous le visage (bas à ${v!.bas.toFixed(2)})`);
});
