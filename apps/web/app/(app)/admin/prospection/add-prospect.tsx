'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Info, Link2, Plus, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { Avatar } from '@/components/crm/bits';
import { fr, t } from '@/messages/fr';
import { analyser, creerProspect, type Fiche } from './actions';

const C = fr.crm;

type Etape =
  | { nom: 'lien' }
  | { nom: 'recap'; fiche: Fiche; source: string; warning: string | null; scoreOff: boolean };

const vide = (handle: string): Fiche => ({
  handle,
  url: `https://www.tiktok.com/@${handle}`,
  displayName: null,
  avatarUrl: null,
  bio: null,
  followers: null,
  videos: null,
  likes: null,
  email: null,
  instagram: null,
  links: [],
  niche: null,
  summary: null,
  score: null,
  reason: null,
  scoreModel: null,
});

/**
 * Ajout d'un créateur. Deux temps, toujours : on récupère, puis on vérifie.
 * La fiche récapitulative est entièrement modifiable, et rien n'oblige à
 * passer par l'analyse — « Saisir à la main » ouvre le même formulaire vide.
 */
export function AddProspect({ providers }: { providers: string[] }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [etape, setEtape] = useState<Etape>({ nom: 'lien' });
  const [entree, setEntree] = useState('');
  const [erreur, setErreur] = useState<{ message: string; existingId?: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  const reinitialiser = () => {
    setEtape({ nom: 'lien' });
    setEntree('');
    setErreur(null);
  };

  const lancer = () =>
    demarrer(async () => {
      setErreur(null);
      const r = await analyser(entree);
      if (!r.ok) {
        setErreur({ message: r.message, existingId: r.existingId });
        return;
      }
      setEtape({ nom: 'recap', fiche: r.fiche, source: r.source, warning: r.warning, scoreOff: r.scoreOff });
    });

  const manuel = () => {
    const handle = entree.trim().replace(/^@/, '').replace(/^.*tiktok\.com\/@/, '').split(/[/?]/)[0] ?? '';
    if (!/^[A-Za-z0-9._]{1,24}$/.test(handle)) {
      setErreur({ message: 'Entre d’abord le pseudo TikTok, même sans lien.' });
      return;
    }
    setErreur(null);
    setEtape({ nom: 'recap', fiche: vide(handle), source: 'manuel', warning: null, scoreOff: false });
  };

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        setOuvert(o);
        if (!o) reinitialiser();
      }}
    >
      <DialogTrigger asChild>
        <Button size="md">
          <Plus aria-hidden /> {C.add}
        </Button>
      </DialogTrigger>

      <DialogContent
        className="max-h-[90dvh] max-w-lg overflow-y-auto"
        title={etape.nom === 'lien' ? C.add : C.recap}
        description={etape.nom === 'lien' ? C.addLead : C.recapLead}
      >
        {etape.nom === 'lien' ? (
          <div className="mt-5 space-y-4">
            <div>
              <Label htmlFor="crm-url">{C.urlLabel}</Label>
              <Input
                id="crm-url"
                value={entree}
                onChange={(e) => setEntree(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !enCours && lancer()}
                placeholder={C.urlPlaceholder}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="mt-1.5"
              />
              {providers.length === 0 && <FieldHint className="mt-1.5">{C.noProvider}</FieldHint>}
            </div>

            {erreur && (
              <p role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
                <TriangleAlert aria-hidden className="size-4 shrink-0" />
                {erreur.message}
                {erreur.existingId && (
                  <Link href={`/admin/prospection/${erreur.existingId}`} className="font-semibold underline underline-offset-2">
                    {C.openExisting}
                  </Link>
                )}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button size="md" onClick={lancer} disabled={enCours || !entree.trim()}>
                <Sparkles aria-hidden /> {enCours ? C.analysing : C.analyse}
              </Button>
              <Button size="md" variant="secondary" onClick={manuel} disabled={enCours}>
                {C.manual}
              </Button>
            </div>
          </div>
        ) : (
          <Recap
            etape={etape}
            onRetour={reinitialiser}
            onEnregistre={(id) => {
              setOuvert(false);
              reinitialiser();
              router.push(`/admin/prospection/${id}`);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */

function Recap({
  etape,
  onRetour,
  onEnregistre,
}: {
  etape: Extract<Etape, { nom: 'recap' }>;
  onRetour: () => void;
  onEnregistre: (id: string) => void;
}) {
  const [f, setF] = useState<Fiche>(etape.fiche);
  const [notes, setNotes] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const set = <K extends keyof Fiche>(k: K, v: Fiche[K]) => setF((p) => ({ ...p, [k]: v }));
  const txt = (k: 'displayName' | 'email' | 'instagram' | 'niche' | 'summary' | 'bio') => ({
    value: f[k] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, (e.target.value || null) as Fiche[typeof k]),
  });
  const num = (k: 'followers' | 'videos' | 'likes') => ({
    value: f[k] === null ? '' : String(f[k]),
    inputMode: 'numeric' as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value.replace(/[^\d]/g, '');
      set(k, v === '' ? null : Number(v));
    },
  });

  const enregistrer = () =>
    demarrer(async () => {
      setErreur(null);
      const r = await creerProspect({ ...f, source: etape.source, notes: notes.trim() || null });
      if (r.ok) onEnregistre(r.id);
      else setErreur(r.message);
    });

  return (
    <div className="mt-5 space-y-4">
      <div className="flex items-center gap-3">
        <Avatar src={f.avatarUrl} name={f.displayName ?? f.handle} size={44} />
        <div className="min-w-0">
          <p className="truncate font-semibold">@{f.handle}</p>
          <p className="text-[12.5px] text-muted">
            {t(C.source, { source: etape.source === 'manuel' ? C.sourceManual : etape.source })}
          </p>
        </div>
      </div>

      {etape.warning && (
        <p className="flex gap-2 rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-[13px] leading-snug text-warn">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> {etape.warning}
        </p>
      )}
      {etape.scoreOff && (
        <p className="flex gap-2 rounded-xl border border-line bg-fg/4 px-3.5 py-2.5 text-[13px] leading-snug text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> {C.scoreOff}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label={C.fields.displayName} id="r-nom">
          <Input id="r-nom" {...txt('displayName')} />
        </Champ>
        <Champ label={C.fields.niche} id="r-niche">
          <Input id="r-niche" {...txt('niche')} />
        </Champ>
        <Champ label={C.fields.followers} id="r-ab">
          <Input id="r-ab" {...num('followers')} />
        </Champ>
        <Champ label={C.fields.videos} id="r-vid">
          <Input id="r-vid" {...num('videos')} />
        </Champ>
        <Champ label={C.fields.likes} id="r-lik">
          <Input id="r-lik" {...num('likes')} />
        </Champ>
        <Champ label={C.fields.email} id="r-mail">
          <Input id="r-mail" type="email" autoComplete="off" {...txt('email')} />
        </Champ>
        <Champ label={C.fields.instagram} id="r-ig">
          <Input id="r-ig" {...txt('instagram')} />
        </Champ>
      </div>

      <Champ label={C.fields.bio} id="r-bio">
        <Textarea id="r-bio" rows={2} className="min-h-0" {...txt('bio')} />
      </Champ>

      <Champ label={C.fields.summary} id="r-res">
        <Textarea id="r-res" rows={2} className="min-h-0" {...txt('summary')} />
      </Champ>

      {f.score !== null && (
        <div className="rounded-xl border border-line bg-fg/4 p-3.5">
          <p className="text-sm font-semibold">
            {C.fields.score} : <span className="tabular-nums">{f.score}/100</span>
          </p>
          {f.reason && <p className="mt-1 text-[13px] leading-snug text-muted">{f.reason}</p>}
        </div>
      )}

      {f.links.length > 0 && (
        <div>
          <p className="text-sm font-semibold">{C.fields.links}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {f.links.map((l) => (
              <li key={l.url}>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-[12.5px] text-muted">
                  <Link2 aria-hidden className="size-3.5" /> {l.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Champ label={C.fields.notes} id="r-notes">
        <Textarea id="r-notes" rows={2} className="min-h-0" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={C.notePlaceholder} />
      </Champ>

      {erreur && (
        <p role="alert" className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
          {erreur}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="md" onClick={enregistrer} disabled={enCours}>
          {enCours ? C.saving : C.save}
        </Button>
        <Button size="md" variant="secondary" onClick={onRetour} disabled={enCours}>
          {C.cancel}
        </Button>
      </div>
    </div>
  );
}

const Champ = ({ label, id, children }: { label: string; id: string; children: React.ReactNode }) => (
  <div>
    <Label htmlFor={id} className="mb-1.5 block text-[12.5px]">
      {label}
    </Label>
    {children}
  </div>
);
