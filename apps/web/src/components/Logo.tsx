export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* Marque : trois blocs empilés qui deviennent une image. Dessin
          original — aucune référence à un univers de jeu existant. */}
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="2" y="13" width="10" height="10" rx="2.5" fill="#161823" />
        <rect x="8" y="7" width="10" height="10" rx="2.5" fill="#e0144a" />
        <rect x="14" y="2" width="9" height="9" rx="2.5" fill="#ffc9d5" />
      </svg>
      <span className="text-[17px] font-extrabold tracking-[-0.02em] text-[var(--fg)]">
        Story<span className="text-[var(--color-accent)]">bloc</span>
      </span>
    </span>
  );
}
