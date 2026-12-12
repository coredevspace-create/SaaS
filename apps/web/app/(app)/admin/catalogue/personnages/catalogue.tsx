'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImageUp, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { ACCESSORIES, HAIRSTYLES, OUTFITS } from '@storybloc/shared';
import { CharacterPreview } from '@/components/app/character-preview';
import { EmptyState } from '@/components/app/empty-state';
import { SelecteurVoix } from '@/components/voices/selecteur';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FieldError, Input, Label } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { useToast } from '@/components/ui/toast';
import { AGES, GENRES, type Age, type Genre, type ModeleAdministre, type Reglages } from '@/lib/catalogue/types';
import type { Voix } from '@/lib/voices/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { basculerActif, deplacer, deposerImage, enregistrerModele, supprimerModele } from './actions';

const A = fr.catalogue;
const C = fr.characters;
const SKINS = ['#f5d0b5', '#e8b89b', '#d9a07a', '#c98f63', '#a86f4c', '#7a4e35', '#5a3a28'];
const CHEVEUX = ['#1f1a17', '#3a2a22', '#6b4423', '#a0652f', '#d6a75b', '#b8452f', '#8a8f99', '#c9c4bd'];
const HAUTS = ['#e8573f', '#e0144a', '#f2a33a', '#2fae6d', '#00a5a8', '#3f7fe8', '#7b5cd6', '#2b2b33'];

const VIDE: Reglages = {
  skin: '#e8b89b',
  hair: 'short',
  hairColor: '#3a2a22',
  outfitColor: '#3f7fe8',
  glasses: false,
  outfit: 'tshirt',
  accessory: 'none',
  lashes: false,
  lipstick: false,
};

/** Nuancier : pastilles prédéfinies + couleur libre. */
function Nuancier({ legend, value, onChange, palette }: { legend: string; value: string; onChange: (v: string) => void; palette: string[] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold">{legend}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        {palette.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value.toLowerCase() === c}
            onClick={() => onChange(c)}
            style={{ background: c }}
            className={cn('size-6 rounded-full border transition', value.toLowerCase() === c ? 'border-fg ring-2 ring-accent/40' : 'border-line')}
          />
        ))}
        <label className="ml-1 inline-flex items-center gap-1 text-[11px] text-subtle">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-6 cursor-pointer rounded border border-line bg-transparent p-0" />
          {A.custom}
        </label>
      </div>
    </fieldset>
  );
}

function Formulaire({ modele, voix, onDone }: { modele: ModeleAdministre | null; voix: Voix[]; onDone: (enregistre: boolean) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState(modele?.slug ?? '');
  const [nom, setNom] = useState(modele?.nom ?? '');
  const [genre, setGenre] = useState<Genre>(modele?.genre ?? 'fille');
  const [age, setAge] = useState<Age>(modele?.age ?? 'ado');
  const [r, setR] = useState<Reglages>(modele?.reglages ?? VIDE);
  const [voice, setVoice] = useState<string | null>(modele?.voix ?? null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await enregistrerModele({
            id: modele?.id ?? null,
            slug,
            name: nom,
            gender: genre,
            age_bracket: age,
            style: r,
            voice,
          });
          if (res.ok) onDone(true);
          else setError(res.message);
        });
      }}
      className="mt-5 grid gap-6 sm:grid-cols-[11rem_1fr]"
    >
      {/* L'illustration et l'aperçu du moteur, côte à côte. C'est la raison
          d'être de cet écran : régler les six valeurs EN FACE de l'image,
          une fois, au lieu de les deviner à chaque utilisation. */}
      <div className="space-y-2 sm:self-start">
        <div className="grid grid-cols-2 gap-2">
          <div className="relative aspect-3/4 overflow-hidden rounded-xl border border-line bg-surface">
            {modele?.image ? (
              <Image src={modele.image} alt={A.image} fill unoptimized className="object-cover" sizes="88px" />
            ) : (
              <div className="flex h-full items-center justify-center px-1 text-center text-[10px] text-subtle">{A.imageMissing}</div>
            )}
          </div>
          <div className="flex aspect-3/4 items-center justify-center rounded-xl border border-line bg-surface p-1.5">
            <CharacterPreview style={r} className="h-full" />
          </div>
        </div>
        <p className="text-[11px] text-subtle">{A.compare}</p>
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cat-slug">{A.slug}</Label>
            <Input id="cat-slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={60} placeholder="ado-fille-01" />
            <p className="text-[11px] text-subtle">{A.slugHelp}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-nom">{A.name}</Label>
            <Input id="cat-nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={24} placeholder="Léa" />
            <p className="text-[11px] text-subtle">{A.nameHelp}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">{A.gender}</legend>
            <Pills label={A.gender} size="sm" wrap value={genre} onChange={(v) => setGenre(v as Genre)} options={GENRES.map((g) => ({ value: g, label: C.genders[g] }))} />
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">{A.age}</legend>
            <Pills label={A.age} size="sm" wrap value={age} onChange={(v) => setAge(v as Age)} options={AGES.map((a) => ({ value: a, label: C.ages[a] }))} />
          </fieldset>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold">{A.settings}</legend>
          <p className="text-[11px] text-subtle">{A.settingsHelp}</p>
          <Nuancier legend={A.skin} value={r.skin} onChange={(v) => setR({ ...r, skin: v })} palette={SKINS} />
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">{A.hair}</legend>
            <Pills label={A.hair} size="sm" wrap value={r.hair} onChange={(v) => setR({ ...r, hair: v as Reglages['hair'] })} options={HAIRSTYLES.map((h) => ({ value: h, label: C.hairstyles[h] }))} />
          </fieldset>
          <Nuancier legend={A.hairColor} value={r.hairColor} onChange={(v) => setR({ ...r, hairColor: v })} palette={CHEVEUX} />
          <Nuancier legend={A.outfit} value={r.outfitColor} onChange={(v) => setR({ ...r, outfitColor: v })} palette={HAUTS} />
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">{A.outfitKind}</legend>
            <Pills label={A.outfitKind} size="sm" wrap value={r.outfit} onChange={(v) => setR({ ...r, outfit: v as Reglages['outfit'] })} options={OUTFITS.map((o) => ({ value: o, label: C.outfits[o] }))} />
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">{A.accessory}</legend>
            <Pills label={A.accessory} size="sm" wrap value={r.accessory} onChange={(v) => setR({ ...r, accessory: v as Reglages['accessory'] })} options={ACCESSORIES.map((a) => ({ value: a, label: C.accessories[a] }))} />
          </fieldset>
          {/* Trois cases plutôt que trois listes : ce sont des variantes de
              dessin qui s'ajoutent, et elles se combinent librement. */}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="flex items-center gap-2.5 text-xs font-semibold">
              <input type="checkbox" className="size-4 accent-[rgb(var(--accent))]" checked={r.glasses} onChange={(e) => setR({ ...r, glasses: e.target.checked })} />
              {A.glasses}
            </label>
            <label className="flex items-center gap-2.5 text-xs font-semibold">
              <input type="checkbox" className="size-4 accent-[rgb(var(--accent))]" checked={r.lashes} onChange={(e) => setR({ ...r, lashes: e.target.checked })} />
              {A.lashes}
            </label>
            <label className="flex items-center gap-2.5 text-xs font-semibold">
              <input type="checkbox" className="size-4 accent-[rgb(var(--accent))]" checked={r.lipstick} onChange={(e) => setR({ ...r, lipstick: e.target.checked })} />
              {A.lipstick}
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{A.voice}</legend>
          {voix.length > 0 ? (
            <>
              <label className="mb-2 flex items-center gap-2.5 text-sm">
                <input type="radio" name="cat-voice-none" className="size-4 accent-[rgb(var(--accent))]" checked={voice === null} onChange={() => setVoice(null)} />
                {A.voiceNone}
              </label>
              <SelecteurVoix voix={voix} valeur={voice} onChange={setVoice} nom="cat-voice" colonnes={1} />
            </>
          ) : (
            <p className="text-sm text-muted">{A.voiceNone}</p>
          )}
        </fieldset>

        {error && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone(false)}>
            {A.cancel}
          </Button>
          <Button type="submit" size="md" disabled={pending || !slug.trim() || !nom.trim()}>
            {pending ? A.saving : A.save}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Le bouton de dépôt : un `input file` caché derrière un bouton lisible. */
function Depot({ id, remplace, onFait }: { id: string; remplace: boolean; onFait: (m: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/webp,image/png,image/jpeg"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          const form = new FormData();
          form.set('image', f);
          start(async () => {
            const res = await deposerImage(id, form);
            onFait(res.ok ? null : res.message);
          });
        }}
      />
      <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => ref.current?.click()}>
        <ImageUp aria-hidden /> {pending ? A.imageSending : remplace ? A.imageReplace : A.imageSend}
      </Button>
    </>
  );
}

export function CatalogueModeles({ modeles, voix }: { modeles: ModeleAdministre[]; voix: Voix[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<ModeleAdministre | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const actives = modeles.filter((m) => m.active).length;

  const agir = (f: () => Promise<{ ok: boolean; message?: string }>, succes: string) =>
    start(async () => {
      const res = await f();
      if (res.ok) {
        setErreur(null);
        toast(succes, 'ok');
      } else setErreur(res.message ?? null);
      router.refresh();
    });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t(A.countAll, { n: modeles.length, actives })}</p>
        <Button size="md" onClick={() => setEditing(null)}>
          <Plus aria-hidden /> {A.add}
        </Button>
      </div>

      {erreur && (
        <p role="alert" className="rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {erreur}
        </p>
      )}

      {modeles.length === 0 ? (
        <EmptyState icon={Users} title={A.emptyTitle} text={A.emptyText} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {modeles.map((m, i) => (
            <li key={m.id}>
              <Card className="flex h-full gap-3 p-3">
                <div className="relative aspect-3/4 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                  {m.image ? (
                    <Image src={m.image} alt={m.nom} fill unoptimized className="object-cover" sizes="80px" />
                  ) : (
                    <div className="flex h-full items-center justify-center p-1.5">
                      <CharacterPreview style={m.reglages} className="h-full opacity-60" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{m.nom}</p>
                      <p className="truncate font-mono text-[11px] text-subtle">{m.slug}</p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        m.active ? 'bg-gain-soft text-gain' : 'bg-surface text-subtle',
                      )}
                    >
                      {m.active ? A.published : A.draft}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {C.genders[m.genre]} · {C.ages[m.age]}
                    {!m.image && <span className="text-warn"> · {A.imageMissing}</span>}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Depot id={m.id} remplace={Boolean(m.image)} onFait={(msg) => {
                      setErreur(msg);
                      if (!msg) toast(A.saved, 'ok');
                      router.refresh();
                    }} />
                    <Button variant="secondary" size="sm" onClick={() => setEditing(m)}>
                      <Pencil aria-hidden /> {A.edit}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      onClick={() => agir(() => basculerActif(m.id, !m.active), A.saved)}
                    >
                      {m.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {m.active ? A.unpublish : A.publish}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={A.up} disabled={pending || i === 0} onClick={() => agir(() => deplacer(m.id, 'haut'), A.saved)}>
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={A.down} disabled={pending || i === modeles.length - 1} onClick={() => agir(() => deplacer(m.id, 'bas'), A.saved)}>
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${A.delete} ${m.nom}`}
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm(t(A.deleteConfirm, { name: m.nom }))) return;
                        agir(() => supprimerModele(m.id), A.deleted);
                      }}
                      className="text-muted hover:text-accent-ink"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)}>
        {editing !== undefined && (
          <DialogContent title={editing ? `${A.edit} — ${editing.nom}` : A.add} className="max-h-[90dvh] max-w-3xl overflow-y-auto">
            <Formulaire
              modele={editing}
              voix={voix}
              onDone={(enregistre) => {
                setEditing(undefined);
                if (enregistre) toast(A.saved, 'ok');
                router.refresh();
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
