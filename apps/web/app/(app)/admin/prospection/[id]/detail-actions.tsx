'use client';

import { useState, useTransition } from 'react';
import { Archive, Check, MessageSquarePlus, Pencil, RefreshCw, Sparkles, Undo2, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { ProspectEventRow } from '@/lib/supabase/types';
import { fr } from '@/messages/fr';
import { ajouterNote, archiver, modifierFiche, noterContact, promouvoirEnAffilie, rafraichir, recalculerScore } from '../actions';

const C = fr.crm;
const dtl = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export interface FicheEditable {
  displayName: string | null;
  email: string | null;
  instagram: string | null;
  niche: string | null;
  summary: string | null;
  followers: number | null;
  videos: number | null;
  likes: number | null;
  notes: string | null;
}

/**
 * Les actions d'une fiche. Chacune appelle une action serveur qui revérifie
 * le rôle admin : ces boutons sont une commodité, pas la sécurité.
 */
export function Actions({
  id,
  archived,
  accepted,
  email,
  scoreOn,
  fiche,
}: {
  id: string;
  archived: boolean;
  accepted: boolean;
  email: string | null;
  scoreOn: boolean;
  fiche: FicheEditable;
}) {
  const [message, setMessage] = useState<{ ton: 'ok' | 'ko'; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  const lancer = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    demarrer(async () => {
      setMessage(null);
      const r = await fn();
      if (r.message) setMessage({ ton: r.ok ? 'ok' : 'ko', texte: r.message });
    });

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap gap-2">
        <NoteDialog id={id} />
        <ContactDialog id={id} />
        <EditDialog id={id} fiche={fiche} />
        <PromoteDialog id={id} email={email} accepted={accepted} />
        <Button variant="secondary" size="sm" disabled={enCours} onClick={() => lancer(() => rafraichir(id))}>
          <RefreshCw aria-hidden /> {C.refetch}
        </Button>
        {scoreOn && (
          <Button variant="secondary" size="sm" disabled={enCours} onClick={() => lancer(() => recalculerScore(id))}>
            <Sparkles aria-hidden /> {C.rescore}
          </Button>
        )}
        <Button variant="secondary" size="sm" disabled={enCours} onClick={() => lancer(async () => ({ ...(await archiver(id, !archived)), message: undefined }))}>
          {archived ? <Undo2 aria-hidden /> : <Archive aria-hidden />}
          {archived ? C.unarchive : C.archive}
        </Button>
      </div>
      {!scoreOn && <FieldHint>{C.scoreOff}</FieldHint>}
      {message && (
        <p
          role="status"
          className={
            message.ton === 'ok'
              ? 'rounded-xl border border-gain/30 bg-gain-soft px-3.5 py-2.5 text-sm text-gain'
              : 'rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink'
          }
        >
          {message.texte}
        </p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function NoteDialog({ id }: { id: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState('');
  const [enCours, demarrer] = useTransition();
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <MessageSquarePlus aria-hidden /> {C.addNote}
        </Button>
      </DialogTrigger>
      <DialogContent title={C.addNote}>
        <div className="mt-5 space-y-4">
          <Label htmlFor="note-corps" className="sr-only">
            {C.addNote}
          </Label>
          <Textarea id="note-corps" autoFocus rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={C.notePlaceholder} />
          <Button
            size="md"
            disabled={enCours || !texte.trim()}
            onClick={() =>
              demarrer(async () => {
                await ajouterNote({ id, body: texte });
                setTexte('');
                setOuvert(false);
              })
            }
          >
            <Check aria-hidden /> {C.addNote}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ContactDialog({ id }: { id: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [canal, setCanal] = useState<'tiktok' | 'instagram' | 'email' | 'autre'>('tiktok');
  const [texte, setTexte] = useState('');
  const [enCours, demarrer] = useTransition();
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Check aria-hidden /> {C.logContact}
        </Button>
      </DialogTrigger>
      <DialogContent title={C.logContact}>
        <div className="mt-5 space-y-4">
          <div>
            <Label htmlFor="ct-canal">{C.fields.contact}</Label>
            <Select id="ct-canal" className="mt-1.5" value={canal} onChange={(e) => setCanal(e.target.value as typeof canal)}>
              {(['tiktok', 'instagram', 'email', 'autre'] as const).map((c) => (
                <option key={c} value={c}>
                  {C.channels[c]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ct-corps">{C.fields.notes}</Label>
            <Textarea id="ct-corps" rows={3} className="mt-1.5" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={C.notePlaceholder} />
          </div>
          <Button
            size="md"
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                await noterContact({ id, channel: canal, body: texte });
                setTexte('');
                setOuvert(false);
              })
            }
          >
            {C.logContact}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({ id, fiche }: { id: string; fiche: FicheEditable }) {
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState(fiche);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const txt = (k: 'displayName' | 'email' | 'instagram' | 'niche' | 'summary' | 'notes') => ({
    value: f[k] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value || null })),
  });
  const num = (k: 'followers' | 'videos' | 'likes') => ({
    value: f[k] === null ? '' : String(f[k]),
    inputMode: 'numeric' as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value.replace(/[^\d]/g, '');
      setF((p) => ({ ...p, [k]: v === '' ? null : Number(v) }));
    },
  });

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Pencil aria-hidden /> {C.edit}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto" title={C.edit}>
        <div className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ id="e-nom" label={C.fields.displayName}>
              <Input id="e-nom" {...txt('displayName')} />
            </Champ>
            <Champ id="e-niche" label={C.fields.niche}>
              <Input id="e-niche" {...txt('niche')} />
            </Champ>
            <Champ id="e-mail" label={C.fields.email}>
              <Input id="e-mail" type="email" {...txt('email')} />
            </Champ>
            <Champ id="e-ig" label={C.fields.instagram}>
              <Input id="e-ig" {...txt('instagram')} />
            </Champ>
            <Champ id="e-ab" label={C.fields.followers}>
              <Input id="e-ab" {...num('followers')} />
            </Champ>
            <Champ id="e-vid" label={C.fields.videos}>
              <Input id="e-vid" {...num('videos')} />
            </Champ>
            <Champ id="e-lik" label={C.fields.likes}>
              <Input id="e-lik" {...num('likes')} />
            </Champ>
          </div>
          <Champ id="e-res" label={C.fields.summary}>
            <Textarea id="e-res" rows={2} className="min-h-0" {...txt('summary')} />
          </Champ>
          <Champ id="e-notes" label={C.fields.notes}>
            <Textarea id="e-notes" rows={3} className="min-h-0" {...txt('notes')} />
          </Champ>
          {erreur && (
            <p role="alert" className="rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
              {erreur}
            </p>
          )}
          <Button
            size="md"
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await modifierFiche({ id, ...f });
                if (r.ok) setOuvert(false);
                else setErreur(r.message);
              })
            }
          >
            {enCours ? C.saving : C.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PromoteDialog({ id, email, accepted }: { id: string; email: string | null; accepted: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [adresse, setAdresse] = useState(email ?? '');
  const [resultat, setResultat] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger asChild>
        <Button size="sm" variant={accepted ? 'secondary' : 'primary'}>
          <UserCheck aria-hidden /> {C.promote}
        </Button>
      </DialogTrigger>
      <DialogContent title={C.promote} description={C.promoteLead}>
        <div className="mt-5 space-y-4">
          <div>
            <Label htmlFor="pr-mail">{C.promoteEmail}</Label>
            <Input id="pr-mail" type="email" autoComplete="off" className="mt-1.5" value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="creatrice@exemple.fr" />
            <FieldHint className="mt-1.5">{C.promoteEmailHint}</FieldHint>
          </div>
          {resultat && (
            <p
              role="status"
              className={
                resultat.ok
                  ? 'rounded-xl border border-gain/30 bg-gain-soft px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] text-gain'
                  : 'rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink'
              }
            >
              {resultat.texte}
            </p>
          )}
          <Button
            size="md"
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                const r = await promouvoirEnAffilie({ id, email: adresse.trim() });
                setResultat({ ok: r.ok, texte: r.message });
              })
            }
          >
            {enCours ? C.promoting : C.promote}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const Champ = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => (
  <div>
    <Label htmlFor={id} className="mb-1.5 block text-[12.5px]">
      {label}
    </Label>
    {children}
  </div>
);

/* ------------------------------------------------------------------ */

/** Historique : une ligne par événement, la plus récente en haut. */
export function Journal({ events }: { events: ProspectEventRow[] }) {
  if (events.length === 0) return <p className="text-sm text-muted">{C.noHistory}</p>;
  return (
    <ol className="space-y-3">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3">
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-accent/60" />
          <div className="min-w-0 flex-1 border-b border-line pb-3 last:border-0">
            <p className="text-[13.5px] leading-snug">
              {e.body ?? resume(e)}
              {e.channel && <span className="text-muted"> · {C.channels[e.channel]}</span>}
            </p>
            <p className="mt-0.5 text-[12px] text-subtle">{dtl.format(new Date(e.created_at))}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function resume(e: ProspectEventRow): string {
  if (e.kind === 'status' && e.to_status) {
    return e.from_status ? `Statut : ${C.statuses[e.from_status]} → ${C.statuses[e.to_status]}` : `Statut : ${C.statuses[e.to_status]}`;
  }
  return e.kind === 'affiliate' ? C.promote : C.history;
}
