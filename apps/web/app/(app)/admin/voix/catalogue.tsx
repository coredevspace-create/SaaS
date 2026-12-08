'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldHint, Input, Label } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { useEcoute } from '@/components/voices/ecoute';
import { AGES, GENRES, libelleAge, libelleGenre, type Age, type Genre, type VoixAdministree } from '@/lib/voices/types';
import { cn } from '@/lib/utils';
import { fr, t } from '@/messages/fr';
import { ajouter, basculer, deplacer, genererEchantillon, modifier, verifier, type Trouvee } from './actions';

const V = fr.voices;
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });

interface Brouillon {
  elevenlabsId: string;
  nom: string;
  genre: Genre;
  age: Age;
  description: string;
  langue: string;
  deja: boolean;
}

const brouillonDe = (v: Trouvee): Brouillon => ({
  elevenlabsId: v.elevenlabsId,
  nom: v.nom,
  genre: v.genre,
  age: v.age,
  description: v.description ?? '',
  langue: v.langue,
  deja: v.deja,
});

const brouillonDeLigne = (v: VoixAdministree): Brouillon => ({
  elevenlabsId: v.id,
  nom: v.nom,
  genre: v.genre,
  age: v.age,
  description: v.description ?? '',
  langue: v.langue,
  deja: true,
});

/**
 * Le catalogue des voix.
 *
 * Deux temps à l'ajout, toujours : on vérifie chez ElevenLabs, PUIS on
 * enregistre ce que l'admin a relu. Les informations récupérées (genre, âge,
 * description) sont des étiquettes posées par le créateur de la voix : souvent
 * justes, parfois en anglais, parfois absentes. Elles pré-remplissent le
 * formulaire, elles ne le décident pas.
 */
export function CatalogueVoix({ voix, cle }: { voix: VoixAdministree[]; cle: boolean }) {
  const router = useRouter();
  const [entree, setEntree] = useState('');
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [edite, setEdite] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const actives = voix.filter((v) => v.active).length;

  const lancer = (travail: () => Promise<{ ok: true } | { ok: false; message: string }>, apres?: () => void) =>
    demarrer(async () => {
      setErreur(null);
      const r = await travail();
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      apres?.();
      router.refresh();
    });

  const verifierId = () =>
    demarrer(async () => {
      setErreur(null);
      const r = await verifier(entree);
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      setBrouillon(brouillonDe(r.voix));
      setEdite(null);
    });

  return (
    <div className="space-y-6">
      {/* ---------- Ajout ---------- */}
      <Card className="space-y-4 p-5">
        <div>
          <Label htmlFor="voix-id">{V.idLabel}</Label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Input
              id="voix-id"
              value={entree}
              onChange={(e) => setEntree(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !enCours && cle && verifierId()}
              placeholder={V.idPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-w-0 flex-1"
            />
            <Button type="button" size="md" onClick={verifierId} disabled={enCours || !cle || entree.trim().length < 10}>
              {enCours && !brouillon ? V.checking : V.check}
            </Button>
          </div>
        </div>

        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {erreur}
          </p>
        )}

        {brouillon && edite === null && (
          <Formulaire
            brouillon={brouillon}
            onChange={setBrouillon}
            enCours={enCours}
            note={brouillon.deja ? V.already : V.found}
            action={V.add}
            actionEnCours={V.adding}
            icone={<Plus aria-hidden />}
            onValider={() =>
              lancer(
                () => ajouter(brouillon),
                () => {
                  setBrouillon(null);
                  setEntree('');
                },
              )
            }
            onAnnuler={() => setBrouillon(null)}
          />
        )}
      </Card>

      {/* ---------- Catalogue ---------- */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">{V.listTitle}</h2>
          {voix.length > 0 && <p className="text-[12.5px] text-muted">{t(V.count, { n: voix.length, active: actives })}</p>}
        </div>

        {voix.length === 0 ? (
          <p className="text-sm text-muted">{V.listEmpty}</p>
        ) : (
          <ul className="space-y-2.5">
            {voix.map((v, i) => (
              <li key={v.rowId}>
                {edite === v.rowId && brouillon ? (
                  <Card className="p-5">
                    <Formulaire
                      brouillon={brouillon}
                      onChange={setBrouillon}
                      enCours={enCours}
                      action={V.saveEdit}
                      actionEnCours={V.adding}
                      icone={<Check aria-hidden />}
                      onValider={() =>
                        lancer(
                          () => modifier(v.rowId, brouillon),
                          () => {
                            setEdite(null);
                            setBrouillon(null);
                          },
                        )
                      }
                      onAnnuler={() => {
                        setEdite(null);
                        setBrouillon(null);
                      }}
                    />
                  </Card>
                ) : (
                  <Ligne
                    voix={v}
                    premiere={i === 0}
                    derniere={i === voix.length - 1}
                    cle={cle}
                    enCours={enCours}
                    onEditer={() => {
                      setBrouillon(brouillonDeLigne(v));
                      setEdite(v.rowId);
                      setErreur(null);
                    }}
                    onBasculer={() => lancer(() => basculer(v.rowId, !v.active))}
                    onDeplacer={(sens) => lancer(() => deplacer(v.rowId, sens))}
                    onEchantillon={() => {
                      if (v.extrait && !window.confirm(V.confirmRegenerate)) return;
                      lancer(() => genererEchantillon(v.rowId, Boolean(v.extrait)));
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Formulaire({
  brouillon,
  onChange,
  enCours,
  note,
  action,
  actionEnCours,
  icone,
  onValider,
  onAnnuler,
}: {
  brouillon: Brouillon;
  onChange: (b: Brouillon) => void;
  enCours: boolean;
  note?: string;
  action: string;
  actionEnCours: string;
  icone: React.ReactNode;
  onValider: () => void;
  onAnnuler: () => void;
}) {
  const champ = <K extends keyof Brouillon>(k: K, valeur: Brouillon[K]) => onChange({ ...brouillon, [k]: valeur });

  return (
    <div className="space-y-4">
      {note && <p className="text-[13px] text-muted">{note}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="voix-nom">{V.nameLabel}</Label>
          <Input id="voix-nom" value={brouillon.nom} onChange={(e) => champ('nom', e.target.value)} className="mt-1.5" maxLength={60} />
        </div>
        <div>
          <Label htmlFor="voix-langue">{V.languageLabel}</Label>
          <Input
            id="voix-langue"
            value={brouillon.langue}
            onChange={(e) => champ('langue', e.target.value)}
            className="mt-1.5"
            maxLength={8}
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <div>
          <Label>{V.genderLabel}</Label>
          <Pills
            className="mt-1.5"
            label={V.genderLabel}
            size="sm"
            value={brouillon.genre}
            onChange={(g) => champ('genre', g)}
            options={GENRES.map((g) => ({ value: g.id, label: g.label }))}
          />
        </div>
        <div>
          <Label>{V.ageLabel}</Label>
          <Pills
            className="mt-1.5"
            label={V.ageLabel}
            size="sm"
            value={brouillon.age}
            onChange={(a) => champ('age', a)}
            options={AGES.map((a) => ({ value: a.id, label: a.label }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="voix-desc">{V.descriptionLabel}</Label>
        <Input
          id="voix-desc"
          value={brouillon.description}
          onChange={(e) => champ('description', e.target.value)}
          className="mt-1.5"
          maxLength={160}
        />
        <FieldHint className="mt-1.5">{V.descriptionHint}</FieldHint>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="md" onClick={onValider} disabled={enCours || brouillon.nom.trim().length === 0}>
          {icone} {enCours ? actionEnCours : action}
        </Button>
        <Button type="button" size="md" variant="ghost" onClick={onAnnuler} disabled={enCours}>
          {V.cancel}
        </Button>
      </div>
    </div>
  );
}

function Ligne({
  voix,
  premiere,
  derniere,
  cle,
  enCours,
  onEditer,
  onBasculer,
  onDeplacer,
  onEchantillon,
}: {
  voix: VoixAdministree;
  premiere: boolean;
  derniere: boolean;
  cle: boolean;
  enCours: boolean;
  onEditer: () => void;
  onBasculer: () => void;
  onDeplacer: (sens: 'haut' | 'bas') => void;
  onEchantillon: () => void;
}) {
  const { enLecture, disponible, basculer: ecouter } = useEcoute(voix.extrait);

  return (
    <Card className={cn('flex flex-wrap items-center gap-3 p-4', !voix.active && 'opacity-60')}>
      <button
        type="button"
        onClick={ecouter}
        disabled={!disponible}
        aria-label={enLecture ? V.stop : disponible ? t(V.listen, { name: voix.nom }) : t(V.noSample, { name: voix.nom })}
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
          disponible ? 'bg-accent text-on-accent shadow-accent' : 'cursor-not-allowed bg-raised text-subtle',
        )}
      >
        {!disponible ? (
          <VolumeX aria-hidden className="size-4" />
        ) : enLecture ? (
          <Pause aria-hidden className="size-4" fill="currentColor" />
        ) : (
          <Play aria-hidden className="size-4 translate-x-px" fill="currentColor" />
        )}
      </button>

      <div className="min-w-[12rem] flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
          {voix.nom}
          {!voix.active && (
            <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-muted uppercase">{V.inactive}</span>
          )}
        </p>
        <p className="text-[12.5px] text-muted">
          {libelleGenre(voix.genre)} · {libelleAge(voix.age)} · {voix.langue}
          {voix.description ? ` · ${voix.description}` : ''}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-subtle">
          <span className="font-mono">{voix.id}</span>
          <span aria-hidden>·</span>
          {voix.extrait ? (
            <span className="inline-flex items-center gap-1 text-gain">
              <Volume2 aria-hidden className="size-3.5" />
              {voix.genereLe ? t(V.sampleOn, { date: dt.format(new Date(voix.genereLe)) }) : V.sampleReady}
            </span>
          ) : (
            <span>{V.noSampleYet}</span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" size="sm" variant="ghost" onClick={onEchantillon} disabled={enCours || !cle}>
          <RefreshCw aria-hidden /> {voix.extrait ? V.regenerate : V.generate}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onEditer} disabled={enCours} aria-label={`${V.edit} ${voix.nom}`}>
          <Pencil aria-hidden /> {V.edit}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onBasculer} disabled={enCours}>
          {voix.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {voix.active ? V.deactivate : V.activate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => onDeplacer('haut')}
          disabled={enCours || premiere}
          aria-label={`${V.up} : ${voix.nom}`}
        >
          <ArrowUp aria-hidden />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => onDeplacer('bas')}
          disabled={enCours || derniere}
          aria-label={`${V.down} : ${voix.nom}`}
        >
          <ArrowDown aria-hidden />
        </Button>
      </div>
    </Card>
  );
}
