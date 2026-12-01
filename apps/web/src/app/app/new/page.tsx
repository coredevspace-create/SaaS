'use client';
import { useState } from 'react';
import { Coins, Play, Sparkles, ArrowRight } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Card, Pill } from '@/components/ui';
import { CREDITS, TONES, VOICES, SETS } from '@/lib/fixtures';
import { creditsFor, cn } from '@/lib/ui';

const DUREES = [30, 60, 90, 120];

/* Les deux styles relevés pendant le spike. L'aperçu doit être FIDÈLE :
   un simple nom ne permet pas de choisir. */
const CAPTIONS = [
  { id: 'reference', label: 'Un mot', desc: 'Blanc, contour fin' },
  { id: 'karaoke', label: 'Karaoké', desc: 'Mot actif en jaune' },
] as const;

export default function NewVideo() {
  const [idea, setIdea] = useState('');
  const [duration, setDuration] = useState(60);
  const [tone, setTone] = useState('emouvant');
  const [voice, setVoice] = useState('guillaume');
  const [set, setSet] = useState('classroom_day');
  const [caption, setCaption] = useState<'reference' | 'karaoke'>('reference');
  const [quality, setQuality] = useState(false);

  const cost = creditsFor(duration, quality);
  const enough = CREDITS.balance >= cost;
  const ready = idea.trim().length >= 10 && enough;

  return (
    <AppShell cta={false}>
      {/* pb-28 : la barre de coût est collante, le contenu doit pouvoir
          défiler dessous au lieu de passer derrière. */}
      <div className="mx-auto max-w-[760px] pb-28">
        <h1 className="text-[28px] font-bold tracking-[-0.02em]">Nouvelle vidéo</h1>
        <p className="mt-1 text-[14.5px] text-[var(--fg-soft)]">
          Écris ton idée. Le reste a des valeurs par défaut qui marchent.
        </p>

        <Card className="mt-6 p-5 sm:p-6">
          <label htmlFor="idea" className="block text-[14px] font-bold">Ton idée</label>
          <p className="mb-2 mt-0.5 text-[13px] text-[var(--fg-soft)]">
            Une à trois phrases. Dis ce qui se passe et comment ça finit.
          </p>
          <textarea
            id="idea" rows={4} value={idea} onChange={(e) => setIdea(e.target.value)}
            placeholder="Un élève invente chaque jour une vie extraordinaire pour impressionner sa classe, jusqu'au jour où quelqu'un vérifie."
            className="w-full resize-none rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3.5 text-[15px] leading-relaxed outline-none placeholder:text-[var(--fg-soft)]/65 focus:border-[var(--color-accent)]"
          />

          <Field label="Durée">
            <div className="flex flex-wrap gap-2">
              {DUREES.map((d) => (
                <Chip key={d} active={duration === d} onClick={() => setDuration(d)}>
                  {d} s <span className="opacity-55">· {creditsFor(d, quality)} cr.</span>
                </Chip>
              ))}
            </div>
          </Field>

          <Field label="Ton">
            <div className="flex flex-wrap gap-2">
              {TONES.map((t) => (
                <Chip key={t.id} active={tone === t.id} onClick={() => setTone(t.id)}>{t.label}</Chip>
              ))}
            </div>
          </Field>

          <Field label="Voix">
            <div className="grid gap-2 sm:grid-cols-3">
              {VOICES.map((v) => (
                <button key={v.id} type="button" onClick={() => setVoice(v.id)}
                  className={cn('rounded-[10px] border p-3 text-left transition-colors',
                    voice === v.id ? 'border-[var(--color-accent)] bg-[#ffe4ea]' : 'border-[var(--line)] hover:border-[var(--fg-soft)]')}>
                  <span className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">{v.name}</span>
                    <Play size={14} className="text-[var(--color-accent)]" />
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[var(--fg-soft)]">{v.desc}</span>
                </button>
              ))}
            </div>
          </Field>

          <Field label="Décor">
            <div className="flex flex-wrap gap-2">
              {SETS.map((s) => (
                <Chip key={s.id} active={set === s.id} disabled={s.soon}
                      onClick={() => !s.soon && setSet(s.id)}>
                  {s.label}{s.soon && <span className="ml-1.5 opacity-60">bientôt</span>}
                </Chip>
              ))}
            </div>
          </Field>

          <Field label="Sous-titres">
            <div className="grid gap-2 sm:grid-cols-2">
              {CAPTIONS.map((c) => (
                <button key={c.id} type="button" onClick={() => setCaption(c.id)}
                  className={cn('overflow-hidden rounded-[10px] border text-left transition-colors',
                    caption === c.id ? 'border-[var(--color-accent)]' : 'border-[var(--line)] hover:border-[var(--fg-soft)]')}>
                  {/* Aperçu fidèle, pas un nom : c'est ce qui permet de choisir. */}
                  <span className="grid h-[88px] place-items-center bg-[#1b1a24]">
                    {c.id === 'reference' ? (
                      <span className="text-[22px] font-extrabold text-white"
                            style={{ WebkitTextStroke: '3px #000', paintOrder: 'stroke fill', textShadow: '0 3px 6px rgba(0,0,0,.5)' }}>
                        croyait
                      </span>
                    ) : (
                      <span className="flex gap-1.5 text-[20px] font-black uppercase italic">
                        <span className="text-[#ffd400]" style={{ WebkitTextStroke: '5px #000', paintOrder: 'stroke fill' }}>plus</span>
                        <span className="text-white" style={{ WebkitTextStroke: '5px #000', paintOrder: 'stroke fill' }}>personne</span>
                      </span>
                    )}
                  </span>
                  <span className="block px-3 py-2.5">
                    <span className="text-[13.5px] font-semibold">{c.label}</span>
                    <span className="ml-1.5 text-[12px] text-[var(--fg-soft)]">{c.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </Field>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-[10px] border border-[var(--line)] p-3.5">
            <input type="checkbox" checked={quality} onChange={(e) => setQuality(e.target.checked)}
                   className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" />
            <span>
              <span className="flex items-center gap-2 text-[14px] font-semibold">
                <Sparkles size={14} className="text-[var(--color-accent)]" /> Mode qualité maximale
              </span>
              <span className="mt-0.5 block text-[12.5px] text-[var(--fg-soft)]">
                Écriture plus fine et mise en scène plus variée. Consomme 1,5 fois plus de crédits.
              </span>
            </span>
          </label>
        </Card>

        {/* Barre de coût : le débit n'a lieu qu'au rendu final, il faut le dire. */}
        <Card className="sticky bottom-4 mt-5 flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <p className="flex items-center gap-2 text-[15px] font-bold">
              <Coins size={16} className="text-[var(--color-teal)]" />
              {cost} crédit{cost > 1 ? 's' : ''} pour cette vidéo
            </p>
            <p className="mt-0.5 text-[12.5px] text-[var(--fg-soft)]">
              {enough
                ? <>Solde après rendu : {CREDITS.balance - cost} crédits · débités seulement au rendu final</>
                : <span className="font-semibold text-[var(--color-accent)]">
                    Il te manque {cost - CREDITS.balance} crédit{cost - CREDITS.balance > 1 ? 's' : ''}.{' '}
                    <a href="/app/billing" className="underline">Recharger</a>
                  </span>}
            </p>
          </div>
          <Button size="lg" disabled={!ready} href={ready ? '/app/p/v_6a93' : undefined}>
            Générer le storyboard <ArrowRight size={16} />
          </Button>
        </Card>

        <p className="mt-3 text-center text-[12.5px] text-[var(--fg-soft)]">
          Gratuit à cette étape. Tu pourras tout corriger avant de lancer le rendu.
        </p>
      </div>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <p className="mb-2 text-[14px] font-bold">{label}</p>
      {children}
    </div>
  );
}

function Chip({ active, onClick, disabled, children }: {
  active: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={cn('rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors',
        disabled ? 'cursor-not-allowed border-dashed border-[var(--line)] text-[var(--fg-soft)]/70'
        : active ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                 : 'border-[var(--line)] text-[var(--fg)] hover:border-[var(--fg-soft)]')}>
      {children}
    </button>
  );
}
