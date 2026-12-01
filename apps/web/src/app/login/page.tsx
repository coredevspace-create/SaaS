import Link from 'next/link';
import { Mail, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button, Card } from '@/components/ui';

export default function Login() {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div className="aurora absolute inset-0 -z-10" />
      <div className="w-full max-w-[400px]">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-[var(--fg-soft)] hover:text-[var(--fg)]">
          <ArrowLeft size={15} /> Retour
        </Link>
        <Card className="p-7">
          <Logo />
          <h1 className="mt-6 text-[26px] font-bold leading-tight tracking-[-0.02em]">
            Ta première vidéo t’attend.
          </h1>
          <p className="mt-2 text-[14.5px] text-[var(--fg-soft)]">
            Un essai gratuit, sans carte bancaire.
          </p>

          <Button variant="outline" size="lg" className="mt-7 w-full">
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.6z"/>
              <path fill="#34A853" d="M12 24c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.6-2-6.5-4.8H1.7v3A12 12 0 0 0 12 24z"/>
              <path fill="#FBBC05" d="M5.5 14.6a7.2 7.2 0 0 1 0-4.6v-3H1.7a12 12 0 0 0 0 10.6l3.8-3z"/>
              <path fill="#EA4335" d="M12 4.8c1.7 0 3.2.6 4.4 1.7l3.3-3.3A12 12 0 0 0 1.7 7l3.8 3C6.4 7.2 9 4.8 12 4.8z"/>
            </svg>
            Continuer avec Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-[12px] text-[var(--fg-soft)]">
            <span className="h-px flex-1 bg-[var(--line)]" /> ou <span className="h-px flex-1 bg-[var(--line)]" />
          </div>

          <form action="/app" className="space-y-3">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold">Adresse email</label>
              <input
                id="email" name="email" type="email" required autoComplete="email"
                placeholder="toi@exemple.fr"
                className="h-11 w-full rounded-[8px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] outline-none placeholder:text-[var(--fg-soft)]/70 focus:border-[var(--color-accent)]"
              />
            </div>
            <Button size="lg" className="w-full"><Mail size={16} /> Recevoir mon lien de connexion</Button>
          </form>

          <p className="mt-5 text-[12px] leading-relaxed text-[var(--fg-soft)]">
            En continuant, tu acceptes les{' '}
            <a href="/legal/cgu" className="underline underline-offset-2">CGU</a> et la{' '}
            <a href="/legal/confidentialite" className="underline underline-offset-2">politique de confidentialité</a>.
            Tes données sont hébergées dans l’Union européenne.
          </p>
        </Card>
      </div>
    </main>
  );
}
