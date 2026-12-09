/**
 * Largeur et hauteur d'une image, lues dans ses premiers octets.
 *
 * POURQUOI PAS UNE BIBLIOTHÈQUE. Il s'agit de lire deux nombres dans un
 * en-tête, pour trois formats. Une dépendance de plus dans le bundle serveur,
 * à mettre à jour et à auditer, pour quatre-vingts lignes de lecture d'octets,
 * n'est pas un bon échange.
 *
 * POURQUOI LE VÉRIFIER. Le catalogue affiche ses vignettes en 3:4. Une image
 * carrée ou paysage acceptée en silence déforme la grille entière, et on ne
 * s'en aperçoit qu'une fois les douze déposées. Refuser au dépôt coûte une
 * seconde ; refaire les images coûte une soirée.
 *
 * Renvoie null si le format n'est pas reconnu — à l'appelant de décider ce
 * qu'il en fait. Ici, on refuse : un fichier dont on ne sait pas lire
 * l'en-tête n'est probablement pas l'image qu'on croit.
 */
export interface Dimensions {
  largeur: number;
  hauteur: number;
  format: 'png' | 'jpeg' | 'webp';
}

export function dimensions(buf: Uint8Array): Dimensions | null {
  return png(buf) ?? jpeg(buf) ?? webp(buf);
}

const u32 = (b: Uint8Array, i: number) => ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;
const u16 = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const u32le = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

/** PNG : signature de 8 octets, puis le bloc IHDR qui commence par w et h. */
function png(b: Uint8Array): Dimensions | null {
  if (b.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((v, i) => b[i] === v)) return null;
  if (ascii(b, 12, 4) !== 'IHDR') return null;
  return { largeur: u32(b, 16), hauteur: u32(b, 20), format: 'png' };
}

/**
 * JPEG : une suite de segments. On avance de segment en segment jusqu'au
 * « start of frame », qui porte les dimensions. Les SOF 4, 8 et 12 sont
 * exclus : ce ne sont pas des trames mais des tables (DHT, JPG, DAC).
 */
function jpeg(b: Uint8Array): Dimensions | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marqueur = b[i + 1]!;
    /* Octets de remplissage : la norme autorise des 0xFF consécutifs. */
    if (marqueur === 0xff) {
      i += 1;
      continue;
    }
    const taille = u16(b, i + 2);
    if (taille < 2) return null;
    const sof = marqueur >= 0xc0 && marqueur <= 0xcf && marqueur !== 0xc4 && marqueur !== 0xc8 && marqueur !== 0xcc;
    if (sof) return { largeur: u16(b, i + 7), hauteur: u16(b, i + 5), format: 'jpeg' };
    i += 2 + taille;
  }
  return null;
}

/** WebP : conteneur RIFF, trois variantes de bloc (VP8 , VP8L, VP8X). */
function webp(b: Uint8Array): Dimensions | null {
  if (b.length < 30 || ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  const bloc = ascii(b, 12, 4);
  if (bloc === 'VP8 ') {
    /* Trame clé VP8 : code de départ 0x9d012a, puis w et h sur 14 bits. */
    if (ascii(b, 23, 3) !== '\x9d\x01\x2a') return null;
    return { largeur: (b[26]! | (b[27]! << 8)) & 0x3fff, hauteur: (b[28]! | (b[29]! << 8)) & 0x3fff, format: 'webp' };
  }
  if (bloc === 'VP8L') {
    const bits = u32le(b, 21);
    return { largeur: (bits & 0x3fff) + 1, hauteur: ((bits >> 14) & 0x3fff) + 1, format: 'webp' };
  }
  if (bloc === 'VP8X') {
    /* Dimensions sur 24 bits, moins un, en petit-boutiste. */
    const l = (b[24]! | (b[25]! << 8) | (b[26]! << 16)) + 1;
    const h = (b[27]! | (b[28]! << 8) | (b[29]! << 16)) + 1;
    return { largeur: l, hauteur: h, format: 'webp' };
  }
  return null;
}
