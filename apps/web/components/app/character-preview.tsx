import type { CharacterStyle } from '@storybloc/shared';

/**
 * Aperçu 2D d'un personnage en blocs, aux couleurs choisies.
 *
 * TODO : aperçu 3D. Le personnage du moteur (packages/renderer/src/scene/
 * Character.tsx) vit dans un canvas React Three Fiber piloté par Remotion
 * (pose et progression liées au temps de la composition) ; le réutiliser ici
 * demande un petit canvas R3F autonome et Three.js dans le bundle de l'app.
 */
export function CharacterPreview({ style, className }: { style: Omit<CharacterStyle, 'name'>; className?: string }) {
  const { skin, hair, hairColor, outfitColor, glasses } = style;
  const hairShape: Record<string, React.ReactNode> = {
    short: <rect x="28" y="14" width="64" height="16" rx="5" fill={hairColor} />,
    buzz: <rect x="30" y="16" width="60" height="8" rx="4" fill={hairColor} />,
    bob: (
      <>
        <rect x="24" y="14" width="72" height="18" rx="6" fill={hairColor} />
        <rect x="24" y="26" width="12" height="36" rx="4" fill={hairColor} />
        <rect x="84" y="26" width="12" height="36" rx="4" fill={hairColor} />
      </>
    ),
    ponytail: (
      <>
        <rect x="28" y="14" width="64" height="16" rx="5" fill={hairColor} />
        <rect x="88" y="22" width="14" height="30" rx="6" fill={hairColor} />
      </>
    ),
    curly: (
      <g fill={hairColor}>
        {[30, 44, 58, 72, 86].map((x) => (
          <circle key={x} cx={x} cy="22" r="10" />
        ))}
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 120 170" role="img" aria-label="Aperçu du personnage" className={className}>
      <ellipse cx="60" cy="164" rx="34" ry="4" fill="rgb(0 0 0 / 0.12)" />
      {/* jambes */}
      <rect x="40" y="122" width="18" height="38" rx="4" fill="#3b4258" />
      <rect x="62" y="122" width="18" height="38" rx="4" fill="#3b4258" />
      {/* bras */}
      <rect x="18" y="80" width="16" height="42" rx="5" fill={outfitColor} />
      <rect x="86" y="80" width="16" height="42" rx="5" fill={outfitColor} />
      <rect x="19" y="118" width="14" height="10" rx="4" fill={skin} />
      <rect x="87" y="118" width="14" height="10" rx="4" fill={skin} />
      {/* torse */}
      <rect x="32" y="76" width="56" height="50" rx="8" fill={outfitColor} />
      {/* tête */}
      <rect x="28" y="20" width="64" height="58" rx="10" fill={skin} />
      {hairShape[hair] ?? hairShape.short}
      <rect x="44" y="42" width="7" height="11" rx="3.5" fill="#161823" />
      <rect x="69" y="42" width="7" height="11" rx="3.5" fill="#161823" />
      <path d="M50 62c6 4 14 4 20 0" stroke="#161823" strokeWidth="3" strokeLinecap="round" fill="none" />
      {glasses && (
        <g stroke="#161823" strokeWidth="2.5" fill="none">
          <rect x="38" y="38" width="19" height="17" rx="4" />
          <rect x="63" y="38" width="19" height="17" rx="4" />
          <path d="M57 46h6" />
        </g>
      )}
    </svg>
  );
}
