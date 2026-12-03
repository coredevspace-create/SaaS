import { cn } from '@/lib/utils';

/**
 * Châssis d'ordinateur façon Mac, en CSS pur. Aucun logo, aucune marque :
 * ce sont les proportions, l'aluminium et la finesse des bordures qui portent
 * l'évocation.
 *
 * Deux modèles :
 *  - `imac`  : écran posé sur un menton aluminium et un pied en lame inclinée ;
 *  - `book`  : portable ouvert, encoche caméra et base plus large que l'écran.
 *
 * `model="auto"` affiche le portable en dessous de 640 px et le tout-en-un
 * au-dessus — le portable est plus large que haut pour un encombrement donné,
 * donc plus lisible sur un téléphone. Le basculement se fait en CSS et non en
 * JavaScript : les enfants ne sont rendus QU'UNE FOIS, seuls les décors
 * changent. Dupliquer le contenu dupliquerait la balise <video> de la VSL et
 * son état de lecture.
 */
export function MacFrame({
  children,
  model = 'auto',
  aspect = 'aspect-video',
  className,
}: {
  children: React.ReactNode;
  model?: 'auto' | 'imac' | 'book';
  /** Format de la dalle. 16/9 par défaut ; la capture de l'éditeur est en 16/10. */
  aspect?: string;
  className?: string;
}) {
  const showBook = model === 'book' ? '' : model === 'imac' ? 'hidden' : 'sm:hidden';
  const showImac = model === 'imac' ? '' : model === 'book' ? 'hidden' : 'hidden sm:block';

  return (
    <div className={cn('mx-auto w-full', className)}>
      {/* Bloc écran — commun aux deux modèles. */}
      <div className="relative">
        {/* Coque : liseré clair sur l'arête, puis le noir profond de la lunette. */}
        <div className="rounded-[16px] bg-[linear-gradient(180deg,#5a5c62,#2a2b2f_14%,#1b1c1f)] p-px shadow-[0_34px_80px_-34px_rgb(0_0_0/0.95)]">
          <div className="rounded-[15px] bg-[#0c0c0e] p-[7px] sm:p-[9px]">
            <div className={cn('relative overflow-hidden rounded-[8px] bg-black', aspect)}>
              {children}
              {/* Reflet de dalle : une diagonale très douce, pas un éclat. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,rgba(255,255,255,0.08)_0%,rgba(255,255,255,0.02)_26%,transparent_46%)]"
              />
            </div>
          </div>
        </div>

        {/* Encoche caméra du portable : elle descend DANS la lunette haute. */}
        <div aria-hidden className={cn('absolute top-0 left-1/2 -translate-x-1/2', showBook)}>
          <div className="h-[7px] w-[74px] rounded-b-[6px] bg-[#0c0c0e]" />
        </div>
      </div>

      {/* ---- Tout-en-un : menton aluminium, puis pied en lame. ---- */}
      <div aria-hidden className={showImac}>
        {/* Menton : l'aluminium s'éclaire vers le haut, là où il capte la dalle. */}
        <div className="mx-auto h-[46px] w-[calc(100%-2px)] rounded-b-[14px] bg-[linear-gradient(180deg,#e6e7eb,#c9cbd0_42%,#aeb0b6)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]" />
        {/* Lame du pied : plus étroite en bas, très légèrement inclinée. */}
        <div
          className="mx-auto h-[72px] w-[108px] bg-[linear-gradient(90deg,#8f9197,#dcdde1_30%,#bdbfc4_62%,#8a8c92)]"
          style={{ clipPath: 'polygon(26% 0, 74% 0, 100% 100%, 0 100%)' }}
        />
        {/* Socle. */}
        <div className="mx-auto h-[6px] w-[196px] rounded-[3px] bg-[linear-gradient(180deg,#cdcfd4,#8e9096)]" />
        {/* Lumière au sol : une ombre noire ne se verrait pas sur une page noire,
            c'est donc une flaque claire très faible qui pose l'objet. */}
        <div className="mx-auto mt-1 h-10 w-[340px] max-w-full rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.055),transparent_70%)] blur-[6px]" />
      </div>

      {/* ---- Portable : base plus large que l'écran, encoche d'ouverture. ---- */}
      <div aria-hidden className={cn('relative', showBook)}>
        {/* Charnière : une ligne sombre entre l'écran et la base. */}
        <div className="mx-auto h-[5px] w-[94%] rounded-b-[3px] bg-[linear-gradient(180deg,#303136,#191a1d)]" />
        {/* Base : elle déborde de l'écran des deux côtés. */}
        <div className="relative mx-auto h-[13px] w-[106%] max-w-none -translate-x-[3%] rounded-b-[10px] bg-[linear-gradient(180deg,#dcdde1,#b4b6bc_55%,#8e9096)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_16px_26px_-18px_rgb(0_0_0/0.95)]">
          {/* Encoche d'ouverture, au centre du bord avant. */}
          <div className="absolute bottom-0 left-1/2 h-[7px] w-[84px] -translate-x-1/2 rounded-t-[7px] bg-[linear-gradient(180deg,#8e9096,#b4b6bc)]" />
        </div>
        <div className="mx-auto mt-1 h-8 w-[300px] max-w-full rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.05),transparent_70%)] blur-[6px]" />
      </div>
    </div>
  );
}
