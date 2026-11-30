import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { getViewer } from '@/lib/data/viewer';
import { safeNext } from '@/lib/safe-next';
import { fr } from '@/messages/fr';
import { OnboardingForm } from './onboarding-form';

export const metadata: Metadata = { title: fr.onboarding.title };

export default async function BienvenuePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const viewer = await getViewer();
  if (!viewer) redirect(`/connexion?next=${encodeURIComponent('/bienvenue')}`);
  // Déjà renseignée : rien à demander (sauf en aperçu, pour pouvoir voir l'écran).
  if (viewer.birthDate && !viewer.fixture) redirect(next);

  const o = fr.onboarding;
  return (
    <Card className="w-full max-w-[26rem] bg-raised p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{o.heading}</h1>
      <p className="mt-2 mb-6 text-sm text-muted">{o.lead}</p>
      <OnboardingForm next={next} defaultName={viewer.displayName === 'toi' ? '' : viewer.displayName} />
    </Card>
  );
}
