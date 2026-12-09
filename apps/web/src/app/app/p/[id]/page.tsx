'use client';
import { useState } from 'react';
import { RefreshCw, Mic, Play, Coins, Camera, Users, MapPin, Wand2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Card, Pill } from '@/components/ui';
import { SCENES, CREDITS } from '@/lib/fixtures';
import { cn } from '@/lib/ui';

const COST = 2;              // 60 s = 2 crédits
const FREE_REGEN = 5;        // §9 : 5 régénérations gratuites par projet

export default function Storyboard() {
  const [active, setActive] = useState(0);
  const [regen, setRegen] = useState(0);
  const scene = SCENES[active]!;
  const enough = CREDITS.balance >= COST;

  return (
    <AppShell cta={false}>
      <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">Le mensonge de Mathis</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13.5px] text-[var(--fg-soft)]">
            <Pill tone="neutral">{SCENES.length} plans</Pill>
            <Pill tone="neutral">60 s</Pill>
            <span>Régénérations gratuites : {FREE_REGEN - regen} / {FREE_REGEN}</span>
          </p>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-5 pb-28 lg:grid-cols-[290px_minmax(0,1fr)_300px]">
        {/* ---- colonne gauche : les plans ---- */}
        <Card className="order-2 max-h-[440px] overflow-y-auto p-2 lg:order-1">
          {SCENES.map((s, i) => (
            <button key={s.id} onClick={() => setActive(i)}
              className={cn('mb-1 flex w-full gap-3 rounded-[10px] p-2.5 text-left transition-colors',
                i === active ? 'bg-[#ffe4ea]' : 'hover:bg-black/[0.035]')}>
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-[8px] text-[12px] font-bold',
                i === active ? 'bg-[var(--color-accent)] text-white' : 'bg-black/[0.05] text-[var(--fg-soft)]')}>
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{s.line}</span>
                <span className="mt-0.5 block text-[11.5px] text-[var(--fg-soft)]">
                  {s.camera} · {((s.endMs - s.startMs) / 1000).toFixed(1)} s
                </span>
              </span>
            </button>
          ))}
        </Card>

        {/* ---- centre : aperçu 9:16 ---- */}
        <div className="order-1 lg:order-2">
          <Card className="overflow-hidden">
            {/* Hauteur plafonnée : en 9:16 l'aperçu pousse sinon le lecteur
                audio hors de l'écran et sous la barre de lancement. */}
            <div className="mx-auto aspect-[9/16] w-full max-w-[250px] bg-black lg:max-w-[232px]">
              <video className="h-full w-full object-cover" src="/exemples/demo.mp4"
                     poster="/exemples/poster-1.jpg" muted loop playsInline autoPlay />
            </div>
          </Card>
          <Card className="mt-3 flex items-center gap-3 p-3">
            <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-accent)] text-white"
                    aria-label="Écouter la voix off">
              <Play size={16} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08]">
                <div className="h-full w-[38%] rounded-full bg-[var(--color-accent)]" />
              </div>
              <p className="mt-1.5 truncate text-[12px] text-[var(--fg-soft)]">
                Voix Guillaume · 0:03 / 0:08
              </p>
            </div>
            <Button variant="outline" onClick={() => setRegen((r) => Math.min(FREE_REGEN, r + 1))}>
              <Mic size={14} /> <span className="hidden sm:inline">Régénérer la voix</span>
            </Button>
          </Card>
        </div>

        {/* ---- colonne droite : réglages du plan ---- */}
        <Card className="order-3 p-4">
          <p className="text-[13px] font-bold uppercase tracking-wider text-[var(--fg-soft)]">
            Plan {active + 1}
          </p>

          <label htmlFor="line" className="mt-4 block text-[13px] font-semibold">Réplique</label>
          <textarea id="line" rows={3} defaultValue={scene.line} key={scene.id}
            className="mt-1.5 w-full resize-none rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-2.5 text-[13.5px] leading-relaxed outline-none focus:border-[var(--color-accent)]" />

          <dl className="mt-4 space-y-2.5 text-[13px]">
            <Row icon={<MapPin size={14} />} k="Décor" v={scene.set} />
            <Row icon={<Camera size={14} />} k="Plan" v={scene.camera} />
            <Row icon={<Users size={14} />} k="Personnages" v={scene.chars.join(', ') || '—'} />
          </dl>

          <Button variant="outline" className="mt-5 w-full"
                  onClick={() => setRegen((r) => Math.min(FREE_REGEN, r + 1))}>
            <RefreshCw size={14} /> Régénérer cette scène
          </Button>
          <p className="mt-2 text-center text-[11.5px] text-[var(--fg-soft)]">
            Gratuit · {FREE_REGEN - regen} restantes
          </p>
        </Card>
      </div>

      {/* ---- barre de lancement ---- */}
      <Card className="sticky bottom-4 mt-5 flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <p className="flex items-center gap-2 text-[15px] font-bold">
            <Coins size={16} className="text-[var(--color-teal)]" /> {COST} crédits au lancement
          </p>
          <p className="mt-0.5 text-[12.5px] text-[var(--fg-soft)]">
            C’est maintenant que les crédits sont débités. Si le rendu échoue, ils te sont rendus.
          </p>
        </div>
        <Button size="lg" href="/app/p/v_8f21?render=1" disabled={!enough}>
          <Wand2 size={16} /> Générer la vidéo
        </Button>
      </Card>
    </AppShell>
  );
}

function Row({ icon, k, v }: { icon: React.ReactNode; k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-[var(--fg-soft)]">{icon} {k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}
