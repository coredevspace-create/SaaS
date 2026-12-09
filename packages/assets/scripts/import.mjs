/**
 * Import d'un pack d'assets 3D sous licence (Synty POLYGON ou équivalent)
 * dans le moteur de rendu.
 *
 *   node packages/assets/scripts/import.mjs <dossier-source> --pack <nom> [--atlas <texture.png>]
 *
 * Entrée : des fichiers .glb ou .gltf (voir plus bas pour le FBX).
 * Sortie :
 *   packages/renderer/public/models/<pack>/<asset>.glb   — compressé Draco
 *   packages/assets/catalog/<pack>.json                  — un enregistrement par asset
 *
 * Le catalogue porte, pour chaque asset, ses dimensions réelles en mètres. C'est
 * ce qui permettra de composer les décors sans les ouvrir un par un, et de
 * déclarer le volume de prise de vue de chaque décor (voir CameraRig.tsx : un
 * décor sans bornes produit une caméra hors de la pièce).
 *
 * FBX : les packs Synty sont livrés en FBX. La conversion FBX → glTF passe par
 * FBX2glTF (paquet npm `fbx2gltf`) ou par Blender ; elle n'est pas faite ici.
 * Une fois les .glb obtenus, ce script fait le reste.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, getBounds, prune, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = dirname(fileURLToPath(import.meta.url));
const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pack: { type: 'string' },
    atlas: { type: 'string' },
    out: { type: 'string', default: join(HERE, '../../renderer/public/models') },
  },
});
const src = positionals[0];
if (!src || !o.pack || !/^[a-z0-9_]+$/.test(o.pack)) {
  console.error('usage : import.mjs <dossier-source> --pack <nom_en_minuscules> [--atlas texture.png]');
  process.exit(1);
}

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const files = readdirSync(resolve(src))
  .filter((f) => ['.glb', '.gltf'].includes(extname(f).toLowerCase()))
  .sort();
const fbx = readdirSync(resolve(src)).filter((f) => extname(f).toLowerCase() === '.fbx');
if (!files.length) {
  console.error(fbx.length ? `${fbx.length} FBX trouvés mais aucun glTF : convertis-les d'abord (voir l'en-tête du script).` : 'aucun .glb/.gltf trouvé');
  process.exit(1);
}

const outDir = join(resolve(o.out), o.pack);
mkdirSync(outDir, { recursive: true });

/**
 * Les noms Synty suivent une convention (SM_Prop_Desk_01, SM_Bld_Wall_02,
 * SM_Env_Tree_03, SM_Veh_Car_01, SM_Chr_…) : on en tire une catégorie.
 */
const CATEGORY = { prop: 'prop', bld: 'building', env: 'environment', veh: 'vehicle', chr: 'character', wep: 'weapon', item: 'prop', fx: 'fx' };
const categoryOf = (name) => CATEGORY[name.replace(/^sm_/i, '').split('_')[0]?.toLowerCase()] ?? 'other';
const idOf = (name) => name.replace(/^SM_/i, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();

const catalog = [];
let atlas = null;
if (o.atlas) atlas = { data: new Uint8Array(readFileSync(resolve(o.atlas))), name: basename(o.atlas) };

for (const f of files) {
  const doc = await io.read(join(resolve(src), f));
  const root = doc.getRoot();

  // Synty : tout le pack partage UNE texture atlas. Le FBX la référence souvent
  // par un chemin absolu de la machine de l'artiste, perdu à la conversion. On
  // la ré-attache à tous les matériaux — un seul matériau, une seule texture
  // pour tout un décor.
  if (atlas) {
    const tex = doc.createTexture(atlas.name).setImage(atlas.data).setMimeType('image/png').setURI(atlas.name);
    for (const m of root.listMaterials()) m.setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]);
  }

  await doc.transform(dedup(), prune(), weld(), draco());

  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const { min, max } = getBounds(scene);
  const size = max.map((v, i) => +(v - min[i]).toFixed(3));
  let triangles = 0;
  for (const mesh of root.listMeshes())
    for (const p of mesh.listPrimitives()) {
      const idx = p.getIndices();
      triangles += Math.round((idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3);
    }

  const name = basename(f, extname(f));
  const id = idOf(name);
  const out = join(outDir, `${id}.glb`);
  writeFileSync(out, await io.writeBinary(doc));

  const warnings = [];
  // FBX Synty en centimètres mal convertis : un tabouret de 45 m.
  if (Math.max(...size) > 60) warnings.push('taille > 60 m : unité probablement en centimètres, à réduire d\'un facteur 100');
  if (min[1] < -0.05 || min[1] > 0.05) warnings.push(`base à y = ${min[1].toFixed(2)} m : l'origine n'est pas au sol`);

  catalog.push({
    id,
    source: f,
    file: `models/${o.pack}/${id}.glb`,
    category: categoryOf(name),
    size_m: { x: size[0], y: size[1], z: size[2] },
    bounds: { min: min.map((v) => +v.toFixed(3)), max: max.map((v) => +v.toFixed(3)) },
    triangles,
    bytes: statSync(out).size,
    ...(warnings.length ? { warnings } : {}),
  });
  console.log(`${id.padEnd(36)} ${String(triangles).padStart(6)} tri  ${(statSync(out).size / 1024).toFixed(0).padStart(5)} Ko  ${size.join(' × ')} m${warnings.length ? '  ⚠ ' + warnings.join(' ; ') : ''}`);
}

const catalogPath = join(HERE, '../catalog', `${o.pack}.json`);
writeFileSync(catalogPath, JSON.stringify({ pack: o.pack, generatedFrom: basename(resolve(src)), assets: catalog }, null, 2) + '\n');
console.log(`\n${catalog.length} assets → ${outDir}\ncatalogue → ${catalogPath}`);
