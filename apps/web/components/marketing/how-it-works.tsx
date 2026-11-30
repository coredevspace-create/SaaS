import { Clapperboard, Download, Play, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { fr } from '@/messages/fr';
import { Section, SectionHeading } from './section';

/* Mini-illustrations d'interface, en CSS : pas d'image à charger. */

function IdeaMini() {
  return (
    <div aria-hidden className="space-y-2.5 rounded-xl border border-line bg-surface p-3.5">
      <div className="rounded-lg border border-line-strong bg-raised p-2.5 text-[12px] leading-snug text-fg/80">
        Un élève dit qu'il a un cheval, et toute la classe finit par le croire.
        <span className="ml-0.5 inline-block h-3.5 w-px translate-y-0.5 animate-shimmer bg-accent" />
      </div>
      <div className="flex gap-1.5">
        {['30 s', '60 s', '90 s'].map((d, i) => (
          <span key={d} className={i === 1 ? 'rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-white' : 'rounded-full border border-line px-2.5 py-0.5 text-[11px] font-semibold text-fg/70'}>
            {d}
          </span>
        ))}
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-teal">
          <Sparkles className="size-3" /> Drôle
        </span>
      </div>
    </div>
  );
}

function StoryboardMini() {
  return (
    <div aria-hidden className="space-y-1.5 rounded-xl border border-line bg-surface p-3.5">
      {['Lundi, j’ai dit que j’avais un cheval.', 'C’était faux, évidemment.', 'Mardi, Mathis voulait une photo.'].map((l, i) => (
        <div key={l} className={i === 1 ? 'flex items-center gap-2 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1.5' : 'flex items-center gap-2 rounded-lg border border-line bg-raised px-2.5 py-1.5'}>
          <span className="text-[10px] font-bold text-muted">{String(i + 1).padStart(2, '0')}</span>
          <span className="truncate text-[11.5px] text-fg/85">{l}</span>
          <Clapperboard className="ml-auto size-3 shrink-0 text-muted" />
        </div>
      ))}
    </div>
  );
}

function VideoMini() {
  return (
    <div aria-hidden className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3.5">
      <div className="relative flex aspect-[9/16] w-14 items-center justify-center overflow-hidden rounded-lg bg-[linear-gradient(160deg,rgb(var(--teal)/0.35),rgb(var(--accent)/0.35))]">
        <Play className="size-4 text-white" fill="currentColor" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-fg/8">
          <div className="h-full w-full rounded-full bg-gain" />
        </div>
        <p className="text-[11px] font-semibold text-gain">Vidéo prête</p>
        <div className="flex gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-white">
            <Download className="size-3" /> MP4
          </span>
          <span className="rounded-md border border-line px-2 py-0.5 text-[10.5px] font-semibold text-fg/75">SRT</span>
        </div>
      </div>
    </div>
  );
}

const MINIS = [IdeaMini, StoryboardMini, VideoMini];

export function HowItWorks() {
  const h = fr.how;
  return (
    <Section id="comment" aria-labelledby="comment-title">
      <SectionHeading id="comment-title" eyebrow={h.eyebrow} titleStart={h.titleStart} titleEnd={h.titleEnd} lead={h.lead} />
      <ol className="mx-auto mt-14 grid max-w-5xl gap-4 md:grid-cols-3">
        {h.steps.map((s, i) => {
          const Mini = MINIS[i]!;
          return (
            <li key={s.title}>
              <Card interactive className="flex h-full flex-col gap-5 p-5">
                <Mini />
                <div>
                  <h3 className="h3">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] text-muted">{s.text}</p>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
