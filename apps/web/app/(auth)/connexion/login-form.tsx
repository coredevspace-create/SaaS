'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { createClient } from '@/lib/supabase/client';
import { loginSchema } from '@/lib/forms';
import { fr, t } from '@/messages/fr';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

export function LoginForm({ next }: { next: string }) {
  const a = fr.auth;
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [google, setGoogle] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const withGoogle = async () => {
    setError(null);
    setGoogle(true);
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) {
      setGoogle(false);
      setError(a.error);
    }
  };

  const withEmail = handleSubmit(async ({ email }) => {
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    if (error) setError(a.error);
    else setSentTo(email);
  });

  if (sentTo) {
    return (
      <div role="status" className="text-center">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-gain-soft text-gain">
          <MailCheck aria-hidden className="size-6" />
        </span>
        <h2 className="h3 mt-4">{a.sentTitle}</h2>
        <p className="mt-2 text-sm text-muted">{t(a.sentText, { email: sentTo })}</p>
        <Button variant="link" className="mt-5 text-sm" onClick={() => setSentTo(null)}>
          {a.sentAgain}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Button variant="secondary" className="w-full" onClick={withGoogle} disabled={google}>
        <GoogleIcon /> {a.google}
      </Button>

      <div className="flex items-center gap-3 text-xs text-subtle" aria-hidden>
        <span className="h-px flex-1 bg-line" /> {a.or} <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={withEmail} noValidate className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="email">{a.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={a.emailPlaceholder}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? 'email-err' : undefined}
            {...register('email')}
          />
          {errors.email && <FieldError id="email-err">{errors.email.message}</FieldError>}
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? a.sending : a.magic}
        </Button>
      </form>

      {error && <FieldError className="text-center">{error}</FieldError>}
    </div>
  );
}
