'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError, FieldHint, Input, Label } from '@/components/ui/input';
import { onboardingSchema, type OnboardingInput } from '@/lib/forms';
import { fr } from '@/messages/fr';
import { saveOnboarding, type OnboardingState } from './actions';

export function OnboardingForm({ next, defaultName }: { next: string; defaultName: string }) {
  const o = fr.onboarding;
  const [state, setState] = useState<OnboardingState>({ status: 'idle' });
  const [pending, start] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OnboardingInput>({ resolver: zodResolver(onboardingSchema), defaultValues: { displayName: defaultName, birthDate: '' } });

  if (state.status === 'under15') {
    return (
      <div role="alert" className="space-y-3">
        <h2 className="h3">{o.under15Title}</h2>
        <p className="text-sm text-muted">{o.under15Text}</p>
        <Button asChild variant="secondary" size="md" className="mt-2">
          <Link href="/">{o.under15Back}</Link>
        </Button>
      </div>
    );
  }

  const submit = handleSubmit((values) =>
    start(async () => {
      const res = await saveOnboarding(values, next);
      if (res) setState(res);
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="displayName">{o.name}</Label>
        <Input id="displayName" autoComplete="given-name" placeholder={o.namePlaceholder} aria-invalid={errors.displayName ? true : undefined} aria-describedby={errors.displayName ? 'name-err' : undefined} {...register('displayName')} />
        {errors.displayName && <FieldError id="name-err">{errors.displayName.message}</FieldError>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="birthDate">{o.birth}</Label>
        <Input id="birthDate" type="date" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} aria-invalid={errors.birthDate ? true : undefined} aria-describedby={errors.birthDate ? 'birth-err' : 'birth-hint'} {...register('birthDate')} />
        {errors.birthDate ? (
          <FieldError id="birth-err">{errors.birthDate.message}</FieldError>
        ) : (
          <FieldHint id="birth-hint" className="flex gap-1.5">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" /> {o.minorNote}
          </FieldHint>
        )}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? o.saving : o.submit}
      </Button>
      {state.status === 'error' && <FieldError>{state.message ?? o.error}</FieldError>}
    </form>
  );
}
