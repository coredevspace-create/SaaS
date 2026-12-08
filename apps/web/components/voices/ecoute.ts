'use client';

import { useEffect, useState } from 'react';

/**
 * Écoute des extraits de voix : un seul à la fois, dans toute la page.
 *
 * Chaque carte de voix a son bouton, mais il n'y a qu'UN élément <audio>,
 * partagé au niveau du module. Deux raisons :
 *
 *  — superposer deux narrations ne permet d'en juger aucune ; cliquer sur une
 *    voix doit couper la précédente, pas s'y ajouter ;
 *  — un <audio> par carte, c'est une requête réseau par carte dès qu'un
 *    navigateur décide de précharger. Avec une douzaine de voix au catalogue,
 *    on paie le transfert d'extraits que personne n'écoute.
 *
 * Les extraits sont des fichiers déjà synthétisés et déposés dans le Storage
 * (voir /admin/voix) : écouter ne rappelle JAMAIS ElevenLabs, et ne coûte donc
 * rien. C'est tout l'intérêt de les générer une fois pour toutes.
 */

let audio: HTMLAudioElement | null = null;
/** L'URL en cours de lecture, ou null. Source de vérité unique. */
let actuel: string | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => {
  for (const f of abonnes) f();
};

function element() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    /* On ne s'abonne PAS à 'pause' : c'est nous qui mettons en pause, et
       l'événement arrive après coup — il effacerait l'état qu'on vient
       d'écrire en démarrant la voix suivante. */
    const fini = () => {
      actuel = null;
      prevenir();
    };
    audio.addEventListener('ended', fini);
    audio.addEventListener('error', fini);
  }
  return audio;
}

export interface Ecoute {
  /** Cet extrait est-il en train de jouer ? */
  enLecture: boolean;
  /** Y a-t-il un extrait à écouter ? Faux tant qu'il n'a pas été généré. */
  disponible: boolean;
  basculer: () => void;
}

export function useEcoute(url: string | null): Ecoute {
  const [, forcer] = useState(0);

  useEffect(() => {
    const f = () => forcer((n) => n + 1);
    abonnes.add(f);
    return () => {
      abonnes.delete(f);
    };
  }, []);

  const basculer = () => {
    if (!url) return;
    const a = element();
    if (actuel === url) {
      a.pause();
      actuel = null;
      prevenir();
      return;
    }
    a.pause();
    a.src = url;
    a.currentTime = 0;
    actuel = url;
    prevenir();
    void a.play().catch(() => {
      /* Lecture refusée (fichier absent, geste non reconnu) : on repasse le
         bouton à l'arrêt plutôt que de laisser une icône « pause » qui ment. */
      if (actuel === url) {
        actuel = null;
        prevenir();
      }
    });
  };

  return { enLecture: Boolean(url) && actuel === url, disponible: Boolean(url), basculer };
}
