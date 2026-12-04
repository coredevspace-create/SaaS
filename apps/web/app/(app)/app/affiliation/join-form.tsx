'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldError, FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { affiliateSchema, type AffiliateInput } from '@/lib/forms';
import { fr, t } from '@/messages/fr';
import { candidater } from './actions';

const A = fr.affiliate.join;

/**
 * Candidature. Les conditions sont dépliables sur place : personne ne coche
 * « j'accepte » un texte qu'il faudrait aller chercher ailleurs.
 */
export function JoinForm({
  defaultEmail,
  rules,
  rate,
  months,
}: {
  defaultEmail: string | null;
  rules: string[];
  rate: string;
  months: number;
}) {
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<AffiliateInput>({ resolver: zodResolver(affiliateSchema), defaultValues: { email: defaultEmail ?? '' } });

  if (envoye) {
    return (
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-bold tracking-tight">{A.sentTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{A.sentLead}</p>
      </Card>
    );
  }

  const soumettre = handleSubmit((valeurs) =>
    demarrer(async () => {
      setErreur(null);
      const r = await candidater(valeurs);
      if (r.ok) setEnvoye(true);
      else {
        setErreur(r.message);
        setFocus('displayName');
      }
    }),
  );

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{A.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t(A.lead, { rate, months })}</p>

      <form onSubmit={soumettre} noValidate className="mt-6 space-y-4">
        <div>
          <Label htmlFor="af-nom">{A.nameLabel}</Label>
          <Input id="af-nom" autoComplete="nickname" aria-invalid={!!errors.displayName} className="mt-1.5" {...register('displayName')} />
          {errors.displayName && <FieldError className="mt-1.5">{errors.displayName.message}</FieldError>}
        </div>

        <div>
          <Label htmlFor="af-tt">{A.pseudoLabel}</Label>
          <Input
            id="af-tt"
            placeholder={A.pseudoPlaceholder}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!errors.tiktok}
            className="mt-1.5"
            {...register('tiktok')}
          />
          {errors.tiktok && <FieldError className="mt-1.5">{errors.tiktok.message}</FieldError>}
        </div>

        <div>
          <Label htmlFor="af-soc">{A.socialsLabel}</Label>
          <Textarea id="af-soc" rows={3} className="mt-1.5 min-h-0" placeholder={'https://instagram.com/...\nhttps://youtube.com/@...'} {...register('socials')} />
          <FieldHint className="mt-1.5">{A.socialsHint}</FieldHint>
        </div>

        <div>
          <Label htmlFor="af-mail">{A.emailLabel}</Label>
          <Input id="af-mail" type="email" autoComplete="email" aria-invalid={!!errors.email} className="mt-1.5" {...register('email')} />
          <FieldHint className="mt-1.5">{A.emailHint}</FieldHint>
          {errors.email && <FieldError className="mt-1.5">{errors.email.message}</FieldError>}
        </div>

        <div>
          <Label htmlFor="af-pay">{A.payoutLabel}</Label>
          <Input id="af-pay" autoComplete="off" className="mt-1.5" placeholder="PayPal — moi@exemple.fr" {...register('payout')} />
          <FieldHint className="mt-1.5">{A.payoutHint}</FieldHint>
        </div>

        <details className="rounded-xl border border-line bg-fg/4 px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
            {A.terms}
            <ChevronDown aria-hidden className="size-4 text-muted" />
          </summary>
          <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed text-muted">
            {rules.map((r) => (
              <li key={r} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </ul>
        </details>

        <label htmlFor="af-ok" className="flex cursor-pointer items-start gap-3 text-[14px] leading-snug">
          <input
            id="af-ok"
            type="checkbox"
            aria-invalid={!!errors.accept}
            className="mt-0.5 size-4.5 shrink-0 accent-[rgb(var(--accent))]"
            {...register('accept')}
          />
          <span>{A.accept}</span>
        </label>
        {errors.accept && <FieldError>{A.acceptRequired}</FieldError>}

        <div aria-live="polite">{erreur && <FieldError>{erreur}</FieldError>}</div>

        <Button type="submit" size="lg" className="w-full" disabled={enCours}>
          {enCours ? A.submitting : A.submit}
        </Button>
      </form>
    </Card>
  );
}
