'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Glasses, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { HAIRSTYLES, characterStyleSchema, type CharacterStyle } from '@storybloc/shared';
import { CharacterPreview } from '@/components/app/character-preview';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FieldError, Input, Label } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import type { CharacterRow } from '@/lib/supabase/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { deleteCharacter, saveCharacter } from './actions';

const C = fr.characters;
const SKINS = ['#f5d0b5', '#e8b89b', '#d9a07a', '#c98f63', '#a86f4c', '#7a4e35', '#5a3a28'];
const HAIR = ['#1f1a17', '#3a2a22', '#6b4423', '#a0652f', '#d6a75b', '#b8452f', '#8a8f99'];
const OUTFITS = ['#e8573f', '#e0144a', '#f2a33a', '#2fae6d', '#00a5a8', '#3f7fe8', '#7b5cd6', '#2b2b33'];

const toStyle = (r: CharacterRow): CharacterStyle => ({
  name: r.name,
  skin: r.skin,
  hair: (HAIRSTYLES as readonly string[]).includes(r.hair) ? (r.hair as CharacterStyle['hair']) : 'short',
  hairColor: r.hair_color,
  outfitColor: r.outfit_color,
  glasses: r.glasses,
});

/** Nuancier : pastilles prédéfinies (radio natif) + couleur libre. */
function Swatches({ legend, value, onChange, palette }: { legend: string; value: string; onChange: (v: string) => void; palette: string[] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {palette.map((c) => (
          <label key={c} className="relative cursor-pointer">
            <input type="radio" className="peer sr-only" name={legend} checked={value.toLowerCase() === c} onChange={() => onChange(c)} aria-label={`${legend} ${c}`} />
            <span
              className="block size-8 rounded-full border border-line-strong ring-offset-2 ring-offset-raised transition peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60"
              style={{ background: c }}
            />
          </label>
        ))}
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label={`${legend} : ${C.custom}`} />
          {C.custom}
        </label>
      </div>
    </fieldset>
  );
}

function CharacterForm({ initial, id, onDone }: { initial: CharacterStyle; id: string | null; onDone: (msg?: string) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Entrée et sortie diffèrent : `glasses` a une valeur par défaut dans le schéma.
  const { control, register, handleSubmit, formState } = useForm<z.input<typeof characterStyleSchema>, unknown, CharacterStyle>({
    resolver: zodResolver(characterStyleSchema),
    defaultValues: initial,
  });
  const watched = useWatch({ control });
  const style = { ...initial, ...watched, glasses: Boolean(watched.glasses) } as CharacterStyle;

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        start(async () => {
          const res = await saveCharacter({ id, style: values });
          if (res.ok) onDone(res.fixture ? fr.preview.notSaved : undefined);
          else setError(res.message);
        }),
      )}
      className="mt-5 grid gap-6 sm:grid-cols-[9rem_1fr]"
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface p-3 sm:self-start">
        <CharacterPreview style={style} className="w-28" />
        <p className="text-center text-[11px] text-subtle">{C.previewNote}</p>
      </div>
      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="ch-name">{C.name}</Label>
          <Input id="ch-name" maxLength={24} placeholder={C.namePlaceholder} aria-invalid={formState.errors.name ? true : undefined} {...register('name')} />
          {formState.errors.name && <FieldError>{formState.errors.name.message}</FieldError>}
        </div>
        <Controller control={control} name="skin" render={({ field }) => <Swatches legend={C.skin} value={field.value} onChange={field.onChange} palette={SKINS} />} />
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{C.hair}</legend>
          <Controller
            control={control}
            name="hair"
            render={({ field }) => <Pills label={C.hair} size="sm" wrap value={field.value} onChange={field.onChange} options={HAIRSTYLES.map((h) => ({ value: h, label: C.hairstyles[h] }))} />}
          />
        </fieldset>
        <Controller control={control} name="hairColor" render={({ field }) => <Swatches legend={C.hairColor} value={field.value} onChange={field.onChange} palette={HAIR} />} />
        <Controller control={control} name="outfitColor" render={({ field }) => <Swatches legend={C.outfit} value={field.value} onChange={field.onChange} palette={OUTFITS} />} />
        <label className="flex items-center gap-2.5 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-[rgb(var(--accent))]" {...register('glasses')} />
          <Glasses aria-hidden className="size-4 text-muted" /> {C.glasses}
        </label>
        {error && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone()}>
            {C.cancel}
          </Button>
          <Button type="submit" size="md" disabled={pending}>
            {pending ? C.saving : C.save}
          </Button>
        </div>
      </div>
    </form>
  );
}

const NEW: CharacterStyle = { name: '', skin: '#e8b89b', hair: 'short', hairColor: '#3a2a22', outfitColor: '#3f7fe8', glasses: false };

export function CharacterManager({ characters, limit }: { characters: CharacterRow[]; limit: number }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: string | null; style: CharacterStyle } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const full = characters.length >= limit;

  const close = (msg?: string) => {
    setEditing(null);
    if (msg) setNotice(msg);
    router.refresh();
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {Number.isFinite(limit) && (full ? t(C.limitReached, { n: limit }) : t(C.limit, { n: limit }))}{' '}
          {full && (
            <Link href="/app/abonnement" className="font-semibold text-fg underline-offset-2 hover:underline">
              {C.upgrade}
            </Link>
          )}
        </p>
        <Button size="md" disabled={full} onClick={() => setEditing({ id: null, style: NEW })}>
          <Plus aria-hidden /> {C.create}
        </Button>
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-teal/30 bg-teal-soft px-3.5 py-2.5 text-sm text-teal">
          {notice}
        </p>
      )}

      {characters.length === 0 ? (
        <div className="mx-auto mt-6 flex max-w-md flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <Users aria-hidden className="size-7" />
          </span>
          <h2 className="h3 mt-5">{C.emptyTitle}</h2>
          <p className="mt-2 text-sm text-muted">{C.emptyText}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {characters.map((ch) => {
            const style = toStyle(ch);
            return (
              <li key={ch.id}>
                <Card interactive className="flex h-full flex-col items-center p-4 text-center">
                  <CharacterPreview style={style} className="w-24" />
                  <p className="mt-3 font-semibold">{ch.name}</p>
                  <div className="mt-2 flex gap-1.5" aria-hidden>
                    {[ch.skin, ch.hair_color, ch.outfit_color].map((c, i) => (
                      <span key={i} className="size-3.5 rounded-full border border-line-strong" style={{ background: c }} />
                    ))}
                  </div>
                  <div className="mt-4 flex gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ id: ch.id, style })} aria-label={`${C.edit} ${ch.name}`}>
                      <Pencil aria-hidden /> {C.edit}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      aria-label={`${C.delete} ${ch.name}`}
                      onClick={() => {
                        if (!window.confirm(t(C.deleteConfirm, { name: ch.name }))) return;
                        start(async () => {
                          const res = await deleteCharacter(ch.id);
                          setNotice(res.ok ? (res.fixture ? fr.preview.notSaved : null) : res.message);
                          router.refresh();
                        });
                      }}
                      className={cn('text-muted hover:text-accent-ink')}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <DialogContent title={editing.id ? `${C.edit} ${editing.style.name}` : C.create} className="max-h-[90dvh] max-w-2xl overflow-y-auto">
            <CharacterForm initial={editing.style} id={editing.id} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
