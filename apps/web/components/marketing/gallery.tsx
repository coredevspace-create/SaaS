import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Carousel, type Carte } from './carousel';
import { EXAMPLES_PUBLIES, viewsCheckedLabel, type Example } from '@/lib/marketing';
import { fr } from '@/messages/fr';

/**
 * Les vidéos publiées, présentées dans des téléphones.
 *
 * Chaque carte porte le lien public : le visiteur vérifie lui-même le compte
 * et le nombre de vues. C'est la raison pour laquelle les chiffres affichés
 * sont des relevés datés et non des estimations — un chiffre faux serait
 * démenti par le bouton situé juste en dessous.
 *
 * Ce composant ne fait que RÉSOUDRE les fichiers, sur le serveur : un fichier
 * n'est référencé que s'il existe vraiment, sinon la carte dégrade proprement
 * au lieu d'afficher une image ou une vidéo cassée. La mécanique du rail est
 * dans carousel.tsx, côté client.
 */
const asset = (path: string) => (existsSync(join(process.cwd(), 'public', path)) ? path : null);

const enCarte = (e: Example): Carte => ({
  id: e.id,
  title: e.title,
  handle: e.handle,
  url: e.url,
  views: e.views,
  likes: e.likes,
  comments: e.comments,
  saves: e.saves,
  shares: e.shares,
  caption: e.caption,
  sound: e.sound,
  poster: e.poster ?? asset(`/examples/tiktok/${e.id}.jpg`),
  preview: asset(`/examples/tiktok/${e.id}.mp4`),
});

export function GalleryRail() {
  // La phrase sous la rangée suit l'état réel : « chaque vidéo est publique »
  // n'est vrai que si aucune carte n'est encore en attente de son lien.
  const toutesVerifiables = EXAMPLES_PUBLIES.every((e) => e.url);
  return (
    <Carousel
      cartes={EXAMPLES_PUBLIES.map(enCarte)}
      checked={viewsCheckedLabel()}
      hint={toutesVerifiables ? fr.gallery.hint : fr.gallery.hintPartiel}
    />
  );
}
