import type { Metadata } from 'next';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { isProviderEnabled } from '@/lib/supabase/providers';
import { safeNext } from '@/lib/safe-next';
import { fr } from '@/messages/fr';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: fr.auth.title };

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const a = fr.auth;
  const configure = isSupabaseConfigured();
  // Demandé au projet Supabase, pas supposé : le propriétaire branche Google
  // en ce moment, et le bouton doit refléter l'état réel sans redéploiement.
  const googleEnabled = configure && (await isProviderEnabled('google'));

  // `erreur=google` : le retour d'OAuth a rapporté une erreur (provider pas
  // encore activé, consentement refusé). `erreur=1` : lien expiré.
  const message = sp.erreur === 'google' ? a.errGoogleSoon : sp.erreur ? a.callbackError : null;

  return (
    <Card className="w-full max-w-[26rem] bg-raised p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{a.heading}</h1>
      <p className="mt-2 text-sm text-muted">{a.lead}</p>

      {message && (
        <p role="alert" className="mt-5 flex gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {message}
        </p>
      )}

      <div className="mt-6">
        {configure ? (
          <LoginForm next={next} googleEnabled={googleEnabled} />
        ) : (
          <div className="space-y-4">
            <p role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-3 text-sm [overflow-wrap:anywhere] text-warn">
              {a.notConfigured}
            </p>
            {isFixtureMode() && (
              <Button asChild className="w-full">
                <Link href={next}>{a.fixtureEnter}</Link>
              </Button>
            )}
          </div>
        )}
      </div>

      <p className="mt-7 text-xs leading-relaxed text-subtle">
        {a.rgpd}{' '}
        <Link href="/confidentialite" className="font-medium text-fg underline-offset-2 hover:underline">
          {a.privacy}
        </Link>
        {' · '}
        <Link href="/cgu" className="font-medium text-fg underline-offset-2 hover:underline">
          {a.terms}
        </Link>
      </p>
    </Card>
  );
}
