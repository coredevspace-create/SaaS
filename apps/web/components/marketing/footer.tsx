import Link from 'next/link';
import { Logo } from '@/components/logo';
import { fr } from '@/messages/fr';

export function MarketingFooter() {
  const f = fr.footer;
  return (
    <footer className="border-t border-line px-4 py-14 sm:px-6">
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo gradientId="sb-g-foot" />
          <p className="mt-3 max-w-xs text-sm text-muted">{f.tagline}</p>
        </div>
        <nav aria-label={f.product}>
          <h2 className="text-sm font-semibold">{f.product}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/#exemples" className="hover:text-fg">{fr.nav.examples}</Link></li>
            <li><Link href="/#comment" className="hover:text-fg">{fr.nav.how}</Link></li>
            <li><Link href="/#tarifs" className="hover:text-fg">{fr.nav.pricing}</Link></li>
            <li><Link href="/#faq" className="hover:text-fg">{fr.nav.faq}</Link></li>
            <li><Link href="/affiliation" className="hover:text-fg">{f.affiliate}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.legal}>
          <h2 className="text-sm font-semibold">{f.legal}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/mentions-legales" className="hover:text-fg">{f.legalLinks.mentions}</Link></li>
            <li><Link href="/cgu" className="hover:text-fg">{f.legalLinks.cgu}</Link></li>
            <li><Link href="/cgv" className="hover:text-fg">{f.legalLinks.cgv}</Link></li>
            <li><Link href="/confidentialite" className="hover:text-fg">{f.legalLinks.privacy}</Link></li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto mt-12 max-w-7xl text-xs text-subtle">{f.copyright}</p>
    </footer>
  );
}
