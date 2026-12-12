'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { ACCESSORIES, HAIRSTYLES, OUTFITS, type CharacterStyle } from '@storybloc/shared';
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
import { AGES, type Age, type Modele } from '@/lib/catalogue/types';
import type { Fiche } from '@/lib/characters/types';
import type { Voix } from '@/lib/voices/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { deleteCharacter, saveCharacter } from './actions';

const C = fr.characters;

/* Les colonnes de style sont du texte en base : une valeur inconnue (une
   ligne écrite avant que le moteur ne sache dessiner la tenue, par exemple)
   retombe sur la valeur par défaut plutôt que de faire planter l'aperçu. */
const dans = <T extends string>(liste: readonly T[], v: string, defaut: T): T =>
  (liste as readonly string[]).includes(v) ? (v as T) : defaut;

const toStyle = (f: Fiche): CharacterStyle => ({
  name: f.row.name,
  skin: f.row.skin,
  hair: dans(HAIRSTYLES, f.row.hair, 'short'),
  hairColor: f.row.hair_color,
  outfitColor: f.row.outfit_color,
  glasses: f.row.glasses,
  outfit: dans(OUTFITS, f.row.outfit, 'tshirt'),
  accessory: dans(ACCESSORIES, f.row.accessory, 'none'),
  lashes: f.row.lashes,
  lipstick: f.row.lipstick,
});

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });


/**
 * La grille de sélection : une vignette par modèle du catalogue.
 *
 * L'image est l'information principale — on choisit un personnage en le
 * regardant, pas en lisant « fille / ado ». Les étiquettes sont dessous, en
 * petit, et servent au filtre et aux lecteurs d'écran.
 */
function GrilleModeles({ modeles, valeur, onChange }: { modeles: Modele[]; valeur: string | null; onChange: (m: Modele) => void }) {
  const [age, setAge] = useState<Age | null>(null);
  const visibles = age ? modeles.filter((m) => m.age === age) : modeles;
  /* Le filtre n'apparaît qu'à partir du moment où il sert à quelque chose :
     sur huit vignettes, il fait perdre du temps au lieu d'en gagner. */
  const filtrable = modeles.length > 8;

  return (
    <div className="space-y-3">
      {filtrable && (
        <Pills
          label={C.pick}
          size="sm"
          wrap
          value={age ?? ''}
          onChange={(v) => setAge((v || null) as Age | null)}
          options={[{ value: '', label: C.filterAll }, ...AGES.map((a) => ({ value: a, label: C.ages[a] }))]}
        />
      )}
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {visibles.map((m) => {
          const choisi = valeur === m.id;
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={choisi}
                onClick={() => onChange(m)}
                className={cn(
                  'group w-full overflow-hidden rounded-xl border bg-surface text-left transition',
                  choisi ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-line-strong',
                )}
              >
                <div className="relative aspect-3/4 w-full">
                  {m.image ? (
                    <Image src={m.image} alt={m.nom} fill unoptimized className="object-cover" sizes="(max-width: 640px) 30vw, 140px" />
                  ) : (
                    /* Un modèle actif a forcément une image (contrainte en
                       base). Ce repli ne sert donc qu'au mode aperçu, où il
                       montre ce que le moteur dessinera vraiment. */
                    <div className="flex h-full items-center justify-center p-2">
                      <CharacterPreview style={m.reglages} className="h-full" />
                    </div>
                  )}
                </div>
                <div className="px-2 py-1.5">
                  <p className="truncate text-xs font-semibold">{m.nom}</p>
                  <p className="truncate text-[11px] text-subtle">
                    {C.genders[m.genre]} · {C.ages[m.age]}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CharacterForm({
  fiche,
  modeles,
  voix,
  onDone,
}: {
  fiche: Fiche | null;
  modeles: Modele[];
  voix: Voix[];
  onDone: (enregistre: boolean, fixture?: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  /* À la modification, on retrouve le modèle d'origine s'il est toujours au
     catalogue. S'il n'y est plus, on repart de la sélection : mieux vaut
     redemander que d'enregistrer en silence un modèle qui n'existe plus. */
  const [modele, setModele] = useState<Modele | null>(
    fiche ? (modeles.find((m) => m.id === fiche.row.catalog_id) ?? null) : null,
  );
  const [nom, setNom] = useState(fiche?.row.name ?? '');
  const [voice, setVoice] = useState<string | null>(fiche?.row.voice ?? null);
  const [choisirAutre, setChoisirAutre] = useState(!fiche);

  const prendre = (m: Modele) => {
    setModele(m);
    setChoisirAutre(false);
    /* Le nom par défaut n'écrase jamais un nom déjà saisi : on ne retire pas
       à quelqu'un ce qu'il vient d'écrire parce qu'il a changé d'avis sur le
       dessin. */
    setNom((n) => n.trim() || m.nom);
    setVoice((v) => v ?? m.voix);
  };

  /* Catalogue vide ET personnage existant : on ne bloque pas. Renommer son
     personnage ou changer sa voix n'a aucun besoin du catalogue, et refuser
     de le faire parce que la bibliothèque n'est pas prête serait absurde.
     Son apparence actuelle est conservée telle quelle. */
  if (modeles.length === 0 && !fiche) {
    return (
      <div className="mt-5">
        <EmptyState icon={Users} title={C.comingTitle} text={C.comingText} />
      </div>
    );
  }

  if ((choisirAutre || !modele) && modeles.length > 0) {
    return (
      <div className="mt-5 space-y-4">
        <p className="text-sm text-muted">{C.pickHelp}</p>
        <GrilleModeles modeles={modeles} valeur={modele?.id ?? null} onChange={prendre} />
        <div className="flex justify-end">
          <Button type="button" variant="secondary" size="md" onClick={() => (fiche ? setChoisirAutre(false) : onDone(false))}>
            {C.cancel}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveCharacter({ id: fiche?.row.id ?? null, catalogId: modele?.id ?? null, name: nom.trim(), voice });
          if (res.ok) onDone(true, res.fixture);
          else setError(res.message);
        });
      }}
      className="mt-5 grid gap-6 sm:grid-cols-[9rem_1fr]"
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface p-3 sm:self-start">
        <div className="relative aspect-3/4 w-28 overflow-hidden rounded-xl border border-line bg-raised">
          {modele?.image ? (
            <Image src={modele.image} alt={modele.nom} fill unoptimized className="object-cover" sizes="112px" />
          ) : (
            <div className="flex h-full items-center justify-center p-2">
              <CharacterPreview style={modele?.reglages ?? toStyle(fiche!)} className="h-full" />
            </div>
          )}
        </div>
        {modeles.length > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setChoisirAutre(true)}>
            {C.pickChange}
          </Button>
        )}
      </div>

      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="ch-name">{C.name}</Label>
          <Input
            id="ch-name"
            maxLength={24}
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder={C.namePlaceholder}
            aria-invalid={error && !nom.trim() ? true : undefined}
          />
          <p className="text-[11px] text-subtle">{C.nameHelp}</p>
        </div>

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
          <Button type="submit" size="md" disabled={pending || !nom.trim()}>
            {pending ? C.saving : C.save}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function CharacterManager({
  fiches,
  modeles,
  voix,
  limit,
}: {
  fiches: Fiche[];
  modeles: Modele[];
  voix: Voix[];
  limit: number;
}) {
  const router = useRouter();
  /* `undefined` = fermé, `null` = création, une fiche = modification. */
  const [editing, setEditing] = useState<Fiche | null | undefined>(undefined);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const full = fiches.length >= limit;
  /* Catalogue vide = rien à choisir. On n'ouvre pas une boîte pour y écrire
     « revenez plus tard » : le bouton est désactivé et l'écran le dit. */
  const catalogueVide = modeles.length === 0;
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
            <Button size="md" disabled={full || catalogueVide} onClick={() => setEditing(null)}>
              <Plus aria-hidden /> {C.create}
            </Button>
          ) : undefined
        }
      />

      {/* Un bouton grisé sans explication est une impasse : on dit pourquoi il
          l'est. Seulement quand la liste n'est pas vide — sinon l'état vide
          porte déjà le message. */}
      {catalogueVide && fiches.length > 0 && (
        <p className="mb-6 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-muted">
          <span className="font-semibold text-fg">{C.comingTitle}</span> — {C.comingText}
        </p>
      )}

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
          title={catalogueVide ? C.comingTitle : C.emptyTitle}
          text={catalogueVide ? C.comingText : C.emptyText}
          action={
            catalogueVide ? undefined : (
              <Button size="md" disabled={full} onClick={() => setEditing(null)}>
                <Plus aria-hidden /> {C.create}
              </Button>
            )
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
            <CharacterForm fiche={editing} modeles={modeles} voix={voix} onDone={close} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
