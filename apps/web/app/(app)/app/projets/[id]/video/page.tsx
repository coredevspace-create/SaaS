import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CircleCheck, Download, FileText, Shuffle, Trash2, TriangleAlert } from 'lucide-react';
import { CopyButton } from '@/components/app/copy-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PhoneMockup } from '@/components/ui/phone-mockup';
import { refundFor } from '@/lib/data/ledger';
import { getProject } from '@/lib/data/projects';
import { RETENTION_DAYS, expiresAt, formatDate, isExpiringSoon } from '@/lib/retention/regle';
import { signedUrl } from '@/lib/storage';
import { fr, t } from '@/messages/fr';

export const metadata: Metadata = { title: fr.video.title };

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getProject(id);
  if (!detail) notFound();
  const job = detail.job;
  if (!job) redirect(`/app/projets/${id}`);
  const v = fr.video;
  const variantHref = `/app/nouvelle?idee=${encodeURIComponent(detail.project.idea)}`;

  if (job.stage === 'failed') {
    const refunded = await refundFor(job.id);
    return (
      <Card role="alert" className="mx-auto mt-8 max-w-md p-7 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
          <TriangleAlert aria-hidden className="size-6" />
        </span>
        <h1 className="h3 mt-4">{v.failedTitle}</h1>
        <p className="mt-1 text-sm font-medium">{detail.title}</p>
        <p className="mt-3 text-sm text-muted">{v.failedText}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gain-soft px-3 py-1 text-sm font-semibold text-gain">
          <CircleCheck aria-hidden className="size-4" />
          {refunded > 0 ? t(v.refunded, { n: refunded }) : v.refundPending}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild size="md">
            <Link href={`/app/projets/${id}`}>{v.retry}</Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href="/app">{fr.app.back}</Link>
          </Button>
        </div>
      </Card>
    );
  }
  if (job.stage !== 'done') redirect(`/app/projets/${id}/rendu`);

  /* Les fichiers purgés après 90 jours : l'écran le dit, au lieu de proposer
     trois boutons de téléchargement qui renverraient une erreur. L'histoire
     et son script, eux, sont toujours là — c'est ce que les conditions
     d'utilisation promettent. */
  const expire = Boolean(detail.project.files_expired_at);
  const dateExpiration = formatDate(expiresAt(detail.project.created_at));
  const bientot = !expire && isExpiringSoon(detail.project.created_at);

  if (expire) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-7 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-muted">
          <Trash2 aria-hidden className="size-6" />
        </span>
        <h1 className="h3 mt-4">{v.expiredTitle}</h1>
        <p className="mt-1 text-sm font-medium">{detail.title}</p>
        <p className="mt-3 text-sm text-muted">{t(v.expiredText, { n: RETENTION_DAYS })}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild size="md">
            <Link href={variantHref}>
              <Shuffle aria-hidden /> {v.variant}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href={`/app/projets/${id}`}>{v.retry}</Link>
          </Button>
        </div>
      </Card>
    );
  }

  // Signées côté serveur, APRÈS la lecture RLS du projet (getProject).
  const [play, mp4, srt] = await Promise.all([signedUrl(job.output_url), signedUrl(job.output_url, true), signedUrl(job.srt_url, true)]);
  const description = detail.script?.description ?? '';
  const hashtags = (detail.script?.hashtags ?? []).map((h) => `#${h}`).join(' ');

  return (
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[19rem_1fr] lg:items-start">
      <div>
        <PhoneMockup>
          {play ? (
            <video src={play} poster={job.thumbnail_url ?? undefined} controls playsInline preload="none" className="size-full bg-black object-contain" aria-label={detail.title} />
          ) : (
            <p className="flex size-full items-center justify-center p-6 text-center text-sm text-muted">{v.unavailable}</p>
          )}
        </PhoneMockup>
      </div>

      <div className="min-w-0 space-y-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-gain">
            <CircleCheck aria-hidden className="size-4" /> {v.title}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{detail.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild size="md" aria-disabled={!mp4}>
            <a href={mp4 ?? '#'} download>
              <Download aria-hidden /> {v.download}
            </a>
          </Button>
          <Button asChild variant="secondary" size="md">
            <a href={srt ?? '#'} download aria-disabled={!srt} className={srt ? undefined : 'pointer-events-none opacity-45'}>
              <FileText aria-hidden /> {v.srt}
            </a>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href={variantHref}>
              <Shuffle aria-hidden /> {v.variant}
            </Link>
          </Button>
        </div>
        <p className="-mt-3 text-xs text-subtle">
          {/* Quand le bandeau d'échéance est affiché juste en dessous, il dit
              déjà la date : la répéter ici n'ajoute rien et dilue l'alerte. */}
          {v.linkNote}
          {!bientot && <> · {t(v.availableUntil, { date: dateExpiration })}</>}
        </p>

        {/* À sept jours de l'échéance, la ligne discrète ne suffit plus :
            c'est le moment où il faut vraiment télécharger. */}
        {bientot && (
          <div role="status" className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3">
            <p className="text-sm font-semibold text-warn">{t(v.expiringTitle, { date: dateExpiration })}</p>
            <p className="mt-1 text-sm text-warn/90">{t(v.expiringText, { n: RETENTION_DAYS })}</p>
          </div>
        )}

        {description && (
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{v.description}</h2>
              <CopyButton text={description} label={v.description} />
            </div>
            <p className="mt-2 text-[15px] text-fg/85">{description}</p>
          </Card>
        )}
        {hashtags && (
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{v.hashtags}</h2>
              <CopyButton text={hashtags} label={v.hashtags} />
            </div>
            <p className="mt-2 text-[15px] font-medium text-teal">{hashtags}</p>
          </Card>
        )}
      </div>
    </div>
  );
}
