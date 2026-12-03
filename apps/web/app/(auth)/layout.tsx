import '@/lib/zod-fr';
import { ZodLocale } from '@/components/zod-locale';
import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <ZodLocale />
      {/* Halos décoratifs : ambre et orange. Ils étaient restés turquoise et
          cramoisi après le passage à l'orange — invisibles sur une capture,
          mais c'était bien l'ancienne palette. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-20 -left-40 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(255,176,32,0.13),transparent_65%)] blur-3xl" />
        <div className="absolute -right-40 bottom-0 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(255,107,26,0.12),transparent_65%)] blur-3xl" />
      </div>
      <header className="mx-auto flex h-16 w-full max-w-7xl items-center px-4 sm:px-6">
        <Link href="/" aria-label="Storybloc, accueil">
          <Logo />
        </Link>
      </header>
      <main id="contenu" className="flex flex-1 items-center justify-center px-4 pt-6 pb-16">
        {children}
      </main>
    </div>
  );
}
