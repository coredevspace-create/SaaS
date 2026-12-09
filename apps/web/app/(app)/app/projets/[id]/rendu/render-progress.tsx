'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Check, Loader2, Radio, TriangleAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/client';
import { RENDER_STEPS } from '@/lib/status';
import type { RenderJobRow, RenderStage } from '@/lib/supabase/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';

type JobState = Pick<RenderJobRow, 'id' | 'stage' | 'progress' | 'started_at' | 'error'>;

const ORDER: RenderStage[] = ['queued', 'script', 'voice', 'shots', 'render', 'done'];
const rank = (s: RenderStage) => (s === 'script' ? ORDER.indexOf('queued') : ORDER.indexOf(s));

/**
 * Avancement du rendu, en direct.
 *
 * Supabase Realtime sur `render_jobs` (filtré sur ce job ; la RLS ne laisse
 * passer que les jobs de l'utilisateur). Si le temps réel n'est pas
 * disponible — Supabase non configuré, aperçu, canal refusé — on retombe sur
 * une interrogation de /api/projects/[id]/status toutes les 5 s.
 */
export function RenderProgress({ projectId, initial, realtime, initialEta }: { projectId: string; initial: JobState; realtime: boolean; initialEta?: string }) {
  const r = fr.render;
  const router = useRouter();
  const [job, setJob] = useState(initial);
  const [live, setLive] = useState(false);
  // Horloge pour l'estimation : mise à jour par un intervalle, jamais lue pendant le rendu.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (job.stage === 'done') router.replace(`/app/projets/${projectId}/video`);
  }, [job.stage, projectId, router]);

  useEffect(() => {
    let poll: ReturnType<typeof setInterval> | undefined;
    const startPolling = () => {
      if (poll) return;
      poll = setInterval(async () => {
        const s = (await fetch(`/api/projects/${projectId}/status`).then((x) => x.json()).catch(() => null)) as { stage?: RenderStage; progress?: number } | null;
        if (s?.stage) setJob((j) => ({ ...j, stage: s.stage!, progress: s.progress ?? j.progress }));
      }, 5000);
    };

    if (!realtime) {
      startPolling();
      return () => clearInterval(poll);
    }
    const supabase = createClient();
    const channel = supabase
      .channel(`render-${initial.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'render_jobs', filter: `id=eq.${initial.id}` }, (payload) => {
        const row = payload.new as RenderJobRow;
        setJob({ id: row.id, stage: row.stage, progress: Number(row.progress), started_at: row.started_at, error: row.error });
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setLive(true);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setLive(false);
          startPolling();
        }
      });
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [projectId, initial.id, realtime]);

  const pct = Math.round(Math.max(0, Math.min(100, job.progress)));
  const failed = job.stage === 'failed';
  // Estimation simple : temps écoulé rapporté à l'avancement.
  const elapsed = job.started_at && now ? (now - new Date(job.started_at).getTime()) / 60000 : null;
  const raw = elapsed && pct > 3 && pct < 100 ? Math.max(1, Math.round((elapsed / pct) * (100 - pct))) : null;
  // Au-delà de 30 min, l'estimation ne veut plus rien dire (job bloqué, horloge) : on ne l'affiche pas.
  const etaMin = raw && raw <= 30 ? raw : null;

  return (
    <Card className="mx-auto max-w-lg p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight">{failed ? r.failed : r.title}</h1>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
          <Radio aria-hidden className={cn('size-3.5', live && 'text-gain')} /> {live ? r.live : r.polling}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={t(r.progress, { n: pct })}
        className="mt-6 h-2.5 overflow-hidden rounded-full bg-fg/8"
      >
        <div className={cn('h-full rounded-full transition-[width] duration-700', failed ? 'bg-accent' : 'bg-[linear-gradient(90deg,rgb(var(--brand-from)),rgb(var(--brand-to)))]')} style={{ width: `${Math.max(3, pct)}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[13px] text-muted" aria-live="polite">
        <span>{t(r.progress, { n: pct })}</span>
        {!failed && (
          <span>
            {etaMin
              ? t(r.eta, { m: etaMin })
              : pct >= 90
                ? r.etaSoon
                : initialEta
                  ? t(r.etaInitial, { range: initialEta })
                  : ''}
          </span>
        )}
      </div>

      <ol className="mt-7 space-y-3">
        {RENDER_STEPS.map((s) => {
          const done = !failed && rank(job.stage) > rank(s.stage);
          const current = !failed && rank(job.stage) === rank(s.stage);
          return (
            <li key={s.stage} className={cn('flex items-center gap-3 text-sm', !done && !current && 'text-muted')}>
              <span className={cn('inline-flex size-6 items-center justify-center rounded-full', done ? 'bg-gain-soft text-gain' : current ? 'bg-accent-soft text-accent-ink' : 'bg-fg/6 text-muted opacity-60')}>
                {done ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : current ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
              </span>
              <span className={current ? 'font-semibold' : undefined}>{s.label}</span>
              {done && <span className="sr-only">(terminé)</span>}
              {current && <span className="sr-only">(en cours)</span>}
            </li>
          );
        })}
      </ol>

      {failed ? (
        <p role="alert" className="mt-7 flex gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm text-accent-ink">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {job.error ?? fr.video.failedText} {fr.video.refundPending}
        </p>
      ) : (
        <p className="mt-7 text-[13px] text-muted">{r.lead}</p>
      )}
    </Card>
  );
}
