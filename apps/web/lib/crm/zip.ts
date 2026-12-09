/**
 * Lecture d'une archive ZIP, juste ce qu'il faut pour l'export TikTok.
 *
 * Pourquoi pas une bibliothèque : il s'agit de lire le répertoire central et
 * de décompresser UNE entrée. `DecompressionStream('deflate-raw')` fait le
 * travail, dans le navigateur comme dans Node ; ajouter une dépendance pour
 * cent lignes de lecture d'en-têtes ne se justifie pas, et ce fichier tourne
 * dans le navigateur, où chaque kilo-octet compte.
 *
 * Ce qui est géré : « stocké » (0) et « deflate » (8), les descripteurs de
 * données (les tailles sont lues dans le répertoire central, qui les a
 * toujours), et le format Zip64 — un export TikTok complet dépasse volontiers
 * les 4 Go.
 */

const SIG_EOCD = 0x06054b50;
const SIG_EOCD64 = 0x06064b50;
const SIG_LOC64 = 0x07064b50;
const SIG_CD = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

export interface EntreeZip {
  nom: string;
  taille: number;
  /** Décompresse cette entrée. Rien n'est décompressé avant l'appel. */
  lire(): Promise<Uint8Array>;
}

class Erreur extends Error {}

/** Liste les entrées d'une archive, sans rien décompresser. */
export function lireZip(data: Uint8Array): EntreeZip[] {
  const vue = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const fin = trouverEocd(data, vue);
  const entrees: EntreeZip[] = [];

  let p = fin.cdOffset;
  for (let i = 0; i < fin.nombre; i++) {
    if (p + 46 > data.byteLength || vue.getUint32(p, true) !== SIG_CD) {
      // Répertoire tronqué : on rend ce qu'on a su lire plutôt que rien.
      break;
    }
    const methode = vue.getUint16(p + 10, true);
    const nomLen = vue.getUint16(p + 28, true);
    const extraLen = vue.getUint16(p + 30, true);
    const commentLen = vue.getUint16(p + 32, true);
    let compressee = vue.getUint32(p + 20, true);
    let decompressee = vue.getUint32(p + 24, true);
    let offsetLocal = vue.getUint32(p + 42, true);
    const nom = new TextDecoder().decode(data.subarray(p + 46, p + 46 + nomLen));

    // Zip64 : les valeurs à 0xFFFFFFFF sont rangées dans le champ « extra ».
    if (compressee === 0xffffffff || decompressee === 0xffffffff || offsetLocal === 0xffffffff) {
      let e = p + 46 + nomLen;
      const finExtra = e + extraLen;
      while (e + 4 <= finExtra) {
        const id = vue.getUint16(e, true);
        const taille = vue.getUint16(e + 2, true);
        if (id === 0x0001) {
          let q = e + 4;
          if (decompressee === 0xffffffff) { decompressee = Number(vue.getBigUint64(q, true)); q += 8; }
          if (compressee === 0xffffffff) { compressee = Number(vue.getBigUint64(q, true)); q += 8; }
          if (offsetLocal === 0xffffffff) { offsetLocal = Number(vue.getBigUint64(q, true)); }
          break;
        }
        e += 4 + taille;
      }
    }

    const debutCd = p;
    entrees.push({
      nom,
      taille: decompressee,
      lire: () => extraire(data, vue, offsetLocal, compressee, methode, nom),
    });
    p = debutCd + 46 + nomLen + extraLen + commentLen;
  }

  if (entrees.length === 0) throw new Erreur('archive illisible');
  return entrees;
}

function trouverEocd(data: Uint8Array, vue: DataView) {
  // Le commentaire final fait au plus 65 535 octets : au-delà, ce n'est pas
  // une archive ZIP.
  const min = Math.max(0, data.byteLength - 65_557);
  let eocd = -1;
  for (let i = data.byteLength - 22; i >= min; i--) {
    if (vue.getUint32(i, true) === SIG_EOCD) { eocd = i; break; }
  }
  if (eocd < 0) throw new Erreur('ce fichier n’est pas une archive ZIP');

  let nombre = vue.getUint16(eocd + 10, true);
  let cdOffset = vue.getUint32(eocd + 16, true);

  if (nombre === 0xffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && vue.getUint32(loc, true) === SIG_LOC64) {
      const o = Number(vue.getBigUint64(loc + 8, true));
      if (o >= 0 && o + 56 <= data.byteLength && vue.getUint32(o, true) === SIG_EOCD64) {
        nombre = Number(vue.getBigUint64(o + 32, true));
        cdOffset = Number(vue.getBigUint64(o + 48, true));
      }
    }
  }
  if (cdOffset < 0 || cdOffset >= data.byteLength) throw new Erreur('archive illisible');
  return { nombre, cdOffset };
}

async function extraire(
  data: Uint8Array,
  vue: DataView,
  offsetLocal: number,
  compressee: number,
  methode: number,
  nom: string,
): Promise<Uint8Array> {
  if (offsetLocal + 30 > data.byteLength || vue.getUint32(offsetLocal, true) !== SIG_LOCAL) {
    throw new Erreur(`entrée « ${nom} » introuvable dans l’archive`);
  }
  const nomLen = vue.getUint16(offsetLocal + 26, true);
  const extraLen = vue.getUint16(offsetLocal + 28, true);
  const debut = offsetLocal + 30 + nomLen + extraLen;
  const brut = data.subarray(debut, debut + compressee);

  if (methode === 0) return brut;
  if (methode !== 8) throw new Erreur(`compression non gérée (méthode ${methode}) pour « ${nom} »`);

  const flux = new Blob([brut as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}
