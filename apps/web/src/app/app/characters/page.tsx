'use client';
import { useState } from 'react';
import { Plus, Glasses } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button, Card } from '@/components/ui';
import { CHARACTERS } from '@/lib/fixtures';
import { HAIRSTYLES } from '@storybloc/shared';
import { cn } from '@/lib/ui';

const SKINS = ['#f0c39b', '#e8b89b', '#c98f63', '#8d5a3b', '#5e3a27'];
const OUTFITS = ['#e8573f', '#3f7fe8', '#2fae6d', '#e8b53f', '#8b5fd6', '#d6568f'];
const HAIR_LABELS: Record<string, string> = {
  short: 'Courts', bob: 'Carré', ponytail: 'Queue de cheval', buzz: 'Rasés', curly: 'Bouclés',
};

export default function Characters() {
  const [sel, setSel] = useState(0);
  const [draft, setDraft] = useState(CHARACTERS[0]!);

  return (
    <AppShell cta={false}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Personnages</h1>
          <p className="mt-1 text-[14.5px] text-[var(--fg-soft)]">
            Ils gardent leur apparence d’une vidéo à l’autre.
          </p>
        </div>
        <Button variant="outline"><Plus size={16} /> Nouveau personnage</Button>
      </div>

      {/* items-start : sinon les cartes s'étirent sur la hauteur de la
          colonne de réglages et les avatars flottent au milieu du vide. */}
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
          {CHARACTERS.map((c, i) => (
            <button key={c.id} onClick={() => { setSel(i); setDraft(c); }}
              className={cn('self-start rounded-[14px] border bg-[var(--surface)] p-4 text-center transition-colors',
                i === sel ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]' : 'border-[var(--line)] hover:border-[var(--fg-soft)]')}>
              <Avatar c={c} />
              <p className="mt-3 text-[14px] font-semibold">{c.name}</p>
              <p className="mt-0.5 text-[12px] text-[var(--fg-soft)]">{HAIR_LABELS[c.hair]}</p>
            </button>
          ))}
        </div>

        <Card className="h-fit p-5">
          <p className="text-[13px] font-bold uppercase tracking-wider text-[var(--fg-soft)]">Apparence</p>
          <div className="mt-4 grid place-items-center rounded-[12px] bg-[#f2efe6] py-6">
            <Avatar c={draft} big />
          </div>

          <label htmlFor="nom" className="mt-5 block text-[13px] font-semibold">Nom</label>
          <input id="nom" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="mt-1.5 h-10 w-full rounded-[8px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] outline-none focus:border-[var(--color-accent)]" />

          <Swatches label="Peau" values={SKINS} active={draft.skin}
                    onPick={(v) => setDraft({ ...draft, skin: v })} />
          <Swatches label="Couleur de haut" values={OUTFITS} active={draft.outfitColor}
                    onPick={(v) => setDraft({ ...draft, outfitColor: v })} />

          <p className="mt-5 text-[13px] font-semibold">Cheveux</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {HAIRSTYLES.map((h) => (
              <button key={h} onClick={() => setDraft({ ...draft, hair: h })}
                className={cn('rounded-full border px-3 py-1.5 text-[12.5px] font-medium',
                  draft.hair === h ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white' : 'border-[var(--line)]')}>
                {HAIR_LABELS[h] ?? h}
              </button>
            ))}
          </div>

          <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-[14px]">
            <input type="checkbox" checked={draft.glasses}
                   onChange={(e) => setDraft({ ...draft, glasses: e.target.checked })}
                   className="h-4 w-4 accent-[var(--color-accent)]" />
            <Glasses size={15} className="text-[var(--fg-soft)]" /> Lunettes
          </label>

          <Button className="mt-6 w-full" size="lg">Enregistrer</Button>
        </Card>
      </div>
    </AppShell>
  );
}

/* Aperçu du personnage, dessiné avec les mêmes paramètres que le moteur de
   rendu : peau, cheveux, couleur de haut, lunettes. Proportions volontairement
   distinctes de tout avatar de jeu existant. */
function Avatar({ c, big = false }: { c: typeof CHARACTERS[number]; big?: boolean }) {
  const s = big ? 118 : 74;
  return (
    <svg width={s} height={s * 1.15} viewBox="0 0 100 115" aria-hidden="true">
      <ellipse cx="50" cy="110" rx="26" ry="4" fill="#000" opacity="0.1" />
      <rect x="31" y="56" width="38" height="36" rx="8" fill={c.outfitColor} />
      <rect x="37" y="90" width="11" height="18" rx="4" fill={c.outfitColor} opacity="0.72" />
      <rect x="52" y="90" width="11" height="18" rx="4" fill={c.outfitColor} opacity="0.72" />
      <rect x="20" y="58" width="10" height="24" rx="4" fill={c.outfitColor} />
      <rect x="70" y="58" width="10" height="24" rx="4" fill={c.outfitColor} />
      <rect x="29" y="16" width="42" height="42" rx="11" fill={c.skin} />
      {c.hair === 'buzz' && <rect x="29" y="13" width="42" height="12" rx="6" fill={c.hairColor} />}
      {c.hair === 'short' && <rect x="27" y="11" width="46" height="16" rx="7" fill={c.hairColor} />}
      {c.hair === 'bob' && <><rect x="25" y="11" width="50" height="18" rx="8" fill={c.hairColor} /><rect x="25" y="20" width="50" height="26" rx="6" fill={c.hairColor} opacity="0.95" /><rect x="33" y="20" width="34" height="18" rx="4" fill={c.skin} /></>}
      {c.hair === 'ponytail' && <><rect x="27" y="11" width="46" height="15" rx="7" fill={c.hairColor} /><rect x="67" y="22" width="11" height="26" rx="5" fill={c.hairColor} /></>}
      {c.hair === 'curly' && <><rect x="24" y="9" width="52" height="17" rx="8" fill={c.hairColor} /><circle cx="29" cy="20" r="7" fill={c.hairColor} /><circle cx="71" cy="20" r="7" fill={c.hairColor} /></>}
      <ellipse cx="41" cy="36" rx="3.4" ry="4.2" fill="#1a1a22" />
      <ellipse cx="59" cy="36" rx="3.4" ry="4.2" fill="#1a1a22" />
      <path d="M42 46 q8 6 16 0" stroke="#1a1a22" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {c.glasses && <rect x="33" y="31" width="34" height="9" rx="3" fill="none" stroke="#2b2b33" strokeWidth="2.4" />}
    </svg>
  );
}

function Swatches({ label, values, active, onPick }: {
  label: string; values: string[]; active: string; onPick: (v: string) => void;
}) {
  return (
    <>
      <p className="mt-5 text-[13px] font-semibold">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {values.map((v) => (
          <button key={v} onClick={() => onPick(v)} aria-label={`Couleur ${v}`}
            className={cn('h-8 w-8 rounded-full border-2 transition-transform',
              active === v ? 'scale-110 border-[var(--fg)]' : 'border-transparent')}
            style={{ background: v }} />
        ))}
      </div>
    </>
  );
}
