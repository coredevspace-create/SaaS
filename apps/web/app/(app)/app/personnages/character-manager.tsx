'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Glasses, ImageIcon, Pencil, Plus, Sparkles, Trash2, Users, Wand2 } from 'lucide-react';
import { HAIRSTYLES, characterStyleSchema, type CharacterStyle } from '@storybloc/shared';
import { CharacterPreview } from '@/components/app/character-preview';
import { EmptyState } from '@/components/app/empty-state';
import { PageHeader } from '@/components/app/page-header';
import { SelecteurVoix } from '@/components/voices/selecteur';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FieldError, Input, Label } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { useToast } from '@/components/ui/toast';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, OPTIONS, descriptionDepuisOptions, type Categorie } from '@/lib/characters/style';
import type { Fiche, Historique } from '@/lib/characters/types';
import type { Voix } from '@/lib/voices/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { choisirImage, deleteCharacter, genererFiche, historique, saveCharacter, suggererStyle } from './actions';

const C = fr.characters;
const SKINS = ['#f5d0b5', '#e8b89b', '#d9a07a', '#c98f63', '#a86f4c', '#7a4e35', '#5a3a28'];
const HAIR = ['#1f1a17', '#3a2a22', '#6b4423', '#a0652f', '#d6a75b', '#b8452f', '#8a8f99'];
const OUTFITS = ['#e8573f', '#e0144a', '#f2a33a', '#2fae6d', '#00a5a8', '#3f7fe8', '#7b5cd6', '#2b2b33'];

const toStyle = (f: Fiche): CharacterStyle => ({
  name: f.row.name,
  skin: f.row.skin,
  hair: (HAIRSTYLES as readonly string[]).includes(f.row.hair) ? (f.row.hair as CharacterStyle['hair']) : 'short',
  hairColor: f.row.hair_color,
  outfitColor: f.row.outfit_color,
  glasses: f.row.glasses,
});

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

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

/**
 * LE PANNEAU DE LA FICHE.
 *
 * N'apparaît que pour un personnage DÉJÀ enregistré : l'image vit dans un
 * dossier nommé par son identifiant, et son historique y est rattaché.
 *
 * Il dit aussi, noir sur blanc, ce que l'image fait et ne fait pas. Sans
 * cette phrase, un utilisateur conclut raisonnablement que la vidéo
 * contiendra ce dessin — ce qui est faux : le moteur dessine le personnage en
 * 3D à partir des réglages du formulaire.
 */
function PanneauFiche({ fiche, dispo }: { fiche: Fiche; dispo: boolean }) {
  const [image, setImage] = useState(fiche.image);
  const [meta, setMeta] = useState<{ date: string; modele: string } | null>(null);
  const [passe, setPasse] = useState<Historique[] | null>(null);
  const [instruction, setInstruction] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const recharger = async () => setPasse(await historique(fiche.row.id));

  const lancer = (retouche: boolean) =>
    start(async () => {
      setErreur(null);
      const res = await genererFiche({ id: fiche.row.id, instruction: retouche ? instruction : undefined });
      if (!res.ok) {
        setErreur(res.message);
        return;
      }
      setImage(res.image);
      setMeta(null);
      setInstruction('');
      await recharger();
    });

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h3 className="text-sm font-semibold">{C.sheet}</h3>
      <p className="mt-1 text-[11px] leading-snug text-subtle">{C.sheetNote}</p>

      <div className="mt-3 flex gap-4">
        <div className="relative aspect-3/4 w-28 shrink-0 overflow-hidden rounded-xl border border-line bg-raised">
          {image ? (
            /* `unoptimized` : l'URL est signée et expire, l'optimiseur la
               mettrait en cache plus longtemps qu'elle n'est valable. */
            <Image src={image} alt={`${C.sheet} ${fiche.row.name}`} fill unoptimized className="object-cover" sizes="112px" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 p-2 text-center">
              <ImageIcon aria-hidden className="size-5 text-subtle" />
              <span className="text-[10px] leading-tight text-subtle">{C.sheetNone}</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {meta && <p className="text-[11px] text-subtle">{t(C.sheetMeta, meta)}</p>}
          {dispo ? (
            <>
              <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => lancer(false)}>
                <Sparkles aria-hidden /> {image ? C.sheetRegenerate : C.sheetGenerate}
              </Button>
              {image && (
                <div className="flex flex-wrap gap-1.5">
                  <Input
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    maxLength={300}
                    placeholder={C.sheetRetouchPlaceholder}
                    aria-label={C.sheetRetouch}
                    className="min-w-0 flex-1"
                  />
                  <Button type="button" variant="secondary" size="sm" disabled={pending || instruction.trim().length < 3} onClick={() => lancer(true)}>
                    {C.sheetRetouchSend}
                  </Button>
                </div>
              )}
              {pending && <p className="text-[11px] text-muted">{C.sheetWorking}</p>}
            </>
          ) : (
            <p className="text-[11px] text-muted">{C.sheetPreview}</p>
          )}
          {erreur && (
            <p role="alert" className="text-[11px] font-medium text-warn">
              {erreur}
            </p>
          )}
        </div>
      </div>

      {/* L'historique : chaque image a coûté un appel facturé, on peut y
          revenir sans la repayer. Chargé à la demande. */}
      {passe === null ? (
        /* Pas d'image, pas d'historique : un bouton qui n'ouvre rien quand on
           clique dessus est pire que pas de bouton. */
        image && (
          <button type="button" onClick={() => void recharger()} className="mt-3 text-[11px] font-semibold text-muted underline-offset-2 hover:underline">
            {C.sheetHistory}
          </button>
        )
      ) : passe.length > 1 ? (
        <div className="mt-3">
          <p className="text-[11px] font-semibold text-muted">{C.sheetHistory}</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {passe.map((h) => (
              <li key={h.row.id}>
                <button
                  type="button"
                  disabled={pending || h.row.path === fiche.row.image_path}
                  aria-label={`${C.sheetRestore} — ${jour(h.row.created_at)}`}
                  onClick={() =>
                    start(async () => {
                      const res = await choisirImage({ id: fiche.row.id, imageId: h.row.id });
                      if (res.ok) {
                        setImage(res.image);
                        setMeta({ date: jour(h.row.created_at), modele: h.row.model });
                        await recharger();
                      } else setErreur(res.message);
                    })
                  }
                  className="relative block aspect-3/4 w-14 overflow-hidden rounded-lg border border-line transition hover:border-accent disabled:opacity-40"
                >
                  {h.url && <Image src={h.url} alt="" fill unoptimized className="object-cover" sizes="56px" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function CharacterForm({
  fiche,
  voix,
  imagesDispo,
  onDone,
}: {
  fiche: Fiche | null;
  voix: Voix[];
  imagesDispo: boolean;
  onDone: (enregistre: boolean, fixture?: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState(fiche?.row.description ?? '');
  const [voice, setVoice] = useState<string | null>(fiche?.row.voice ?? null);
  const [choix, setChoix] = useState<Partial<Record<Categorie, string>>>({});
  const [avis, setAvis] = useState<string | null>(null);
  const [deduction, start2] = useTransition();

  const initial = fiche ? toStyle(fiche) : NEW;
  // Entrée et sortie diffèrent : `glasses` a une valeur par défaut dans le schéma.
  const { control, register, handleSubmit, setValue, formState } = useForm<z.input<typeof characterStyleSchema>, unknown, CharacterStyle>({
    resolver: zodResolver(characterStyleSchema),
    defaultValues: initial,
  });
  const watched = useWatch({ control });
  const style = { ...initial, ...watched, glasses: Boolean(watched.glasses) } as CharacterStyle;

  /* Les options n'envoient rien : elles ÉCRIVENT la description, que
     l'utilisateur relit et peut corriger. Un prompt caché derrière des
     cases à cocher rend le résultat incompréhensible quand il déplaît. */
  const appliquerOptions = (cat: Categorie, id: string) => {
    const suivant = { ...choix, [cat]: choix[cat] === id ? undefined : id };
    setChoix(suivant);
    setDescription(descriptionDepuisOptions(suivant));
  };

  const deduire = () =>
    start2(async () => {
      setAvis(null);
      const res = await suggererStyle(description);
      if (!res.ok) {
        setAvis(res.message);
        return;
      }
      setValue('skin', res.style.skin);
      setValue('hair', res.style.hair);
      setValue('hairColor', res.style.hairColor);
      setValue('outfitColor', res.style.outfitColor);
      setValue('glasses', res.style.glasses);
      setAvis(C.suggested);
    });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        start(async () => {
          const res = await saveCharacter({
            id: fiche?.row.id ?? null,
            style: values,
            description: description.trim() ? description.trim() : null,
            voice,
          });
          if (res.ok) onDone(true, res.fixture);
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

        {/* --- La description : elle sert à la fiche ET à déduire les réglages. */}
        <div className="space-y-1.5">
          <Label htmlFor="ch-desc">{C.description}</Label>
          <textarea
            id="ch-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={DESCRIPTION_MAX}
            rows={2}
            placeholder={C.descriptionPlaceholder}
            className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-sm outline-none placeholder:text-subtle focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
          />
          <p className="text-[11px] text-subtle">{C.descriptionHelp}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={deduction || description.trim().length < DESCRIPTION_MIN} onClick={deduire}>
              <Wand2 aria-hidden /> {deduction ? C.suggesting : C.suggest}
            </Button>
            {avis && <span className="text-[11px] text-muted">{avis}</span>}
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{C.options}</legend>
          <p className="text-[11px] text-subtle">{C.optionsHelp}</p>
          {(Object.keys(OPTIONS) as Categorie[]).map((cat) => (
            <div key={cat} className="flex flex-wrap gap-1.5">
              {OPTIONS[cat].map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={choix[cat] === o.id}
                  onClick={() => appliquerOptions(cat, o.id)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-medium transition',
                    choix[cat] === o.id ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-muted hover:border-line-strong',
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          ))}
        </fieldset>

        {/* --- La fiche illustrée, seulement pour un personnage enregistré. */}
        {fiche && <PanneauFiche fiche={fiche} dispo={imagesDispo} />}

        {/* --- Les réglages que le MOTEUR lit. */}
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

        {/* --- Sa voix. Le même sélecteur que l'écran « Nouvelle vidéo ». */}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{C.voice}</legend>
          {voix.length > 0 ? (
            <>
              <label className="mb-2 flex items-center gap-2.5 text-sm">
                <input type="radio" name="ch-voice-none" className="size-4 accent-[rgb(var(--accent))]" checked={voice === null} onChange={() => setVoice(null)} />
                {C.voiceNone}
              </label>
              <SelecteurVoix voix={voix} valeur={voice} onChange={setVoice} nom="ch-voice" colonnes={1} />
            </>
          ) : (
            <p className="text-sm text-muted">{C.voiceNone}</p>
          )}
        </fieldset>

        {error && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone(false)}>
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

export function CharacterManager({
  fiches,
  voix,
  limit,
  imagesDispo,
}: {
  fiches: Fiche[];
  voix: Voix[];
  limit: number;
  imagesDispo: boolean;
}) {
  const router = useRouter();
  /* `undefined` = fermé, `null` = création, une fiche = modification. */
  const [editing, setEditing] = useState<Fiche | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const full = fiches.length >= limit;
  const nomVoix = (id: string | null) => voix.find((v) => v.id === id)?.nom ?? null;

  // La boîte se referme : l'accusé de réception passe par un toast, pas par un
  // bandeau qui resterait sur un écran dont on a déjà changé.
  const close = (enregistre: boolean, fixture?: boolean) => {
    setEditing(undefined);
    if (enregistre) toast(fixture ? fr.preview.notSaved : C.saved, fixture ? 'warn' : 'ok');
    router.refresh();
  };

  return (
    <>
      {/* L'en-tête est rendu ici, et non dans la page : son action ouvre la
          boîte d'édition, qui est un état de ce composant.
          Un seul bouton principal par écran — quand la liste est vide, c'est
          celui de l'état vide, et l'en-tête n'en porte pas. */}
      <PageHeader
        title={C.title}
        lead={C.lead}
        action={
          fiches.length > 0 ? (
            <Button size="md" disabled={full} onClick={() => setEditing(null)}>
              <Plus aria-hidden /> {C.create}
            </Button>
          ) : undefined
        }
      />

      {/* Le plafond de personnages n'existe que sur les offres qui en ont un :
          sur Créateur et Pro, la ligne n'a rien à dire et n'apparaît pas. */}
      {Number.isFinite(limit) && (
        <p className="mb-6 text-sm text-muted">
          {full ? t(C.limitReached, { n: limit }) : t(C.limit, { n: limit })}{' '}
          {full && (
            <Link href="/app/abonnement" className="font-semibold text-fg underline-offset-2 hover:underline">
              {C.upgrade}
            </Link>
          )}
        </p>
      )}

      {/* Une suppression refusée reste affichée : c'est une erreur, pas un
          accusé de réception. */}
      {erreur && (
        <p role="alert" className="mb-4 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {erreur}
        </p>
      )}

      {fiches.length === 0 ? (
        <EmptyState
          icon={Users}
          title={C.emptyTitle}
          text={C.emptyText}
          action={
            <Button size="md" disabled={full} onClick={() => setEditing(null)}>
              <Plus aria-hidden /> {C.create}
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fiches.map((f) => (
            <li key={f.row.id}>
              <Card interactive className="flex h-full gap-4 p-4">
                {/* L'image si elle existe, sinon le personnage procédural —
                    qui est, lui, ce que la vidéo contiendra vraiment. */}
                <div className="relative aspect-3/4 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-surface">
                  {f.image ? (
                    <Image src={f.image} alt={`${C.sheet} ${f.row.name}`} fill unoptimized className="object-cover" sizes="96px" />
                  ) : (
                    <div className="flex h-full items-center justify-center p-1.5">
                      <CharacterPreview style={toStyle(f)} className="w-16" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{f.row.name}</p>
                  <p className="mt-0.5 text-[11px] text-subtle">{jour(f.row.created_at)}</p>
                  <p className="mt-1 text-xs text-muted">
                    <span className="font-medium">{C.voice}</span> : {nomVoix(f.row.voice) ?? C.voiceNone}
                  </p>

                  {/* Sans histoire, l'étiquette « Apparaît dans » n'a rien à
                      introduire : on écrit la phrase complète, pas un libellé
                      suivi de son propre démenti. */}
                  <p className="mt-2 text-xs text-muted">
                    {f.histoires.length === 0 ? (
                      <span className="text-subtle">{C.storiesNone}</span>
                    ) : (
                      <>
                        <span className="font-medium">{C.stories}</span>{' '}
                        {f.histoires.map((h, i) => (
                          <span key={h.id}>
                            {i > 0 && ', '}
                            <Link href={`/app/projets/${h.id}`} className="underline-offset-2 hover:underline">
                              {h.titre}
                            </Link>
                          </span>
                        ))}
                      </>
                    )}
                  </p>

                  <div className="mt-3 flex gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => setEditing(f)} aria-label={`${C.edit} ${f.row.name}`}>
                      <Pencil aria-hidden /> {C.edit}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      aria-label={`${C.delete} ${f.row.name}`}
                      onClick={() => {
                        if (!window.confirm(t(C.deleteConfirm, { name: f.row.name }))) return;
                        start(async () => {
                          const res = await deleteCharacter(f.row.id);
                          if (res.ok) {
                            setErreur(null);
                            toast(res.fixture ? fr.preview.notSaved : C.deleted, res.fixture ? 'warn' : 'ok');
                          } else setErreur(res.message);
                          router.refresh();
                        });
                      }}
                      className={cn('text-muted hover:text-accent-ink')}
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
          <DialogContent title={editing ? `${C.edit} ${editing.row.name}` : C.create} className="max-h-[90dvh] max-w-2xl overflow-y-auto">
            <CharacterForm fiche={editing} voix={voix} imagesDispo={imagesDispo} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
