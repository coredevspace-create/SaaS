'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, FileJson, Info, MousePointerClick, TriangleAlert, Upload } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CANAL, ORIGINES_TIKTOK } from '@/lib/crm/bookmarklet';
import { lireFichierExport } from '@/lib/crm/tiktok-export';
import { fr, t } from '@/messages/fr';
import { preparer, type Preparation } from './actions';
import { Selection } from './selection';

const C = fr.crm.import;

export type Entree = { handle: string; followedAt: string | null };

type Etape =
  | { nom: 'accueil' }
  | { nom: 'selection'; prep: Extract<Preparation, { ok: true }>; source: 'fichier' | 'bouton' };

export function Importer({ providers }: { providers: string[] }) {
  const params = useSearchParams();
  const attendLeBouton = params.get('source') === 'bouton';
  const [etape, setEtape] = useState<Etape>({ nom: 'accueil' });
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  /** Envoie une liste de pseudos au serveur, qui dit ce qui existe déjà. */
  const verifier = useCallback(
    (entrees: Entree[], source: 'fichier' | 'bouton') =>
      demarrer(async () => {
        setErreur(null);
        const prep = await preparer(entrees);
        if (!prep.ok) {
          setErreur(prep.message);
          return;
        }
        setEtape({ nom: 'selection', prep, source });
      }),
    [],
  );

  /* ---------------- le fichier d'export ---------------- */

  const lireFichier = (fichier: File) =>
    demarrer(async () => {
      setErreur(null);
      setInfo(null);
      const data = new Uint8Array(await fichier.arrayBuffer());
      const lecture = await lireFichierExport(fichier.name, data);
      if (!lecture.ok) {
        setErreur(lecture.raison);
        return;
      }
      setInfo(t(C.readingFound, { n: lecture.abonnements.length }));
      verifier(lecture.abonnements.map((a) => ({ handle: a.handle, followedAt: a.followedAt })), 'fichier');
    });

  /* ---------------- le bouton du navigateur ---------------- */

  const dejaRecu = useRef(false);
  useEffect(() => {
    if (!attendLeBouton) return;
    // Le jeton vit dans le fragment : il n'atteint jamais le serveur. Il sert
    // au favori et à cette page à se reconnaître.
    const jeton = new URLSearchParams(window.location.hash.slice(1)).get('j') ?? '';

    const surMessage = (e: MessageEvent) => {
      // Origine vérifiée AVANT de regarder le contenu : un message venu d'une
      // autre page n'est pas lu du tout.
      if (!ORIGINES_TIKTOK.includes(e.origin)) return;
      const d = e.data as { canal?: string; type?: string; jeton?: string; comptes?: unknown };
      if (d?.canal !== CANAL || d.type !== 'comptes' || (jeton && d.jeton !== jeton)) return;
      if (!Array.isArray(d.comptes) || dejaRecu.current) return;
      dejaRecu.current = true;
      setInfo(C.received);
      verifier(
        d.comptes.filter((c): c is string => typeof c === 'string').slice(0, 5000).map((handle) => ({ handle, followedAt: null })),
        'bouton',
      );
    };
    window.addEventListener('message', surMessage);

    // On annonce qu'on est prête, aux seules origines TikTok. Ce message ne
    // contient aucune donnée, seulement le jeton de reconnaissance.
    for (const origine of ORIGINES_TIKTOK) {
      try {
        window.opener?.postMessage({ canal: CANAL, type: 'pret', jeton }, origine);
      } catch {
        /* pas d'ouvreur, ou origine refusée : on attend simplement */
      }
    }
    return () => window.removeEventListener('message', surMessage);
  }, [attendLeBouton, verifier]);

  /* ---------------- rendu ---------------- */

  if (etape.nom === 'selection') {
    return (
      <Selection
        prep={etape.prep}
        source={etape.source}
        providers={providers}
        onRecommencer={() => {
          dejaRecu.current = false;
          setInfo(null);
          setEtape({ nom: 'accueil' });
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/admin/prospection" className="-my-2 inline-flex items-center gap-1.5 py-2 text-sm font-medium text-muted hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" /> {C.back}
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">{C.title}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{C.lead}</p>
      </div>

      {erreur && (
        <p role="alert" className="flex gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm leading-snug text-accent-ink">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">{C.readingFailed}.</strong> {erreur}
          </span>
        </p>
      )}
      {info && !erreur && (
        <p className="rounded-xl border border-line bg-fg/4 px-3.5 py-2.5 text-sm text-muted">{info}</p>
      )}

      {attendLeBouton && !info && (
        <Card className="p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-accent" />
            {C.waiting}
          </p>
          <p className="mt-1.5 text-[13px] leading-snug text-muted">{C.waitingHint}</p>
        </Card>
      )}

      <DepotFichier onFichier={lireFichier} enCours={enCours} />

      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <MousePointerClick aria-hidden className="size-4 text-muted" /> {C.buttonTitle}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">{C.buttonLead}</p>
        <Button asChild variant="secondary" size="md" className="mt-3.5">
          <Link href="/admin/prospection/bouton">{C.buttonHow}</Link>
        </Button>
      </Card>

      <Accordion type="single" collapsible>
        <AccordionItem value="comment">
          <AccordionTrigger>{C.howTo}</AccordionTrigger>
          <AccordionContent>
            <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted">
              {C.howToSteps.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ol>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DepotFichier({ onFichier, enCours }: { onFichier: (f: File) => void; enCours: boolean }) {
  const champ = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);

  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <FileJson aria-hidden className="size-4 text-muted" /> {C.fileTitle}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{C.fileLead}</p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSurvol(false);
          const f = e.dataTransfer.files[0];
          if (f) onFichier(f);
        }}
        className={`mt-4 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
          survol ? 'border-accent bg-accent-soft' : 'border-line-strong'
        }`}
      >
        <Upload aria-hidden className="mx-auto size-5 text-muted" />
        <p className="mt-2 text-sm text-muted">{C.fileDrop}</p>
        <input
          ref={champ}
          type="file"
          accept=".zip,.json,application/zip,application/json"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFichier(f);
            e.target.value = '';
          }}
        />
        <Button size="md" variant="secondary" className="mt-3" onClick={() => champ.current?.click()} disabled={enCours}>
          {enCours ? C.fileReading : C.filePick}
        </Button>
      </div>

      <p className="mt-3 flex gap-2 text-[12.5px] leading-snug text-subtle">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {C.fileLocal}
      </p>
    </Card>
  );
}
