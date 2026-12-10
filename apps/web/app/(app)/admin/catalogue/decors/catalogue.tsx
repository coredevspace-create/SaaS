'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImageUp, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { SETS, SET_INFO } from '@storybloc/shared';
import { EmptyState } from '@/components/app/empty-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FieldError, Input, Label } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { useToast } from '@/components/ui/toast';
import { CATEGORIES_DECOR, type CategorieDecor, type DecorAdministre } from '@/lib/catalogue/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { basculerDecorActif, deplacerDecor, deposerRendu, enregistrerDecor, supprimerDecor } from './actions';

const D = fr.decors;

/** Combien d'histoires utilisent cette fiche, dit en français. */
const histoires = (n: number) => (n === 0 ? D.storiesNone : n === 1 ? D.storiesOne : t(D.stories, { n }));

function Formulaire({ decor, onDone }: { decor: DecorAdministre | null; onDone: (enregistre: boolean) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState(decor?.slug ?? '');
  const [nom, setNom] = useState(decor?.nom ?? '');
  const [set, setSet] = useState<string>(decor?.set ?? SETS[0]);
  const [categorie, setCategorie] = useState<CategorieDecor>(decor?.categorie ?? 'ecole');
  const [legende, setLegende] = useState(decor?.legende ?? '');

  const dessine = SET_INFO[set as keyof typeof SET_INFO]?.rendered ?? false;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await enregistrerDecor({
            id: decor?.id ?? null,
            slug,
            name: nom,
            engine_set: set,
            category: categorie,
            blurb: legende,
          });
          if (res.ok) onDone(true);
          else setError(res.message);
        });
      }}
      className="mt-5 grid gap-6 sm:grid-cols-[10rem_1fr]"
    >
      {/* Le rendu, à son vrai format. Une vignette 9:16 ici et 3:4 ailleurs
          donnerait à l'administrateur une idée fausse du cadrage. */}
      <div className="space-y-2 sm:self-start">
        <div className="relative aspect-9/16 overflow-hidden rounded-xl border border-line bg-surface">
          {decor?.image ? (
            <Image src={decor.image} alt={D.image} fill unoptimized className="object-cover" sizes="160px" />
          ) : (
            <div className="flex h-full items-center justify-center px-2 text-center text-[11px] text-subtle">
              {D.imageMissing}
            </div>
          )}
        </div>
        <p className="text-[11px] text-subtle">{D.imageWhyEmpty}</p>
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="dec-slug">{D.slug}</Label>
            <Input id="dec-slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={60} placeholder="salle-de-classe" />
            <p className="text-[11px] text-subtle">{D.slugHelp}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dec-nom">{D.name}</Label>
            <Input id="dec-nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} placeholder="Salle de classe" />
            <p className="text-[11px] text-subtle">{D.nameHelp}</p>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{D.engineSet}</legend>
          <Pills
            label={D.engineSet}
            value={set}
            onChange={setSet}
            options={SETS.map((s) => ({ value: s, label: SET_INFO[s].label }))}
          />
          <p className="mt-1.5 text-[11px] text-subtle">{D.engineSetHelp}</p>
          {/* Dit tout de suite, pas découvert après publication. */}
          {!dessine && (
            <p className="mt-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-[12px] text-warn">
              {D.notDrawn} — {D.notDrawnHelp}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{D.category}</legend>
          <Pills
            label={D.category}
            value={categorie}
            onChange={(v) => setCategorie(v as CategorieDecor)}
            options={CATEGORIES_DECOR.map((c) => ({ value: c, label: D.categories[c] }))}
          />
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="dec-legende">{D.blurb}</Label>
          <Input id="dec-legende" value={legende} onChange={(e) => setLegende(e.target.value)} maxLength={120} />
          <p className="text-[11px] text-subtle">{D.blurbHelp}</p>
        </div>

        <p className="text-[11px] text-subtle">{D.imageHelp}</p>

        {error && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone(false)}>
            {fr.catalogue.cancel}
          </Button>
          <Button type="submit" size="md" disabled={pending || !slug.trim() || !nom.trim()}>
            {pending ? fr.catalogue.saving : fr.catalogue.save}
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
            const res = await deposerRendu(id, form);
            onFait(res.ok ? null : res.message);
          });
        }}
      />
      <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => ref.current?.click()}>
        <ImageUp aria-hidden /> {pending ? D.imageSending : remplace ? D.imageReplace : D.imageSend}
      </Button>
    </>
  );
}

export function CatalogueDecors({ decors, manquants }: { decors: DecorAdministre[]; manquants: string[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<DecorAdministre | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const actives = decors.filter((d) => d.active).length;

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
        <p className="text-sm text-muted">{t(D.countAll, { n: decors.length, actives })}</p>
        <Button size="md" onClick={() => setEditing(null)}>
          <Plus aria-hidden /> {D.add}
        </Button>
      </div>

      {erreur && (
        <p role="alert" className="rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {erreur}
        </p>
      )}

      {/* Un décor que le moteur dessine et que personne ne peut choisir est
          un gâchis silencieux : on le dit ici plutôt que de le découvrir
          six mois plus tard. */}
      {manquants.length > 0 && (
        <p className="rounded-xl border border-line bg-raised/60 px-3.5 py-2.5 text-[13px] text-muted">
          <strong className="font-semibold text-fg">{D.missingTitle}</strong> —{' '}
          {t(D.missingText, { sets: manquants.join(', ') })}
        </p>
      )}

      {decors.length === 0 ? (
        <EmptyState icon={ImageIcon} title={D.emptyTitle} text={D.emptyText} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {decors.map((d, i) => (
            <li key={d.id}>
              <Card className="flex h-full gap-3 p-3">
                <div className="relative aspect-9/16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                  {d.image ? (
                    <Image src={d.image} alt={d.nom} fill unoptimized className="object-cover" sizes="64px" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-subtle">
                      <ImageIcon aria-hidden className="size-5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{d.nom}</p>
                      <p className="truncate font-mono text-[11px] text-subtle">{d.slug}</p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        d.active ? 'bg-gain-soft text-gain' : 'bg-surface text-subtle',
                      )}
                    >
                      {d.active ? fr.catalogue.published : fr.catalogue.draft}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {D.categories[d.categorie]} · {histoires(d.histoires)}
                    {!d.image && <span className="text-warn"> · {D.imageMissing}</span>}
                    {!d.dessine && <span className="text-warn"> · {D.notDrawn}</span>}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Depot
                      id={d.id}
                      remplace={Boolean(d.image)}
                      onFait={(msg) => {
                        setErreur(msg);
                        if (!msg) toast(fr.catalogue.saved, 'ok');
                        router.refresh();
                      }}
                    />
                    <Button variant="secondary" size="sm" onClick={() => setEditing(d)}>
                      <Pencil aria-hidden /> {D.edit}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      onClick={() => agir(() => basculerDecorActif(d.id, !d.active), fr.catalogue.saved)}
                    >
                      {d.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />}{' '}
                      {d.active ? fr.catalogue.unpublish : fr.catalogue.publish}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={fr.catalogue.up}
                      disabled={pending || i === 0}
                      onClick={() => agir(() => deplacerDecor(d.id, 'haut'), fr.catalogue.saved)}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={fr.catalogue.down}
                      disabled={pending || i === decors.length - 1}
                      onClick={() => agir(() => deplacerDecor(d.id, 'bas'), fr.catalogue.saved)}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${fr.catalogue.delete} ${d.nom}`}
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm(t(D.deleteConfirm, { name: d.nom }))) return;
                        agir(() => supprimerDecor(d.id), fr.catalogue.deleted);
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
          <DialogContent title={editing ? `${D.edit} — ${editing.nom}` : D.add} className="max-h-[90dvh] max-w-3xl overflow-y-auto">
            <Formulaire
              decor={editing}
              onDone={(enregistre) => {
                setEditing(undefined);
                if (enregistre) toast(fr.catalogue.saved, 'ok');
                router.refresh();
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
