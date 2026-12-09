'use client';

import { useMemo, useState } from 'react';
import { Pause, Play, VolumeX } from 'lucide-react';
import { ChoiceCard } from '@/components/app/choice-card';
import { Pills } from '@/components/ui/pills';
import { AGES, GENRES, libelleAge, libelleGenre, type Voix } from '@/lib/voices/types';
import { cn } from '@/lib/utils';
import { fr, t } from '@/messages/fr';
import { useEcoute } from './ecoute';

const V = fr.voices;

/**
 * Sélecteur de voix, utilisé partout où l'on choisit une voix : le formulaire
 * « Nouvelle vidéo », le parcours /start, et la fiche d'un personnage.
 *
 * La liste vient TOUJOURS d'une requête (lib/data/voices) : ce composant ne
 * connaît aucune voix. S'il n'en reçoit aucune, il le dit, au lieu d'en
 * proposer une qui échouerait au rendu.
 */

type Filtre<T extends string> = T | 'tous';

/** Les filtres n'apparaissent qu'à partir de ce nombre de voix : en dessous,
 *  deux rangées de pilules pour trois lignes de liste, c'est du bruit. */
const SEUIL_FILTRES = 4;

export function filtrer(voix: Voix[], genre: Filtre<Voix['genre']>, age: Filtre<Voix['age']>) {
  return voix.filter((v) => (genre === 'tous' || v.genre === genre) && (age === 'tous' || v.age === age));
}

export function SelecteurVoix({
  voix,
  valeur,
  onChange,
  nom = 'voice',
  colonnes = 2,
  className,
}: {
  voix: Voix[];
  valeur: string | null;
  onChange: (id: string) => void;
  /** Nom du groupe de boutons radio : distinct si deux sélecteurs cohabitent. */
  nom?: string;
  colonnes?: 1 | 2;
  className?: string;
}) {
  const [genre, setGenre] = useState<Filtre<Voix['genre']>>('tous');
  const [age, setAge] = useState<Filtre<Voix['age']>>('tous');

  /* Les filtres ne proposent que les valeurs réellement présentes : inutile
     d'offrir « Âgée » si aucune voix du catalogue ne l'est. */
  const presents = useMemo(
    () => ({
      genres: GENRES.filter((g) => voix.some((v) => v.genre === g.id)),
      ages: AGES.filter((a) => voix.some((v) => v.age === a.id)),
    }),
    [voix],
  );

  const visibles = useMemo(() => {
    const liste = filtrer(voix, genre, age);
    /* La voix déjà choisie reste visible même si les filtres l'excluent :
       sinon on validerait un formulaire avec une voix qu'on ne voit plus. */
    const choisie = voix.find((v) => v.id === valeur);
    return choisie && !liste.includes(choisie) ? [choisie, ...liste] : liste;
  }, [voix, genre, age, valeur]);

  const avecFiltres = voix.length >= SEUIL_FILTRES && (presents.genres.length > 1 || presents.ages.length > 1);

  if (voix.length === 0) {
    return (
      <p role="status" className="rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-[13.5px] text-warn">
        {V.empty}
      </p>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {avecFiltres && (
        <div className="flex flex-wrap gap-2">
          {presents.genres.length > 1 && (
            <Pills
              label={V.filterGender}
              size="sm"
              value={genre}
              onChange={setGenre}
              options={[{ value: 'tous' as const, label: V.allGenders }, ...presents.genres.map((g) => ({ value: g.id, label: g.label }))]}
            />
          )}
          {presents.ages.length > 1 && (
            <Pills
              label={V.filterAge}
              size="sm"
              value={age}
              onChange={setAge}
              options={[{ value: 'tous' as const, label: V.allAges }, ...presents.ages.map((a) => ({ value: a.id, label: a.label }))]}
            />
          )}
        </div>
      )}

      {visibles.length === 0 ? (
        <p role="status" className="text-[13.5px] text-muted">
          {V.noMatch}
        </p>
      ) : (
        <div className={cn('grid gap-3', colonnes === 2 && 'sm:grid-cols-2')}>
          {visibles.map((v) => (
            <CarteVoix key={v.id} voix={v} nom={nom} choisie={valeur === v.id} onChoisir={() => onChange(v.id)} />
          ))}
        </div>
      )}
      <p className="text-[12px] text-subtle">{V.sampleNote}</p>
    </div>
  );
}

function CarteVoix({
  voix,
  nom,
  choisie,
  onChoisir,
}: {
  voix: Voix;
  nom: string;
  choisie: boolean;
  onChoisir: () => void;
}) {
  const { enLecture, disponible, basculer } = useEcoute(voix.extrait);

  return (
    <ChoiceCard
      inputProps={{ name: nom, value: voix.id, checked: choisie, onChange: onChoisir }}
      className="flex items-center gap-3 p-3.5"
    >
      <button
        type="button"
        disabled={!disponible}
        onClick={(e) => {
          e.preventDefault(); // cliquer sur « écouter » ne choisit pas la voix
          basculer();
        }}
        aria-label={enLecture ? V.stop : disponible ? t(V.listen, { name: voix.nom }) : t(V.noSample, { name: voix.nom })}
        className={cn(
          'relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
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
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{voix.nom}</span>
        <span className="block text-[12.5px] text-muted">
          {libelleGenre(voix.genre)} · {libelleAge(voix.age)}
          {voix.description ? ` · ${voix.description}` : ''}
        </span>
      </span>
    </ChoiceCard>
  );
}
