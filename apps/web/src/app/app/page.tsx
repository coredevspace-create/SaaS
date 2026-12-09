import Link from 'next/link';
import { Clapperboard, Download, RefreshCw, AlertCircle, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Card, Pill } from '@/components/ui';
import { VIDEOS, CREDITS, type VideoRow } from '@/lib/fixtures';
import { pastelFor, pastelBg } from '@/lib/ui';
import { remaining } from '@/lib/estimate';

const STATUS: Record<VideoRow['status'], { label: string; tone: 'accent' | 'teal' | 'neutral' | 'warn' }> = {
  ready: { label: 'Prête', tone: 'teal' },
  rendering: { label: 'Rendu en cours', tone: 'accent' },
  storyboard: { label: 'Storyboard', tone: 'neutral' },
  failed: { label: 'Échec · crédits rendus', tone: 'warn' },
};

const dt = (s: string) =>
  new Date(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export default function Dashboard() {
  const empty = VIDEOS.length === 0;

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Mes vidéos</h1>
          <p className="mt-1 text-[14.5px] text-[var(--fg-soft)]">
            {CREDITS.balance} crédits restants sur {CREDITS.monthly} ce mois · offre {CREDITS.plan}
          </p>
        </div>
      </div>

      {empty ? (
        <Card className="mt-8 grid place-items-center px-6 py-20 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-[14px] bg-[#ffe4ea]">
            <Clapperboard size={24} className="text-[var(--color-accent)]" />
          </span>
          <h2 className="mt-5 text-[19px] font-bold">Aucune vidéo pour l’instant</h2>
          <p className="mt-2 max-w-[42ch] text-[14.5px] text-[var(--fg-soft)]">
            Écris une idée en une à trois phrases. Le storyboard arrive en moins
            d’une minute — le rendu final, lui, prend plus longtemps, et tu
            reçois un email quand il est prêt.
          </p>
          <Button href="/app/new" size="lg" className="mt-6"><Plus size={17} /> Créer ma première vidéo</Button>
        </Card>
      ) : (
        <div className="mt-7 grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(190px,1fr))]">
          {VIDEOS.map((v) => {
            const st = STATUS[v.status];
            return (
              <Link key={v.id} href={`/app/p/${v.id}`} className="group block">
                <Card className="overflow-hidden transition-shadow duration-200 hover:shadow-[0_2px_4px_rgb(22_24_35/0.06),0_18px_48px_rgb(22_24_35/0.10)]">
                  <div className={`relative aspect-[9/16] ${pastelBg[pastelFor(v.id)]}`}>
                    {v.status === 'ready' && (
                      <video className="absolute inset-0 h-full w-full object-cover"
                             src="/exemples/demo.mp4" poster="/exemples/poster-1.jpg"
                             muted loop playsInline preload="none" />
                    )}
                    {v.status === 'rendering' && (
                      <div className="absolute inset-0 grid place-content-center gap-2 p-4 text-center">
                        <RefreshCw size={20} className="mx-auto animate-spin text-[var(--color-accent)]" />
                        <span className="text-[13px] font-semibold">{v.progress}%</span>
                        {v.startedAt && remaining(v.progress ?? 0, v.startedAt) && (
                          <span className="text-[11.5px] text-[var(--fg-soft)]">
                            encore {remaining(v.progress ?? 0, v.startedAt)}
                          </span>
                        )}
                      </div>
                    )}
                    {v.status === 'storyboard' && (
                      <div className="absolute inset-0 grid place-content-center gap-2 p-4 text-center">
                        <Clapperboard size={20} className="mx-auto text-[var(--fg-soft)]" />
                        <span className="text-[12px] text-[var(--fg-soft)]">À valider</span>
                      </div>
                    )}
                    {v.status === 'failed' && (
                      <div className="absolute inset-0 grid place-content-center gap-2 p-4 text-center">
                        <AlertCircle size={20} className="mx-auto text-[#9a4a1f]" />
                        <span className="text-[12px] text-[var(--fg-soft)]">Crédits rendus</span>
                      </div>
                    )}
                    <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {v.durationS} s
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="truncate text-[14px] font-semibold">{v.title}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <span className="text-[11.5px] text-[var(--fg-soft)]">{dt(v.createdAt)}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
