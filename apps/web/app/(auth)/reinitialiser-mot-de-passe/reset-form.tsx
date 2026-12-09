'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError, FieldHint, Input, Label } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { authMessage } from '@/lib/auth-errors';
import { newPasswordSchema } from '@/lib/forms';
import { fr } from '@/messages/fr';

export function ResetForm() {
  const a = fr.auth;
  const router = useRouter();
  const [vu, setVu] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState(false);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '' } });

  const envoyer = handleSubmit(async ({ password }) => {
    setErreur(null);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) {
      setErreur(authMessage(error));
      // Focus sur le champ fautif : l'erreur est annoncée ET atteignable.
      setFocus('password');
      return;
    }
    setFait(true);
    router.refresh();
    router.push('/app');
  });

  return (
    <form onSubmit={envoyer} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="password">{a.password}</Label>
        <div className="relative">
          <Input
            id="password"
            type={vu ? 'text' : 'password'}
            autoComplete="new-password"
            autoFocus
            className="pr-12"
            aria-invalid={errors.password || erreur ? true : undefined}
            aria-describedby={errors.password ? 'password-err' : 'password-hint'}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setVu((v) => !v)}
            aria-label={vu ? a.passwordHide : a.passwordShow}
            aria-pressed={vu}
            className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-xl text-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
          >
            {vu ? <EyeOff aria-hidden className="size-4.5" /> : <Eye aria-hidden className="size-4.5" />}
          </button>
        </div>
        {errors.password ? (
          <FieldError id="password-err">{errors.password.message}</FieldError>
        ) : (
          <FieldHint id="password-hint">{a.passwordRule}</FieldHint>
        )}
      </div>

      <div aria-live="polite" className="min-h-5 text-center">
        {erreur && <FieldError>{erreur}</FieldError>}
        {fait && <FieldHint className="text-gain">{a.resetDone}</FieldHint>}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting || fait}>
        {isSubmitting || fait ? a.resetSaving : a.resetSubmit}
      </Button>
    </form>
  );
}
