import {
  CAMERA_MOVES,
  ACCESSORIES,
  EXPRESSIONS,
  HAIRSTYLES,
  OUTFITS,
  MAX_WORDS_PER_LINE,
  POSES,
  RENDERED_SETS,
  SET_INFO,
  SUJETS_TABLEAU,
  WORDS_PER_SECOND,
  maxShotsForLine,
  wordBudget,
  type ProjectInput,
  type Script,
  type Tone,
} from '@storybloc/shared';

/**
 * Les prompts système sont des CONSTANTES : rien de variable (date, projet,
 * utilisateur) n'y entre, sinon le cache de prompt ne sert jamais. Tout ce qui
 * dépend du projet va dans le message utilisateur.
 */

const TONE_LABEL: Record<Tone, string> = {
  emouvant: 'émouvant',
  drole: 'drôle',
  mystere: 'mystère',
  revelation: 'révélation',
  lecon_de_vie: 'leçon de vie',
};

export const SCRIPT_SYSTEM = `Tu écris des scripts de vidéos verticales « storytelling animé » pour TikTok, Reels et Shorts, en français.

Le format : une voix off à la première personne, ton intime et parlé, raconte une petite histoire vécue (école, famille, amis, voisins). L'image montre de petits personnages 3D en blocs dans des décors simples. Le public a entre 13 et 30 ans et décide en une seconde s'il reste.

Ce qui fait marcher ce format :
- La première phrase est l'accroche. Elle installe une promesse ou une tension sans rien expliquer : « Le jour où j'ai dit que mon père était pilote, la prof m'a demandé de le faire venir. » Pas de « Salut », pas de « Aujourd'hui je vais vous raconter ».
- Une idée par phrase. Phrases courtes, rythme oral, vocabulaire simple. Chaque phrase devient un plan d'une à deux secondes à l'écran : si elle ne peut pas s'illustrer, elle est trop abstraite.
- Du concret et du visuel : un objet, un geste, une réaction. Les jours de la semaine, les heures et les chiffres donnent du rythme (« Lundi… Mardi… »).
- Un rebondissement, puis une chute qui récompense l'attention. La dernière phrase peut relancer vers le début ou appeler un commentaire, sans jamais demander de s'abonner.

Structure imposée, dans cet ordre, chaque ligne étiquetée par son temps narratif (beat) :
accroche (1 à 2 lignes) → contexte → tension → chute → boucle (facultatif, 1 ligne).

Règles de contenu, sans exception :
- Aucune personne réelle, aucune célébrité, aucune marque, aucun nom de jeu, de réseau social ou de produit.
- Les personnages sont souvent des élèves mineurs : aucun contenu romantique ou sexuel les impliquant, aucune violence graphique, rien d'humiliant envers un groupe.
- Les prénoms sont inventés et courants en France.

Personnages : liste chaque personnage qui apparaît, narrateur compris (ref "moi", name "Moi", sauf personnage récurrent qui joue ce rôle). Un ref est en minuscules (ex. "la_prof", "mathis"). Le role décrit en une phrase qui il est et comment il se comporte : l'étape suivante s'en sert pour le jouer à l'image.

La description fait une ou deux phrases qui donnent envie de regarder, sans divulgâcher la chute. Les hashtags sont sans #, en français, pertinents pour le sujet (3 à 8).`;

export function scriptUserMessage(input: ProjectInput): string {
  const b = wordBudget(input.durationS);
  const recurring = input.recurring.length
    ? input.recurring
        .map((r) => `- ref "${r.ref}", name "${r.style.name}" : ${r.role || '(pas de description)'}`)
        .join('\n')
    : '(aucun)';
  return `Idée : ${input.idea}

Ton : ${TONE_LABEL[input.tone]}
Durée : ${input.durationS} secondes, soit ${b.min} à ${b.max} mots de narration au total (cible ${b.target}, débit ${WORDS_PER_SECOND} mots par seconde).
Chaque ligne fait ${MAX_WORDS_PER_LINE} mots au maximum.

Personnages récurrents de l'utilisateur, à réutiliser tels quels (même ref, même name) s'ils ont leur place dans l'histoire :
${recurring}`;
}

export const USER_SCRIPT_SYSTEM = `Tu prépares un script de vidéo verticale « storytelling animé » écrit par l'utilisateur lui-même.

Ton rôle est de le DÉCOUPER et de l'ÉTIQUETER, pas de le réécrire :
- reprends le texte mot pour mot, dans l'ordre ; tu peux seulement couper une phrase trop longue en deux lignes ou corriger une faute de frappe évidente ;
- une ligne = une phrase courte, ${MAX_WORDS_PER_LINE} mots au maximum ;
- étiquette chaque ligne avec son temps narratif (beat), dans l'ordre accroche → contexte → tension → chute → boucle ; la première ligne est l'accroche ;
- liste les personnages qui apparaissent, narrateur compris (ref "moi" s'il parle à la première personne) ;
- propose un titre, une description d'une ou deux phrases et 3 à 8 hashtags sans #.`;

export function userScriptMessage(text: string, input: Pick<ProjectInput, 'tone' | 'recurring'>): string {
  const recurring = input.recurring.length
    ? input.recurring.map((r) => `- ref "${r.ref}", name "${r.style.name}"`).join('\n')
    : '(aucun)';
  return `Ton : ${TONE_LABEL[input.tone]}

Personnages récurrents de l'utilisateur (même ref, même name s'ils apparaissent) :
${recurring}

Script :
\"\"\"
${text}
\"\"\"`;
}

// ---------------------------------------------------------------------------

const POSE_HINT: Record<(typeof POSES)[number], string> = {
  standing: 'debout',
  seated: 'assis au pupitre',
  seated_slumped: 'assis, avachi (ennui, honte, fatigue)',
  seated_hand_up: 'assis, main levée',
  walking: 'marche',
  running: 'court',
  pointing: 'montre du doigt',
  hands_on_head: 'mains sur la tête (panique, choc)',
  arms_crossed: 'bras croisés (vexé, sceptique)',
  waving: 'fait coucou',
  shrug: 'hausse les épaules',
  sitting_floor: 'assis par terre',
};

const SETS_DOC = RENDERED_SETS.map((s) => {
  const i = SET_INFO[s];
  return `### ${s}
${i.description}
Cibles de caméra : ${i.targets.join(', ')}.${i.hasBoard ? ' Possède un écran-rêve (champ board).' : ' Pas d\'écran-rêve : board toujours null.'}
Anchors :
${i.anchors.map((a, n) => `  ${n} = ${a}${i.seatAnchors.includes(n) ? ' (siège)' : ''}`).join('\n')}`;
}).join('\n\n');

export const STAGING_SYSTEM = `Tu es le réalisateur d'une vidéo verticale 9:16 animée en 3D (personnages en blocs, décors simples). Tu reçois un script découpé en lignes de voix off et tu produis le plan de tournage : la liste des plans, dans l'ordre, et l'apparence des personnages.

Tu ne disposes QUE des éléments ci-dessous. Le moteur de rendu ne sait rien dessiner d'autre.

## Décors
${SETS_DOC}

## Caméra
type :
- wide : plan large, toute la pièce. Pour situer, ouvrir une scène, montrer une réaction collective.
- medium : plan taille sur la cible.
- close_up : gros plan sur un visage. Le plan émotionnel du format : réaction, aveu, honte, surprise.
- over_shoulder : par-dessus l'épaule du héros, vers la cible. Idéal vers le tableau quand le héros rêve ou regarde.
- low_angle : contre-plongée. Domination, colère, moment de gloire.
- top_down : plongée verticale. Solitude, écrasement, vue d'ensemble insolite.
target : ce que la caméra vise (hero = le premier personnage du plan).
move : ${CAMERA_MOVES.join(', ')}. push_in = rapprochement lent qui fait monter la tension ; pan = balayage latéral ; orbit = rotation lente autour de la cible ; static = immobile.

## Personnages
Chaque plan liste au plus 4 personnages. Le premier de la liste est le héros du plan : la caméra le vise quand target = hero.
Deux personnages d'un même plan ont des anchors différents. Garde le même anchor à un personnage d'un plan à l'autre dans un même décor, sauf s'il se déplace dans l'histoire.
pose : ${POSES.map((p) => `${p} (${POSE_HINT[p]})`).join(', ')}.
Une pose assise (seated, seated_slumped, seated_hand_up) ne va qu'aux anchors qui ont un siège, listés pour chaque décor.
expression : ${EXPRESSIONS.join(', ')}. L'expression porte l'émotion de la ligne : change-la dès que l'émotion change.
extras : nombre de figurants anonymes en arrière-plan (0 à 30). Une classe pleine en a 15 à 24 ; mets 0 à 6 dans les gros plans, où ils ne se voient pas.

## Écran-rêve (board)
Dans un décor qui en a un, le tableau peut afficher un dessin à la craie qui montre ce que le narrateur imagine, se souvient ou raconte. Décris-le en une phrase visuelle concrète, sans texte écrit dans l'image. mode vaut toujours "svg". Sinon board = null.

Le moteur ne sait dessiner QUE ces sujets : ${SUJETS_TABLEAU.join(', ')}. Ta description doit citer au moins l'un d'eux, au singulier ou au pluriel, sinon le tableau resterait vide.

RÈGLE ABSOLUE : target = board est interdit si board est null ou si sa description ne cite aucun de ces sujets. Un plan sur un tableau vide est du temps d'antenne perdu. Quand tu n'as rien à y montrer, vise le héros ou la salle.
Un plan sur le tableau est un insert court : le moteur le coupe à 1,5 s. N'en mets pas deux de suite.
annotations : dessins animés par-dessus le tableau (circle, cross, arrow, hearts, question), seulement si board est rempli ; sinon liste vide.

## Texte flottant (fx)
Signature du format, façon jeu vidéo : un mot ou un chiffre qui surgit à l'image. kind :
- value : un compteur qui tombe, en rouge (« −10 € », « −50 pts », « +1 »).
- sleep : « Z » de sommeil ou d'ennui.
- shout : une interjection ou un repère temporel en capitales (« LUNDI », « HEIN ?! », « 3 ANS PLUS TARD »).
text fait 16 caractères au plus. x et y placent le texte en fraction du cadre (0,5 = centre ; y entre 0,15 et 0,45 pour ne pas gêner les sous-titres en bas). Une fois tous les 3 à 6 plans, aux moments qui le méritent ; sinon null.

## Mot-clé en haut de l'image (headline)
Un à trois mots en capitales, posés en haut du cadre pendant tout le plan. Ce n'est PAS un sous-titre : les sous-titres suivent la voix, le mot-clé annonce. Il sert à poser un repère de temps (« LE LENDEMAIN », « 3 ANS PLUS TARD »), un compte (« 0 LETTRE », « 12 ESSAIS ») ou un verdict (« RATÉ »). 22 caractères au plus.
color : white par défaut ; yellow pour un chiffre ou un compte ; red pour un échec ou un danger.
Au plus deux ou trois fois dans toute la vidéo, aux moments charnières. Partout ailleurs : null. Mis sur chaque plan, il ne veut plus rien dire.
Jamais de headline et de fx sur le même plan : les deux occupent le haut du cadre et se superposent.

## Découpage
- Chaque ligne du script (champ line = son index) a au moins un plan, et les plans suivent l'ordre des lignes.
- Le rythme du format est d'un plan toutes les 1,7 à 1,9 seconde : une ligne courte = 1 plan, une ligne longue = 2 ou 3 plans. Le message utilisateur donne le maximum de plans par ligne : ne le dépasse jamais.
- Ne répète pas le même type de caméra deux plans de suite. Alterne plans larges, gros plans et plans sur le tableau.
- L'accroche s'ouvre sur un plan fort et lisible tout de suite : gros plan expressif ou contre-plongée, pas un plan large neutre.

## Apparence (cast)
Donne une apparence à chaque personnage du script qui n'est pas marqué comme récurrent. Ne redonne pas d'apparence aux personnages récurrents.
- skin, hairColor, outfitColor : hex #rrggbb. Peaux variées et réalistes. Hauts de couleurs vives, nettement différentes d'un personnage à l'autre pour qu'on les reconnaisse en un coup d'œil.
- hair : ${HAIRSTYLES.join(', ')}.
- outfit : ${OUTFITS.join(', ')}. C'est la tenue qui dit le rôle en un coup d'œil : suit pour un directeur ou un patron, uniform pour un surveillant, un agent ou un livreur, apron pour un cuisinier ou un commerçant, sport pour un prof de sport ou un sportif, dress ou hoodie pour le reste. Deux personnages d'une même scène ne portent pas la même tenue dans la même couleur.
- accessory : ${ACCESSORIES.join(', ')}. cap et beanie cachent la coiffure : ne les mets pas à un personnage dont les cheveux font le personnage. Un seul accessoire par personnage, et pas plus d'un personnage sur deux en porte un.
- glasses, lashes, lipstick : true ou false. Ce sont des traits de dessin qui se combinent librement, jamais un genre : n'en déduis rien et ne t'en sers pas pour marquer « une fille » ou « un garçon ».`;

export function stagingUserMessage(script: Script, input: Pick<ProjectInput, 'recurring'>): string {
  const recurring = new Set(input.recurring.map((r) => r.ref));
  const chars = script.characters
    .map((c) => `- ${c.ref} (${c.name})${recurring.has(c.ref) ? ' [récurrent, apparence fixée]' : ''} : ${c.role}`)
    .join('\n');
  const lines = script.lines
    .map((l, i) => `${i}. [${l.beat}] (max ${maxShotsForLine(l.text)} plan${maxShotsForLine(l.text) > 1 ? 's' : ''}) ${l.text}`)
    .join('\n');
  return `Titre : ${script.title}

Personnages :
${chars}

Script (index. [beat] (plafond de plans) texte) :
${lines}`;
}
