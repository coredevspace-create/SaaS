import type { CharacterStyle } from '@storybloc/shared';

/**
 * Aperçu 2D d'un personnage en blocs, aux couleurs choisies.
 *
 * Il sert à une chose : vérifier, dans l'administration, que les réglages
 * saisis correspondent à l'illustration posée à côté. Il doit donc montrer
 * TOUT ce que le moteur dessine — coiffure, tenue, accessoire, cils, rouge à
 * lèvres — sinon on règle à l'aveugle. Il reste une silhouette simplifiée :
 * les volumes, les manches et les ombres sont l'affaire de la 3D.
 *
 * TODO : aperçu 3D. Le personnage du moteur (packages/renderer/src/scene/
 * Character.tsx) vit dans un canvas React Three Fiber piloté par Remotion
 * (pose et progression liées au temps de la composition) ; le réutiliser ici
 * demande un petit canvas R3F autonome et Three.js dans le bundle de l'app.
 */

/** Assombrit une couleur hex, pour une seconde teinte (mèche, revers, pli). */
function sombre(hex: string, k = 0.78): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Éclaircit une couleur hex, pour une cravate sur une veste sombre. */
function clair(hex: string, k = 0.34): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function CharacterPreview({ style, className }: { style: Omit<CharacterStyle, 'name'>; className?: string }) {
  const { skin, hair, hairColor, outfitColor, glasses, outfit, accessory, lashes, lipstick } = style;
  const fonce = sombre(outfitColor);
  const cheveuxFonce = sombre(hairColor, 0.82);
  /* Casquette et bonnet remplacent la coiffure, exactement comme en 3D. */
  const coiffe = accessory === 'cap' || accessory === 'beanie';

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
    bun: (
      <>
        <circle cx="60" cy="8" r="11" fill={cheveuxFonce} />
        <rect x="26" y="13" width="68" height="17" rx="7" fill={hairColor} />
      </>
    ),
    long: (
      <>
        <rect x="22" y="16" width="76" height="62" rx="10" fill={cheveuxFonce} />
        <rect x="26" y="13" width="68" height="18" rx="7" fill={hairColor} />
        <rect x="22" y="26" width="12" height="52" rx="5" fill={hairColor} />
        <rect x="86" y="26" width="12" height="52" rx="5" fill={hairColor} />
      </>
    ),
    spiky: (
      <g fill={hairColor}>
        <rect x="28" y="16" width="64" height="12" rx="4" />
        {[34, 48, 60, 72, 86].map((x, i) => (
          <rect key={x} x={x - 5} y="2" width="11" height="18" rx="3" transform={`rotate(${(i - 2) * 11} ${x} 14)`} />
        ))}
      </g>
    ),
    braids: (
      <>
        <rect x="26" y="13" width="68" height="18" rx="7" fill={hairColor} />
        {[20, 100].map((x) => (
          <g key={x} fill={hairColor}>
            <circle cx={x} cy="34" r="8" />
            <circle cx={x} cy="48" r="7" />
            <circle cx={x} cy="60" r="6" />
          </g>
        ))}
      </>
    ),
  };

  /* La tenue : le torse est toujours là, ce bloc ajoute ce qui la distingue. */
  const tenue: Record<string, React.ReactNode> = {
    tshirt: <path d="M50 76h20l-10 11z" fill={skin} />,
    hoodie: (
      <>
        <rect x="40" y="70" width="40" height="14" rx="7" fill={fonce} />
        <rect x="46" y="104" width="28" height="14" rx="5" fill={fonce} />
        {[56, 64].map((x) => (
          <rect key={x} x={x} y="84" width="3" height="14" rx="1.5" fill="#f4f1ea" />
        ))}
      </>
    ),
    uniform: (
      <>
        <rect x="32" y="76" width="56" height="10" rx="4" fill={fonce} />
        <rect x="68" y="90" width="12" height="9" rx="2" fill="#f2c94c" />
        {[92, 106].map((y) => (
          <circle key={y} cx="60" cy={y} r="2.6" fill="#f4f1ea" />
        ))}
      </>
    ),
    suit: (
      <>
        <rect x="52" y="76" width="16" height="42" fill="#f4f1ea" />
        <path d="M52 76l8 16 8-16z" fill="#f4f1ea" />
        <path d="M32 76l20 2-6 22z" fill={fonce} />
        <path d="M88 76l-20 2 6 22z" fill={fonce} />
        <path d="M56 84h8l3 26-7 6-7-6z" fill={clair(outfitColor)} />
      </>
    ),
    dress: (
      <>
        <path d="M34 110h52l8 24H26z" fill={outfitColor} />
        <rect x="32" y="104" width="56" height="8" fill={fonce} />
        <path d="M50 76h20l-10 10z" fill={skin} />
      </>
    ),
    apron: (
      <>
        <rect x="42" y="84" width="36" height="42" rx="3" fill="#efe6d2" />
        <rect x="48" y="100" width="24" height="14" rx="2" fill="#ded2b8" />
        {[46, 70].map((x) => (
          <rect key={x} x={x} y="76" width="4" height="10" fill="#efe6d2" />
        ))}
      </>
    ),
    sport: (
      <>
        <rect x="34" y="78" width="6" height="46" fill="#f4f1ea" />
        <rect x="80" y="78" width="6" height="46" fill="#f4f1ea" />
        <text x="60" y="110" textAnchor="middle" fontSize="26" fontWeight="700" fill="#f4f1ea">
          7
        </text>
      </>
    ),
  };

  return (
    <svg viewBox="0 0 120 170" role="img" aria-label="Aperçu du personnage" className={className}>
      <ellipse cx="60" cy="164" rx="34" ry="4" fill="rgb(0 0 0 / 0.12)" />
      {/* jambes — nues sous une robe ou un short de sport */}
      {[40, 62].map((x) => (
        <rect key={x} x={x} y="122" width="18" height="38" rx="4" fill={outfit === 'dress' || outfit === 'sport' ? skin : '#3b4258'} />
      ))}
      {[40, 62].map((x) => (
        <rect key={x} x={x} y="150" width="18" height="10" rx="3" fill={outfit === 'sport' ? '#f4f1ea' : '#2a2f3d'} />
      ))}
      {/* bras — manches courtes pour le t-shirt, la robe et le sport */}
      <rect x="18" y="80" width="16" height="42" rx="5" fill={outfit === 'tshirt' || outfit === 'dress' || outfit === 'sport' ? skin : outfitColor} />
      <rect x="86" y="80" width="16" height="42" rx="5" fill={outfit === 'tshirt' || outfit === 'dress' || outfit === 'sport' ? skin : outfitColor} />
      <rect x="19" y="118" width="14" height="10" rx="4" fill={skin} />
      <rect x="87" y="118" width="14" height="10" rx="4" fill={skin} />
      {/* torse */}
      <rect x="32" y="76" width="56" height="50" rx="8" fill={outfit === 'suit' ? sombre(outfitColor, 0.52) : outfitColor} />
      {tenue[outfit] ?? tenue.tshirt}
      {/* cou, puis tête */}
      <rect x="52" y="70" width="16" height="10" rx="3" fill={sombre(skin, 0.9)} />
      <rect x="28" y="20" width="64" height="58" rx="10" fill={skin} />
      {!coiffe && (hairShape[hair] ?? hairShape.short)}
      {lashes && (
        <g stroke="#161823" strokeWidth="2.5" strokeLinecap="round">
          <path d="M42 40l-3-3" />
          <path d="M78 40l3-3" />
        </g>
      )}
      <rect x="44" y="42" width="7" height="11" rx="3.5" fill="#161823" />
      <rect x="69" y="42" width="7" height="11" rx="3.5" fill="#161823" />
      <path
        d="M50 62c6 4 14 4 20 0"
        stroke={lipstick ? '#c8384f' : '#161823'}
        strokeWidth={lipstick ? 5 : 3}
        strokeLinecap="round"
        fill="none"
      />
      {glasses && (
        <g stroke="#161823" strokeWidth="2.5" fill="none">
          <rect x="38" y="38" width="19" height="17" rx="4" />
          <rect x="63" y="38" width="19" height="17" rx="4" />
          <path d="M57 46h6" />
        </g>
      )}
      {accessory === 'sunglasses' && (
        <g fill="#20242e">
          <rect x="37" y="37" width="21" height="16" rx="4" />
          <rect x="62" y="37" width="21" height="16" rx="4" />
          <rect x="57" y="43" width="6" height="3" />
        </g>
      )}
      {accessory === 'cap' && (
        <>
          <rect x="26" y="10" width="68" height="18" rx="8" fill={fonce} />
          <rect x="88" y="24" width="24" height="7" rx="3.5" fill={sombre(outfitColor, 0.62)} />
          <circle cx="60" cy="10" r="3.5" fill={sombre(outfitColor, 0.62)} />
        </>
      )}
      {accessory === 'beanie' && (
        <>
          <rect x="26" y="8" width="68" height="20" rx="9" fill={fonce} />
          <rect x="24" y="24" width="72" height="9" rx="4" fill={sombre(outfitColor, 0.62)} />
          <circle cx="60" cy="6" r="5" fill={sombre(outfitColor, 0.62)} />
        </>
      )}
      {accessory === 'bag' && (
        <>
          <path d="M38 78l44 34" stroke={sombre(outfitColor, 0.5)} strokeWidth="5" fill="none" />
          <rect x="76" y="106" width="26" height="22" rx="5" fill={sombre(outfitColor, 0.5)} />
          <rect x="76" y="112" width="26" height="4" fill={sombre(outfitColor, 0.36)} />
        </>
      )}
    </svg>
  );
}
