import { cn } from '@/lib/utils';

/** Logo Storybloc : un bloc-visage original et le mot-symbole. */
/**
 * `gradientId` doit être unique dans la page : si deux logos partagent l'id et
 * que le premier est masqué (display:none), le second perd son dégradé.
 */
export function LogoMark({ className, gradientId = 'sb-g' }: { className?: string; gradientId?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand-from))" />
          <stop offset="1" stopColor="rgb(var(--brand-to))" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="9" fill={`url(#${gradientId})`} />
      <rect x="8" y="9" width="16" height="15" rx="4" fill="#fff" />
      <rect x="11.5" y="14" width="2.6" height="3.6" rx="1.3" fill="#161823" />
      <rect x="17.9" y="14" width="2.6" height="3.6" rx="1.3" fill="#161823" />
      <path d="M13 20.4c1.7 1.2 4.3 1.2 6 0" stroke="#161823" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className, gradientId }: { className?: string; gradientId?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-[17px] font-bold tracking-tight text-fg', className)}>
      <LogoMark gradientId={gradientId} />
      Storybloc
    </span>
  );
}
