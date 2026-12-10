'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Coins, Mic, RefreshCw, Save, TriangleAlert } from 'lucide-react';
import {
  CAMERA_MOVES,
  CAMERA_TYPES,
  EXPRESSIONS,
  POSES,
  RENDERED_SETS,
  SET_INFO,
  shotSpecSchema,
  type CharacterSlot,
  type CharacterStyle,
  type ShotSpec,
} from '@storybloc/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { FieldError, FieldHint, Label, Textarea } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import type { Scene } from '@/lib/data/projects';
import { formatCredits, videos60For } from '@/lib/pricing';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { saveStoryboard } from './actions';

const S = fr.storyboard;
const SET_NAMES: Record<string, string> = { classroom_day: 'Salle de classe' };
const MAX_REGEN = 5;

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

type View = 'scenes' | 'preview' | 'settings';
type Notice = { tone: 'ok' | 'error' | 'info'; text: string } | null;

export interface EditorProps {
  projectId: string;
  title: string;
  scenes: Scene[];
  cast: Record<string, CharacterStyle>;
  audioUrl: string | null;
  regenerations: number;
  cost: number;
  /** Durée de la vidéo, en secondes : c'est ce que les crédits paient. */
  durationS: number;
  balance: number;
  /** Compte d'administration : crédits illimités (voir `reserve_credits`). */
  unlimited?: boolean;
}

type TaskState = { kind: string; status: string; error: string | null; id: string };

/** Suit une tâche du pipeline jusqu'à sa fin (2 s entre deux lectures, 5 min max). */
async function waitForTask(projectId: string, taskId: string): Promise<TaskState | null> {
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const s = (await fetch(`/api/projects/${projectId}/status`).then((r) => r.json()).catch(() => null)) as { tasks?: TaskState[] } | null;
    const t = s?.tasks?.find((x) => x.id === taskId);
    if (t && (t.status === 'done' || t.status === 'failed')) return t;
  }
  return null;
}

/* ---------------------------------------------------------------- colonnes */

function SceneList({
  scenes,
  selected,
  onSelect,
  onMove,
}: {
  scenes: Scene[];
  selected: number;
  onSelect: (i: number) => void;
  onMove: (from: number, to: number) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const focus = (i: number) => requestAnimationFrame(() => refs.current[i]?.focus());
  return (
    <div>
      <ol className="space-y-1.5" aria-label={S.scenes}>
        {scenes.map((s, i) => {
          const on = i === selected;
          return (
            <li key={s.id} className="group relative">
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                aria-current={on ? 'true' : undefined}
                tabIndex={on ? 0 : -1}
                onClick={() => onSelect(i)}
                onKeyDown={(e) => {
                  const up = e.key === 'ArrowUp';
                  const down = e.key === 'ArrowDown';
                  if (!up && !down) return;
                  e.preventDefault();
                  const to = up ? i - 1 : i + 1;
                  if (to < 0 || to >= scenes.length) return;
                  if (e.altKey) onMove(i, to);
                  else onSelect(to);
                  focus(to);
                }}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 pr-16 text-left transition-colors',
                  on ? 'border-accent/50 bg-accent-soft' : 'border-line bg-raised hover:border-line-strong',
                )}
              >
                <span className={cn('mt-px text-[11px] font-bold tabular-nums', on ? 'text-accent-ink' : 'text-muted')}>{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-[13.5px] leading-snug">{s.spec.line}</span>
                  <span className="mt-1 block text-[11.5px] text-muted">
                    {S.cameraTypes[s.spec.camera.type]} · {secs(s.endMs - s.startMs)}
                  </span>
                </span>
              </button>
              <span className="absolute top-2 right-2 flex flex-col gap-0.5 opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                <button type="button" tabIndex={-1} disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={t(S.moveUp, { n: i + 1 })} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-fg/6 hover:text-fg disabled:opacity-30">
                  <ArrowUp aria-hidden className="size-3.5" />
                </button>
                <button type="button" tabIndex={-1} disabled={i === scenes.length - 1} onClick={() => onMove(i, i + 1)} aria-label={t(S.moveDown, { n: i + 1 })} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-fg/6 hover:text-fg disabled:opacity-30">
                  <ArrowDown aria-hidden className="size-3.5" />
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 hidden text-[11.5px] text-subtle md:block">{S.reorderHint}</p>
    </div>
  );
}

function PreviewPane({ scene, index }: { scene: Scene; index: number }) {
  return (
    <figure className="mx-auto w-full max-w-[19rem]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-line bg-surface">
        {scene.previewUrl ? (
          <Image src={scene.previewUrl} alt={`Aperçu de la scène ${index + 1}`} fill sizes="304px" className="object-cover" fetchPriority={index === 0 ? "high" : undefined} />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Skeleton className="absolute inset-0 rounded-none" />
            <span className="relative text-xs font-medium text-muted">{S.previewPending}</span>
          </div>
        )}
        {/* La réplique de la scène, en bandeau : l'aperçu est une image fixe,
            les sous-titres animés n'existent qu'au rendu. */}
        <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/55 to-transparent px-4 pt-10 pb-4 text-center text-[14px] leading-snug font-semibold text-white">
          {scene.spec.line}
        </p>
      </div>
      <figcaption className="mt-2.5 text-center text-xs text-muted">
        {t(S.scene, { n: index + 1 })} · {S.cameraTypes[scene.spec.camera.type]} · {secs(scene.endMs - scene.startMs)}
      </figcaption>
    </figure>
  );
}

function SettingsPanel({
  spec,
  cast,
  onChange,
}: {
  spec: ShotSpec;
  cast: Record<string, CharacterStyle>;
  onChange: (patch: Partial<ShotSpec>) => void;
}) {
  const info = SET_INFO[spec.set];
  const validation = shotSpecSchema.safeParse(spec);
  const setSlot = (ref: string, patch: Partial<CharacterSlot>) =>
    onChange({ characters: spec.characters.map((c) => (c.ref === ref ? { ...c, ...patch } : c)) });

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="scene-text">{S.text}</Label>
        <Textarea id="scene-text" rows={3} maxLength={240} value={spec.line} onChange={(e) => onChange({ line: e.target.value })} aria-describedby="scene-text-hint" />
        <FieldHint id="scene-text-hint">{S.textHint}</FieldHint>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="scene-set">{S.set}</Label>
          <Select id="scene-set" value={spec.set} onChange={(e) => onChange({ set: e.target.value as ShotSpec['set'] })}>
            {RENDERED_SETS.map((s) => (
              <option key={s} value={s}>
                {SET_NAMES[s] ?? s}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="scene-move">{S.move}</Label>
          <Select id="scene-move" value={spec.camera.move} onChange={(e) => onChange({ camera: { ...spec.camera, move: e.target.value as ShotSpec['camera']['move'] } })}>
            {CAMERA_MOVES.map((m) => (
              <option key={m} value={m}>
                {S.cameraMoves[m]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{S.shot}</legend>
        <Pills
          label={S.shot}
          size="sm"
          wrap
          value={spec.camera.type}
          onChange={(v) => onChange({ camera: { ...spec.camera, type: v } })}
          options={CAMERA_TYPES.map((c) => ({ value: c, label: S.cameraTypes[c] }))}
        />
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{S.characters}</legend>
        {spec.characters.length === 0 && <p className="text-[13px] text-muted">{S.noCharacter}</p>}
        <ul className="space-y-2">
          {spec.characters.map((c) => {
            const style = cast[c.ref];
            return (
              <li key={c.ref} className="rounded-xl border border-line p-3">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden className="size-3.5 rounded-full border border-line-strong" style={{ background: style?.outfitColor }} />
                  {style?.name ?? c.ref}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Select aria-label={`${S.pose} de ${style?.name ?? c.ref}`} value={c.pose} onChange={(e) => setSlot(c.ref, { pose: e.target.value as CharacterSlot['pose'] })}>
                    {POSES.map((p) => (
                      <option key={p} value={p}>
                        {S.poses[p]}
                      </option>
                    ))}
                  </Select>
                  <Select aria-label={`${S.expression} de ${style?.name ?? c.ref}`} value={c.expression} onChange={(e) => setSlot(c.ref, { expression: e.target.value as CharacterSlot['expression'] })}>
                    {EXPRESSIONS.map((x) => (
                      <option key={x} value={x}>
                        {S.expressions[x]}
                      </option>
                    ))}
                  </Select>
                </div>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="scene-board">{S.board}</Label>
        {info.hasBoard ? (
          <>
            <Textarea
              id="scene-board"
              rows={2}
              maxLength={200}
              value={spec.board?.illustration ?? ''}
              onChange={(e) => onChange({ board: e.target.value.trim() ? { illustration: e.target.value, mode: 'svg' } : null })}
              aria-describedby="scene-board-hint"
            />
            <FieldHint id="scene-board-hint">{S.boardHint}</FieldHint>
          </>
        ) : (
          <FieldHint>{S.boardNone}</FieldHint>
        )}
      </div>

      {!validation.success && (
        <FieldError>{t(S.invalid, { reason: validation.error.issues[0]?.message ?? '' })}</FieldError>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ éditeur */

export function StoryboardEditor(p: EditorProps) {
  const router = useRouter();
  const [scenes, setScenes] = useState(p.scenes);
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<View>('scenes');
  const [dirty, setDirty] = useState(false);
  const [voiceStale, setVoiceStale] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSave] = useTransition();
  const toast = useToast();
  const [busy, setBusy] = useState<null | 'scene' | 'voice' | 'render'>(null);

  const scene = scenes[selected]!;
  const allValid = useMemo(() => scenes.every((s) => shotSpecSchema.safeParse(s.spec).success), [scenes]);

  const update = useCallback(
    (patch: Partial<ShotSpec>) => {
      setScenes((prev) => prev.map((s, i) => (i === selected ? { ...s, spec: { ...s.spec, ...patch } } : s)));
      setDirty(true);
      if ('line' in patch) setVoiceStale(true);
    },
    [selected],
  );

  const move = (from: number, to: number) => {
    setScenes((prev) => {
      const next = [...prev];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it!);
      return next;
    });
    setSelected(to);
    setDirty(true);
    setVoiceStale(true);
  };

  const save = () =>
    startSave(async () => {
      const res = await saveStoryboard({ projectId: p.projectId, scenes: scenes.map((s) => ({ id: s.id, spec: s.spec })) });
      if (res.ok) {
        setDirty(false);
        setNotice(null);
        // Accusé de réception : il part tout seul. Une erreur, elle, reste
        // affichée dans la barre d'actions jusqu'à ce qu'on la traite.
        toast(res.fixture ? fr.preview.notSaved : S.saved, res.fixture ? 'warn' : 'ok');
        router.refresh();
      } else setNotice({ tone: 'error', text: t(S.saveError, { reason: res.message }) });
    });

  /**
   * Appel d'une route du pipeline. Rendu : redirection vers l'écran de suivi.
   * Scène et voix : la tâche part dans la file du worker, on la suit jusqu'au
   * bout puis on recharge le storyboard. Toute erreur est affichée telle quelle.
   */
  const call = async (kind: 'scene' | 'voice' | 'render', url: string, body: object) => {
    setBusy(kind);
    setNotice(kind === 'render' ? null : { tone: 'info', text: kind === 'scene' ? S.sceneRunning : S.voiceRunning });
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const json = (await res.json().catch(() => ({}))) as { message?: string; taskId?: string };
      if (!res.ok) {
        setNotice({ tone: 'error', text: res.status === 402 ? S.insufficient : json.message ?? fr.app.errorText });
        return;
      }
      if (kind === 'render') return router.push(`/app/projets/${p.projectId}/rendu`);
      const task = json.taskId ? await waitForTask(p.projectId, json.taskId) : null;
      if (task?.status === 'done') {
        if (kind === 'voice') setVoiceStale(false);
        setNotice({ tone: 'ok', text: kind === 'scene' ? S.sceneDone : S.voiceDone });
        router.refresh();
      } else {
        setNotice({ tone: 'error', text: task?.error ? t(S.taskFailed, { reason: task.error }) : fr.app.errorText });
      }
    } finally {
      setBusy(null);
    }
  };

  const regenLeft = MAX_REGEN - p.regenerations;
  // Pour l'admin, il n'y a pas de « solde après » : rien n'est débité.
  const after = p.unlimited ? Number.POSITIVE_INFINITY : p.balance - p.cost;

  const columns = (
    <>
      <section aria-label={S.scenes} className={cn('min-w-0 lg:block', view === 'scenes' ? 'block' : 'hidden')}>
        <h2 className="mb-3 hidden text-sm font-semibold lg:block">{S.scenes}</h2>
        <SceneList scenes={scenes} selected={selected} onSelect={setSelected} onMove={move} />
      </section>
      <section aria-label={S.preview} className={cn('min-w-0 lg:block', view === 'preview' ? 'block' : 'hidden')}>
        <PreviewPane scene={scene} index={selected} />
      </section>
      <section aria-label={S.settings} className={cn('min-w-0 lg:block', view === 'settings' ? 'block' : 'hidden')}>
        <h2 className="mb-3 hidden text-sm font-semibold lg:block">
          {S.settings} · {t(S.scene, { n: selected + 1 })}
        </h2>
        <SettingsPanel key={scene.id} spec={scene.spec} cast={p.cast} onChange={update} />
      </section>
    </>
  );

  return (
    <div className="pb-44 md:pb-28">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-xl font-bold tracking-tight sm:text-2xl">{p.title}</h1>
        <div className="flex items-center gap-2">
          {dirty && <span className="text-[12.5px] font-medium text-warn">{S.unsaved}</span>}
          <Button variant="secondary" size="sm" onClick={save} disabled={!dirty || saving || !allValid}>
            <Save aria-hidden /> {saving ? S.saving : S.save}
          </Button>
        </div>
      </div>

      <div className="mb-5 lg:hidden">
        <Pills
          label={S.tabs}
          value={view}
          onChange={setView}
          options={[
            { value: 'scenes', label: S.scenes, hint: String(scenes.length) },
            { value: 'preview', label: S.preview },
            { value: 'settings', label: S.settings },
          ]}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_1fr_minmax(18rem,24rem)] lg:gap-8">{columns}</div>

      <p aria-live="polite" className="sr-only">
        {notice?.text}
      </p>

      {/* Barre d'actions */}
      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-bg/95 backdrop-blur md:bottom-0 md:left-60">
        {(notice || voiceStale) && (
          <p
            className={cn(
              'flex items-center gap-2 border-b border-line px-4 py-2 text-[12.5px] font-medium sm:px-6',
              notice?.tone === 'error' ? 'text-accent-ink' : notice?.tone === 'ok' ? 'text-gain' : 'text-warn',
            )}
          >
            <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
            {notice?.text ?? S.voiceStale}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 basis-full items-center gap-2 lg:basis-auto">
            <Mic aria-hidden className="size-4 shrink-0 text-muted" />
            {p.audioUrl ? (
              <audio controls preload="none" src={p.audioUrl} className="h-9 w-full max-w-sm" aria-label={S.audio} />
            ) : (
              <span className="text-[13px] text-muted">{S.audioMissing}</span>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null || regenLeft <= 0}
            title={regenLeft <= 0 ? S.regenLimit : undefined}
            onClick={() => call('scene', `/api/projects/${p.projectId}/scenes/${scene.id}/regenerate`, {})}
          >
            <RefreshCw aria-hidden className={busy === 'scene' ? 'animate-spin' : undefined} />
            <span className="sr-only sm:not-sr-only">{S.regenScene}</span>
            <span className="text-xs font-semibold text-muted">{t(S.regenCount, { n: p.regenerations })}</span>
          </Button>
          <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => call('voice', `/api/projects/${p.projectId}/voice`, {})}>
            <Mic aria-hidden />
            <span className="sr-only sm:not-sr-only">{S.regenVoice}</span>
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="md" className="ml-auto" disabled={busy !== null || !allValid || dirty}>
                <Coins aria-hidden />
                <span className="sm:hidden">{t(S.generateShort, { n: formatCredits(p.cost) })}</span>
                <span className="hidden sm:inline">{t(p.cost === 1 ? S.generateOne : S.generate, { n: formatCredits(p.cost) })}</span>
              </Button>
            </DialogTrigger>
            <DialogContent
              title={S.confirmTitle}
              description={t(S.confirmText, { n: formatCredits(p.cost), d: p.durationS })}
            >
              <p className={cn('mt-3 text-sm font-medium', after < 0 ? 'text-accent-ink' : 'text-fg')}>
                {p.unlimited
                  ? S.confirmBalanceUnlimited
                  : after < 0
                    ? S.insufficient
                    : t(S.confirmBalance, { n: formatCredits(after), v: videos60For(after) })}
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <DialogClose asChild>
                  <Button variant="secondary" size="md">
                    {S.cancel}
                  </Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button size="md" disabled={after < 0} onClick={() => call('render', `/api/projects/${p.projectId}/render`, {})}>
                    {S.confirm}
                  </Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
