'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { fr } from '@/messages/fr';
import { cn } from '@/lib/utils';

type Phase = { kind: 'running' } | { kind: 'error'; message: string };

/**
 * Attente du storyboard (20 à 40 s). Met la tâche en file puis la suit jusqu'au
 * bout ; un échec (refus de modération compris) est affiché avec sa raison.
 */
export function GenerationScreen({ projectId }: { projectId: string }) {
  const g = fr.generation;
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'running' });
  const started = useRef(false);

  // Étapes animées : avancent toutes les ~6 s, sans jamais « finir » seules.
  useEffect(() => {
    if (phase.kind !== 'running') return;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, g.steps.length - 1)), 6000);
    return () => clearInterval(id);
  }, [phase.kind, g.steps.length]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let launch = { quality: false, characterIds: [] as string[], script: undefined as string | undefined };
    try {
      const raw = sessionStorage.getItem(`sb-launch-${projectId}`);
      if (raw) launch = { ...launch, ...JSON.parse(raw) };
    } catch {}

    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      const res = await fetch(`/api/projects/${projectId}/storyboard`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(launch),
      }).catch(() => null);
      if (!res) return setPhase({ kind: 'error', message: fr.app.errorText });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string; taskId?: string };
      if (!res.ok) {
        // Le serveur sait POURQUOI c'est indisponible (clés absentes, aperçu) :
        // son message est meilleur que le nôtre quand il y en a un.
        return setPhase({ kind: 'error', message: body.message ?? (res.status === 503 ? g.notReady : fr.app.errorText) });
      }
      // Suivi de LA tâche mise en file, jusqu'au storyboard prêt ou à l'échec
      // (dont le refus de modération, avec sa raison).
      timer = setInterval(async () => {
        const s = (await fetch(`/api/projects/${projectId}/status`).then((r) => r.json()).catch(() => null)) as {
          status?: string;
          tasks?: { id: string; status: string; error: string | null }[];
        } | null;
        const task = s?.tasks?.find((x) => x.id === body.taskId);
        if (task?.status === 'done' || (!task && s?.status === 'storyboard')) {
          clearInterval(timer);
          router.replace(`/app/projets/${projectId}`);
        } else if (task?.status === 'failed') {
          clearInterval(timer);
          setPhase({ kind: 'error', message: task.error ?? fr.app.errorText });
        }
      }, 2500);
    })();
    return () => clearInterval(timer);
  }, [projectId, router, g.notReady]);

  if (phase.kind === 'error') {
    return (
      <Card role="alert" className="mx-auto mt-10 max-w-md p-7 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
          <TriangleAlert aria-hidden className="size-6" />
        </span>
        <h1 className="h3 mt-4">{g.errorTitle}</h1>
        <p className="mt-2 text-sm text-muted">{phase.message}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild size="md">
            <Link href={`/app/projets/${projectId}`}>{g.backToProject}</Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href="/app">{fr.app.back}</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto mt-10 max-w-md text-center">
      <div aria-hidden className="relative mx-auto size-20">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-fg/8 border-t-accent [animation-duration:1.4s]" />
        <div className="absolute inset-3 rounded-full bg-[linear-gradient(135deg,rgb(var(--brand-from)/0.25),rgb(var(--brand-to)/0.25))]" />
      </div>
      <h1 className="h3 mt-6">{g.title}</h1>
      <p className="mt-1 text-sm text-muted">{g.wait}</p>
      <ol className="mx-auto mt-8 max-w-xs space-y-3 text-left" aria-live="polite">
        {g.steps.map((label, i) => (
          <li key={label} className={cn('flex items-center gap-3 text-sm transition-colors', i > step && 'text-muted')}>
            <span
              className={cn(
                'inline-flex size-6 shrink-0 items-center justify-center rounded-full',
                i < step ? 'bg-gain-soft text-gain' : i === step ? 'bg-accent-soft text-accent-ink' : 'bg-fg/6 text-muted',
              )}
            >
              {i < step ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : i === step ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
            </span>
            <span className={i === step ? 'font-semibold' : undefined}>{label}</span>
            {i === step && <span className="sr-only">(en cours)</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
