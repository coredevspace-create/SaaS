/**
 * Où glisser le bouton : une fenêtre de navigateur, sa barre de favoris, et
 * le geste.
 *
 * Un dessin plutôt qu'une photographie d'écran : la barre de favoris ne
 * ressemble à rien de précis d'un navigateur à l'autre, et une capture de MON
 * navigateur montrerait mes favoris. Le dessin suit les couleurs du thème et
 * reste lisible en clair comme en sombre.
 */
export function Illustration({ label }: { label: string }) {
  return (
    <figure className="mt-4">
      <svg
        viewBox="0 0 560 190"
        role="img"
        aria-label={`Fenêtre de navigateur : le bouton « ${label} » est glissé depuis la page vers la barre de favoris, en haut.`}
        className="w-full rounded-xl border border-line bg-fg/[0.03]"
      >
        {/* châssis du navigateur */}
        <rect x="16" y="16" width="528" height="158" rx="10" className="fill-[rgb(var(--raised))] stroke-[rgb(var(--line))]" strokeWidth="1.5" />
        <circle cx="34" cy="34" r="4" className="fill-[rgb(var(--line-strong))]" />
        <circle cx="48" cy="34" r="4" className="fill-[rgb(var(--line-strong))]" />
        <circle cx="62" cy="34" r="4" className="fill-[rgb(var(--line-strong))]" />
        <rect x="80" y="26" width="440" height="16" rx="8" className="fill-[rgb(var(--fg))]" opacity="0.06" />

        {/* barre de favoris */}
        <rect x="16" y="52" width="528" height="26" className="fill-[rgb(var(--fg))]" opacity="0.04" />
        <line x1="16" y1="78" x2="544" y2="78" className="stroke-[rgb(var(--line))]" strokeWidth="1" />
        <rect x="32" y="59" width="54" height="12" rx="6" className="fill-[rgb(var(--fg))]" opacity="0.14" />
        <rect x="96" y="59" width="38" height="12" rx="6" className="fill-[rgb(var(--fg))]" opacity="0.14" />
        {/* l'emplacement visé */}
        <rect
          x="144" y="56" width="104" height="18" rx="9"
          className="fill-[rgb(var(--accent))] stroke-[rgb(var(--accent))]"
          fillOpacity="0.14"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        {/* la page, et le bouton qu'on attrape */}
        <rect x="40" y="100" width="180" height="8" rx="4" className="fill-[rgb(var(--fg))]" opacity="0.1" />
        <rect x="40" y="116" width="120" height="8" rx="4" className="fill-[rgb(var(--fg))]" opacity="0.07" />
        <g>
          <rect x="300" y="110" width="150" height="34" rx="12" className="fill-[rgb(var(--accent))]" />
          <text x="375" y="132" textAnchor="middle" className="fill-[rgb(var(--on-accent))]" fontSize="13" fontWeight="600">
            {label}
          </text>
        </g>

        {/* le geste */}
        <path
          d="M300 118 C 250 110, 215 95, 198 80"
          className="stroke-[rgb(var(--accent))]"
          strokeWidth="1.8"
          strokeDasharray="5 4"
          fill="none"
        />
        <path d="M198 80 l 9 4 l -2 -8 z" className="fill-[rgb(var(--accent))]" />
      </svg>
    </figure>
  );
}
