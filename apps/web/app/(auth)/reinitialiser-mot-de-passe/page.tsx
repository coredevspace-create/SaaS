import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { fr } from '@/messages/fr';
import { ResetForm } from './reset-form';

export const metadata: Metadata = { title: fr.auth.resetTitle };

/**
 * Choix d'un nouveau mot de passe, après le lien reçu par email.
 *
 * Le lien passe d'abord par /auth/callback, qui échange le code contre une
 * SESSION. Arrivé ici, le visiteur est donc connecté : c'est cette session
 * qui autorise `updateUser({ password })`. Sans elle, le lien a expiré ou a
 * déjà servi, et on le dit plutôt que d'afficher un formulaire inopérant.
 *
 * Cette page sert aussi aux comptes créés par lien magique ou par Google,
 * qui n'ont jamais eu de mot de passe : « Mot de passe oublié ? » est leur
 * porte d'entrée pour s'en donner un.
 */
export default async function ReinitialiserPage() {
  // Toujours rendue à la requête : sans cet appel, un build fait sans
  // Supabase configuré pré-rend la page avec « pas de session » et la sert
  // telle quelle ensuite. C'est arrivé à /admin.
  await connection();
  const a = fr.auth;
  const session = isSupabaseConfigured() ? (await (await createClient()).auth.getClaims()).data?.claims : null;

  return (
    <Card className="w-full max-w-[26rem] bg-raised p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{a.resetHeading}</h1>
      <p className="mt-2 text-sm text-muted">{a.resetLead}</p>

      <div className="mt-6">
        {session?.sub ? (
          <ResetForm />
        ) : (
          <div className="space-y-4">
            <p role="alert" className="flex gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {a.resetNoSession}
            </p>
            <Button asChild variant="secondary" className="w-full">
              <Link href="/connexion">{a.resetAskAgain}</Link>
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
