'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Check, Loader2, ShieldCheck } from 'lucide-react';
import { TONE_LABELS, startAnswersCompleteSchema } from '@storybloc/shared';
import { Button, ArrowIcon } from '@/components/ui/button';
import { PLANS, annualPerMonth, annualPrice, formatCredits, formatEuros, perDay, type Plan } from '@/lib/pricing';
import { useStart } from '@/lib/start/store';
import { EVENTS, track } from '@/lib/start/track';
import { cn } from '@/lib/utils';

/**
 * Paywall du parcours.
 *
 * CE QU'ON NE FAIT PAS, et qui n'est pas un oubli : aucun compte à rebours,
 * aucune réduction « limitée », aucun prix barré qui n'a jamais été pratiqué.
 * En droit français ce sont des pratiques commerciales trompeuses (art.
 * L121-1 du code de la consommation), et un prix barré jamais pratiqué est
 * sanctionnable même s'il « convertit ». On affiche des prix réels.
 */
export function Paywall({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const { answers, ready } = useStart();
  const [period, setPeriod] = useState<'mensuel' | 'annuel'>('mensuel');
  const [planId, setPlanId] = useState<Plan['id']>('createur');
  const [waived, setWaived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { track(EVENTS.paywallViewed, { plan: planId }); }, [planId]);

  // Un parcours incomplet ne doit pas aboutir ici : on renvoie à la question
  // qui manque plutôt que d'afficher un paywall sans contexte.
  useEffect(() => {
    if (ready && !startAnswersCompleteSchema.safeParse(answers).success) {
      router.replace('/start?etape=recap');
    }
  }, [ready, answers, router]);

  const paid = PLANS.filter((p) => p.monthly > 0);
  const plan = paid.find((p) => p.id === planId) ?? paid[1]!;

  const title = answers.tone && answers.durationS
    ? `Ton histoire ${TONE_LABELS[answers.tone].toLowerCase()} de ${answers.durationS} s est prête à être générée`
    : 'Ton histoire est prête à être générée';

  async function submit() {
    setError(null);
    if (!signedIn) {
      // On garde les réponses en session : après connexion, le parcours
      // reprend exactement ici.
      router.push('/connexion?next=/start/offre');
      return;
    }
    setBusy(true);
    track(EVENTS.planClicked, { plan: plan.id, period });
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'subscription', plan: plan.id, period }),
      });
      const data = await res.json().catch(() => ({}));
      // assign() plutôt qu'une affectation à location.href : Stripe renvoie
      // une URL externe, et la règle de lint interdit d'écrire dans location.
      if (res.ok && data.url) { window.location.assign(String(data.url)); return; }
      // Tant que Stripe n'est pas branché, la route renvoie 501 : on l'affiche
      // tel quel plutôt que de simuler un paiement.
      setError(data.message ?? 'Paiement bientôt disponible.');
    } catch {
      setError('Le paiement est momentanément indisponible. Réessaie dans un instant.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-8 pb-44 sm:px-6">
      <h1 className="text-[27px] leading-[1.12] font-bold tracking-tight text-balance sm:text-[32px]">{title}</h1>
      <p className="mt-2.5 text-[15px] text-muted">
        Choisis ton offre pour lancer la génération. Sans engagement, résiliable en deux clics.
      </p>

      {/* Bascule mensuel / annuel */}
      <div role="radiogroup" aria-label="Périodicité" className="mt-6 inline-flex rounded-full border border-line bg-surface p-1">
        {(['mensuel', 'annuel'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={period === p}
            onClick={() => setPeriod(p)}
            className={cn('rounded-full px-4 py-1.5 text-[13.5px] font-semibold transition-colors',
              period === p ? 'bg-accent text-on-accent' : 'text-muted hover:text-fg')}
          >
            {p === 'mensuel' ? 'Mensuel' : 'Annuel'}
            {p === 'annuel' && <span className="ml-1.5 text-[12px] opacity-80">2 mois offerts</span>}
          </button>
        ))}
      </div>

      <div role="radiogroup" aria-label="Offre" className="mt-5 grid gap-3">
        {paid.map((p) => {
          const selected = p.id === plan.id;
          const monthly = period === 'annuel' ? annualPerMonth(p) : p.monthly;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPlanId(p.id)}
              className={cn('relative rounded-xl border p-4 text-left transition-colors',
                selected ? 'border-accent bg-accent/10' : 'border-line bg-surface hover:border-line-strong')}
            >
              {p.recommended && (
                <span className="absolute -top-2.5 left-4 rounded-full bg-accent px-2.5 py-0.5 text-[10.5px] font-bold tracking-wider text-on-accent uppercase">
                  Recommandé
                </span>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-bold">{p.name}</span>
                <span className="text-right">
                  <span className="text-[22px] font-bold tracking-tight">{formatEuros(monthly)}</span>
                  <span className="text-[13px] text-muted"> /mois</span>
                </span>
              </div>
              <p className="mt-1 text-[13.5px] text-muted">
                {formatCredits(p.credits)} crédits par mois · environ {p.videos60} vidéos de 60 s
              </p>
              <p className="mt-0.5 text-[12px] text-subtle">
                soit {formatEuros(perDay(monthly))} par jour
                {period === 'annuel' && ` · ${formatEuros(annualPrice(p))} facturés une fois par an`}
              </p>
            </button>
          );
        })}
      </div>

      <section className="mt-7 rounded-xl border border-line bg-surface p-4">
        <h2 className="text-[14px] font-bold">Ce que tu débloques</h2>
        <ul className="mt-3 grid gap-2">
          {[
            'Ta vidéo générée, en 1080 × 1920 sans filigrane',
            'Les sous-titres .srt, la description et les hashtags',
            'Le storyboard modifiable avant le rendu',
            'Tes personnages réutilisables d’une vidéo à l’autre',
          ].map((f) => (
            <li key={f} className="flex items-start gap-2 text-[14px] text-muted">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-ink" strokeWidth={3} />
              {f}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 grid gap-2.5">
        {[
          ['Je peux arrêter quand ?', 'À tout moment, en deux clics depuis ton espace. L’abonnement court jusqu’à la fin du mois payé.'],
          ['Et si un rendu échoue ?', 'Les crédits te sont rendus automatiquement, sans rien demander.'],
        ].map(([q, a]) => (
          <div key={q} className="rounded-xl border border-line bg-surface p-3.5">
            <p className="text-[13.5px] font-semibold">{q}</p>
            <p className="mt-1 text-[13px] text-muted">{a}</p>
          </div>
        ))}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6">
        <div className="mx-auto max-w-xl">
          {/* Renonciation explicite : la génération démarre immédiatement, donc
              avant le délai de 14 jours. Sans cette case cochée, on ne peut pas
              exécuter le service tout de suite (contenu numérique, directive
              2011/83/UE transposée aux art. L221-18 et L221-28 du code de la
              consommation). Elle est obligatoire et jamais pré-cochée. */}
          <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-snug text-muted">
            <input
              type="checkbox"
              checked={waived}
              onChange={(e) => setWaived(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[rgb(var(--accent))]"
            />
            <span>
              Je veux l’accès immédiat et je renonce à mon droit de rétractation de 14 jours.
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-2.5 rounded-lg border border-warn/30 bg-warn-soft px-3 py-2 text-[13px] text-warn">
              {error}
            </p>
          )}

          <Button size="xl" className="mt-3 w-full" disabled={!waived || busy} onClick={submit}>
            {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
            {busy ? 'Un instant…' : signedIn ? 'Continuer' : 'Continuer'} {!busy && <ArrowIcon />}
          </Button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11.5px] text-subtle">
            <ShieldCheck aria-hidden className="size-3.5" /> Paiement par Stripe · résiliable en deux clics
          </p>
        </div>
      </div>
    </div>
  );
}
