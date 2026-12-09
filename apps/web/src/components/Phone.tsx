/* Mockup de téléphone jouant une vidéo d'exemple en boucle.
   La vidéo est le rendu réel du moteur, pas une maquette. */
export function Phone({ src, poster, className = '' }: { src: string; poster?: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="relative mx-auto w-[260px] rounded-[38px] border-[10px] border-[#161823] bg-[#161823] shadow-[0_2px_4px_rgb(22_24_35/0.06),0_28px_70px_rgb(22_24_35/0.22)] sm:w-[292px]">
        <div className="absolute left-1/2 top-[6px] z-10 h-[22px] w-[82px] -translate-x-1/2 rounded-full bg-[#161823]" />
        <video
          className="block aspect-[9/16] w-full rounded-[28px] object-cover"
          src={src}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="Exemple de vidéo générée par Storybloc"
        />
      </div>
    </div>
  );
}
