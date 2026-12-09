/**
 * Fabrique une archive ZIP valide, pour les tests seulement.
 *
 * Écrire le ZIP plutôt que d'en committer un : les fixtures restent lisibles
 * en texte, et on vérifie les deux méthodes de compression (stockée et
 * deflate) telles que TikTok les produit.
 */
import { crc32, deflateRawSync } from 'node:zlib';

const u16 = (n: number) => new Uint8Array([n & 0xff, (n >> 8) & 0xff]);
const u32 = (n: number) => new Uint8Array([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff]);

export function construireZip(fichiers: { nom: string; contenu: string; deflate?: boolean }[]): Uint8Array {
  const morceaux: Uint8Array[] = [];
  const centraux: Uint8Array[] = [];
  let offset = 0;

  for (const f of fichiers) {
    const nom = new TextEncoder().encode(f.nom);
    const clair = new TextEncoder().encode(f.contenu);
    const compresse = f.deflate ? new Uint8Array(deflateRawSync(clair)) : clair;
    const methode = f.deflate ? 8 : 0;
    const somme = crc32(clair);

    const local = concat([
      u32(0x04034b50), u16(20), u16(0), u16(methode), u16(0), u16(0),
      u32(somme), u32(compresse.length), u32(clair.length), u16(nom.length), u16(0), nom,
    ]);
    morceaux.push(local, compresse);

    centraux.push(concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(methode), u16(0), u16(0),
      u32(somme), u32(compresse.length), u32(clair.length),
      u16(nom.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nom,
    ]));
    offset += local.length + compresse.length;
  }

  const central = concat(centraux);
  return concat([
    ...morceaux, central,
    u32(0x06054b50), u16(0), u16(0), u16(fichiers.length), u16(fichiers.length),
    u32(central.length), u32(offset), u16(0),
  ]);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
}
