import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { MARGE_ALERTE_POURCENT, RELEVE_LE, coutVideoEur } from '@storybloc/shared';
import { PageHeader } from '@/components/app/page-header';
import { Card } from '@/components/ui/card';
import { BUDGET_IA, grilleCredits, margeAbonnes, type Abonne } from '@/lib/data/marge';
import { getViewer } from '@/lib/data/viewer';
import { formatEuros } from '@/lib/pricing';
import { fr } from '@/messages/fr';

export const metadata: Metadata = { title: fr.marge.title, robots: { index: false } };

const M = fr.marge;
const JOURS = 30;

/** Les coûts sont des centimes de centime : deux décimales mentiraient. */
const eur = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n);
const pct = (n: number) => `${n.toFixed(1).replace('.', ',')} %`;
/** Un total mensuel se lit au centime : trois décimales feraient bégayer. */
const euro2 = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const dt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export default async function MargePage() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) notFound();
  const data = await margeAbonnes(JOURS);

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title={M.title} lead={M.lead.replace('{jours}', String(JOURS))} className="mb-0" />
        <p role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
          {M.noKey}
        </p>
      </div>
    );
  }

  const parVideo = coutVideoEur(60);
  const grille = grilleCredits();

  return (
    <div className="space-y-10">
      <PageHeader title={M.title} lead={M.lead.replace('{jours}', String(JOURS))} className="mb-0" />

      {/* ---- le total de la période ---- */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Chiffre libelle={M.ca} valeur={eur(data.caTotal)} />
        <Chiffre libelle={M.cout} valeur={eur(data.coutTotal)} />
        <Chiffre
          libelle={M.marge}
          valeur={data.margeGlobale === null ? '—' : pct(data.margeGlobale)}
          aide={data.margeGlobale === null ? M.margeNone : undefined}
          alerte={data.margeGlobale !== null && data.margeGlobale < MARGE_ALERTE_POURCENT}
        />
      </section>

      {/* ---- le détail, un compte par ligne ---- */}
      {data.abonnes.length === 0 ? (
        <Card className="px-5 py-8 text-center">
          <p className="font-semibold">{M.emptyTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-[13.5px] leading-relaxed text-muted">{M.emptyText.replace('{jours}', String(JOURS))}</p>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-[13.5px]">
            <caption className="sr-only">{M.title}</caption>
            <thead>
              <tr className="border-b border-line text-left text-[12px] text-muted">
                <th scope="col" className="px-4 py-2.5 font-medium">{M.cols.compte}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{M.cols.offre}</th>
                {[M.cols.videos, M.cols.credits, M.cols.writing, M.cols.staging, M.cols.voice, M.cols.render, M.cols.cout, M.cols.ca, M.cols.marge].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5 text-right font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.abonnes.map((a) => (
                <Ligne key={a.user_id} a={a} />
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* ---- ce que les administrateurs ont coûté, à part ---- */}
      <p className="text-[13.5px] leading-relaxed text-muted">
        <strong className="font-semibold text-ink">{M.adminTitle}</strong>{' '}
        {data.admin.cout === 0 && data.admin.videos === 0
          ? M.adminNone
          : M.adminText
              .replace('{cout}', eur(data.admin.cout))
              .replace('{videos}', data.admin.videos === 1 ? '1 vidéo' : `${data.admin.videos} vidéos`)}
      </p>

      {/* ---- la grille de crédits ---- */}
      <section>
        <h2 className="text-base font-semibold">{M.grilleTitle}</h2>
        <p className="mb-3 mt-1 text-[13.5px] leading-relaxed text-muted">{M.grilleLead}</p>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-[13.5px]">
            <caption className="sr-only">{M.grilleTitle}</caption>
            <thead>
              <tr className="border-b border-line text-left text-[12px] text-muted">
                <th scope="col" className="px-4 py-2.5 font-medium">{M.grilleCols.offre}</th>
                {[M.grilleCols.videos, M.grilleCols.ca, M.grilleCols.cout, M.grilleCols.marge].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5 text-right font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grille.map((g) => (
                <tr key={g.offre} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5 font-medium">{g.offre}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{g.videos}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatEuros(g.ca)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{euro2(g.cout)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{pct(g.marge)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
          {M.budget.replace('{rendu}', eur(parVideo.rendu)).replace('{voix}', eur(parVideo.voix)).replace('{ia}', eur(BUDGET_IA))}
        </p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
          {M.doc} Prix relevés le {dt.format(new Date(RELEVE_LE))}.
        </p>
      </section>
    </div>
  );
}

function Chiffre({ libelle, valeur, aide, alerte }: { libelle: string; valeur: string; aide?: string; alerte?: boolean }) {
  return (
    <Card className="px-5 py-4">
      <p className="text-[12px] text-muted">{libelle}</p>
      <p className={`mt-0.5 text-2xl font-semibold tabular-nums ${alerte ? 'text-warn' : ''}`}>{valeur}</p>
      {aide && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{aide}</p>}
    </Card>
  );
}

function Ligne({ a }: { a: Abonne }) {
  return (
    <tr className="border-b border-line last:border-0">
      <td className="px-4 py-2.5">{a.display_name ?? M.sansNom}</td>
      <td className="px-4 py-2.5">{a.offre ?? <span className="text-muted">{M.sansOffre}</span>}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{a.videos}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{a.credits_spent}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{eur(Number(a.cost_writing))}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{eur(Number(a.cost_staging))}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{eur(Number(a.cost_voice))}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{eur(Number(a.cost_render))}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{eur(Number(a.cost_total))}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{a.ca > 0 ? formatEuros(a.ca) : '—'}</td>
      <td className="px-4 py-2.5 text-right">
        {a.marge === null ? (
          <span className="text-muted">—</span>
        ) : a.alerte ? (
          <span className="inline-flex items-center gap-1 font-semibold text-warn" title={M.alerte.replace('{seuil}', String(MARGE_ALERTE_POURCENT))}>
            <AlertTriangle aria-hidden className="size-3.5" />
            {pct(a.marge)}
          </span>
        ) : (
          <span className="font-semibold tabular-nums">{pct(a.marge)}</span>
        )}
      </td>
    </tr>
  );
}
