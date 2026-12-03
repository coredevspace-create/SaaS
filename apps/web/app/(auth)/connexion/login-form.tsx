'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError, FieldHint, Input, Label } from '@/components/ui/input';
import { OtpInput } from '@/components/ui/otp-input';
import { Pills } from '@/components/ui/pills';
import { createClient } from '@/lib/supabase/client';
import { authMessage } from '@/lib/auth-errors';
import { loginSchema, passwordLoginSchema, signupSchema } from '@/lib/forms';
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

/** Champ mot de passe avec bouton afficher/masquer. */
function PasswordField({
  id,
  label,
  autoComplete,
  hint,
  error,
  field,
}: {
  id: string;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  hint?: string;
  error?: string;
  /* L'objet rendu par register(), pas la fonction : chaque formulaire a son
     propre type de champs, et une fonction partagée les rendrait tous
     incompatibles entre eux. */
  field: UseFormRegisterReturn;
}) {
  const a = fr.auth;
  const [vu, setVu] = useState(false);
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={vu ? 'text' : 'password'}
          autoComplete={autoComplete}
          className="pr-12"
          aria-invalid={error ? true : undefined}
          aria-describedby={[error && errId, hint && hintId].filter(Boolean).join(' ') || undefined}
          {...field}
        />
        <button
          type="button"
          onClick={() => setVu((v) => !v)}
          // Le libellé dit l'ACTION à venir ; `aria-pressed` dit l'état, pour
          // que le lecteur d'écran n'ait pas à deviner lequel des deux il lit.
          aria-label={vu ? a.passwordHide : a.passwordShow}
          aria-pressed={vu}
          className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-xl text-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
        >
          {vu ? <EyeOff aria-hidden className="size-4.5" /> : <Eye aria-hidden className="size-4.5" />}
        </button>
      </div>
      {hint && !error && <FieldHint id={hintId}>{hint}</FieldHint>}
      {error && <FieldError id={errId}>{error}</FieldError>}
    </div>
  );
}

function EmailField({
  error,
  field,
  autoFocus,
}: {
  error?: string;
  field: UseFormRegisterReturn;
  autoFocus?: boolean;
}) {
  const a = fr.auth;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="email">{a.email}</Label>
      <Input
        id="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoFocus={autoFocus}
        placeholder={a.emailPlaceholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'email-err' : undefined}
        {...field}
      />
      {error && <FieldError id="email-err">{error}</FieldError>}
    </div>
  );
}

/** Écran de confirmation : une icône, un titre, un texte, une porte de sortie. */
function Confirmation({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <div role="status" className="text-center">
      <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-gain-soft text-gain">
        <MailCheck aria-hidden className="size-6" />
      </span>
      <h2 className="h3 mt-4">{title}</h2>
      <p className="mt-2 text-sm text-muted">{text}</p>
      <div className="mt-5">{action}</div>
    </div>
  );
}

const DELAI_RENVOI = 60;

type Vue = 'connexion' | 'inscription' | 'oubli' | 'oubliEnvoye' | 'inscriptionEnvoyee' | 'code';

export function LoginForm({ next, googleEnabled }: { next: string; googleEnabled: boolean }) {
  const a = fr.auth;
  const router = useRouter();
  const [vue, setVue] = useState<Vue>('connexion');
  const [erreur, setErreur] = useState<string | null>(null);
  const [google, setGoogle] = useState(false);
  const [email, setEmail] = useState('');

  const redirectTo = (vers = next) =>
    // Origine prise sur la requête en cours, jamais en dur : les déploiements
    // d'aperçu de Vercel ont un domaine différent à chaque commit.
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(vers)}`;

  const reussite = useCallback(() => {
    // `refresh()` avant `push()` : les Server Components doivent relire la
    // session, sinon /app se rend encore avec « pas d'utilisateur ».
    router.refresh();
    router.push(next);
  }, [router, next]);

  const withGoogle = async () => {
    setErreur(null);
    setGoogle(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectTo() },
    });
    // signInWithOAuth redirige le navigateur : on n'arrive ici qu'en cas
    // d'échec avant la redirection.
    if (error) {
      setGoogle(false);
      setErreur(authMessage(error));
    }
  };

  return (
    <div className="space-y-5">
      {vue !== 'oubliEnvoye' && vue !== 'inscriptionEnvoyee' && vue !== 'code' && (
        <>
          <div className="space-y-2">
            <Button variant="secondary" className="w-full" onClick={withGoogle} disabled={google || !googleEnabled}>
              <GoogleIcon /> {a.google}
            </Button>
            {!googleEnabled && (
              <p className="text-center text-[13px] text-muted">{a.errGoogleSoon}</p>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-subtle" aria-hidden>
            <span className="h-px flex-1 bg-line" /> {a.or} <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      {vue === 'connexion' && (
        <ConnexionPar
          next={next}
          email={email}
          setEmail={setEmail}
          erreur={erreur}
          setErreur={setErreur}
          setVue={setVue}
          reussite={reussite}
          redirectTo={redirectTo}
        />
      )}

      {vue === 'inscription' && (
        <Inscription
          setEmail={setEmail}
          erreur={erreur}
          setErreur={setErreur}
          setVue={setVue}
          reussite={reussite}
          redirectTo={redirectTo}
        />
      )}

      {vue === 'oubli' && <Oubli setEmail={setEmail} erreur={erreur} setErreur={setErreur} setVue={setVue} />}

      {vue === 'oubliEnvoye' && (
        <Confirmation
          title={a.forgotSentTitle}
          text={t(a.forgotSentText, { email })}
          action={
            <Button variant="link" className="text-sm" onClick={() => setVue('connexion')}>
              {a.back}
            </Button>
          }
        />
      )}

      {vue === 'inscriptionEnvoyee' && (
        <Confirmation
          title={a.signUpCheckEmail}
          text={t(a.signUpCheckText, { email })}
          action={
            <Button variant="link" className="text-sm" onClick={() => setVue('connexion')}>
              {a.back}
            </Button>
          }
        />
      )}

      {vue === 'code' && (
        <SaisieCode
          email={email}
          erreur={erreur}
          setErreur={setErreur}
          setVue={setVue}
          reussite={reussite}
          redirectTo={redirectTo}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Connexion : bascule mot de passe / code                             */
/* ------------------------------------------------------------------ */

function ConnexionPar({
  next,
  email,
  setEmail,
  erreur,
  setErreur,
  setVue,
  reussite,
  redirectTo,
}: {
  next: string;
  email: string;
  setEmail: (v: string) => void;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
  reussite: () => void;
  redirectTo: (vers?: string) => string;
}) {
  const a = fr.auth;
  const [mode, setMode] = useState<'password' | 'code'>('password');

  return (
    <div className="space-y-5">
      <Pills
        label={a.modeLabel}
        value={mode}
        onChange={(v) => {
          setErreur(null);
          setMode(v);
        }}
        size="sm"
        className="w-full"
        options={[
          { value: 'password', label: a.modePassword },
          { value: 'code', label: a.modeCode },
        ]}
      />

      {mode === 'password' ? (
        <ParMotDePasse
          email={email}
          setEmail={setEmail}
          erreur={erreur}
          setErreur={setErreur}
          setVue={setVue}
          reussite={reussite}
        />
      ) : (
        <DemandeCode email={email} setEmail={setEmail} erreur={erreur} setErreur={setErreur} setVue={setVue} redirectTo={redirectTo} />
      )}

      {mode === 'password' && (
        <p className="text-center text-sm text-muted">
          {a.noAccount}{' '}
          <Button
            variant="link"
            className="text-sm font-semibold"
            onClick={() => {
              setErreur(null);
              setVue('inscription');
            }}
          >
            {a.noAccountLink}
          </Button>
        </p>
      )}
      <input type="hidden" value={next} readOnly aria-hidden tabIndex={-1} className="hidden" />
    </div>
  );
}

function ParMotDePasse({
  email,
  setEmail,
  erreur,
  setErreur,
  setVue,
  reussite,
}: {
  email: string;
  setEmail: (v: string) => void;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
  reussite: () => void;
}) {
  const a = fr.auth;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(passwordLoginSchema), defaultValues: { email, password: '' } });

  const envoyer = handleSubmit(async ({ email: adresse, password }) => {
    setErreur(null);
    setEmail(adresse);
    const { error } = await createClient().auth.signInWithPassword({ email: adresse, password });
    if (error) setErreur(authMessage(error));
    else reussite();
  });

  return (
    <form onSubmit={envoyer} noValidate className="space-y-3">
      <EmailField error={errors.email?.message} field={register('email')} />
      <PasswordField
        id="password"
        label={a.password}
        autoComplete="current-password"
        error={errors.password?.message}
        field={register('password')}
      />

      <div className="flex justify-end">
        <Button
          variant="link"
          className="text-[13px]"
          type="button"
          onClick={() => {
            setErreur(null);
            setVue('oubli');
          }}
        >
          {a.forgot}
        </Button>
      </div>

      {erreur && <FieldError className="text-center">{erreur}</FieldError>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? a.signingIn : a.signIn}
      </Button>
    </form>
  );
}

function Inscription({
  setEmail,
  erreur,
  setErreur,
  setVue,
  reussite,
  redirectTo,
}: {
  setEmail: (v: string) => void;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
  reussite: () => void;
  redirectTo: (vers?: string) => string;
}) {
  const a = fr.auth;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { email: '', password: '' } });

  const envoyer = handleSubmit(async ({ email: adresse, password }) => {
    setErreur(null);
    setEmail(adresse);
    const { data, error } = await createClient().auth.signUp({
      email: adresse,
      password,
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) return setErreur(authMessage(error));
    // Confirmation d'email activée dans Supabase : pas de session, il faut
    // ouvrir le lien reçu. Désactivée : la session est là, on entre.
    if (data.session) reussite();
    else setVue('inscriptionEnvoyee');
  });

  return (
    <form onSubmit={envoyer} noValidate className="space-y-3">
      <h2 className="h3">{a.signUpHeading}</h2>
      <EmailField error={errors.email?.message} field={register('email')} autoFocus />
      <PasswordField
        id="password"
        label={a.passwordNew}
        autoComplete="new-password"
        hint={a.passwordRule}
        error={errors.password?.message}
        field={register('password')}
      />

      {erreur && <FieldError className="text-center">{erreur}</FieldError>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? a.signingUp : a.signUp}
      </Button>

      <p className="text-center text-sm text-muted">
        {a.hasAccount}{' '}
        <Button
          variant="link"
          className="text-sm font-semibold"
          type="button"
          onClick={() => {
            setErreur(null);
            setVue('connexion');
          }}
        >
          {a.hasAccountLink}
        </Button>
      </p>
    </form>
  );
}

function Oubli({
  setEmail,
  erreur,
  setErreur,
  setVue,
}: {
  setEmail: (v: string) => void;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
}) {
  const a = fr.auth;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '' } });

  const envoyer = handleSubmit(async ({ email: adresse }) => {
    setErreur(null);
    setEmail(adresse);
    const { error } = await createClient().auth.resetPasswordForEmail(adresse, {
      // Le lien passe par la route de callback, qui échange le code contre
      // une session AVANT d'arriver sur la page de choix du mot de passe.
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/reinitialiser-mot-de-passe')}`,
    });
    // On confirme même en cas d'échec « utilisateur inconnu » : répondre
    // différemment dirait au visiteur quelles adresses ont un compte.
    if (error && error.status === 429) setErreur(authMessage(error));
    else setVue('oubliEnvoye');
  });

  return (
    <form onSubmit={envoyer} noValidate className="space-y-3">
      <h2 className="h3">{a.forgotHeading}</h2>
      <p className="text-sm text-muted">{a.forgotLead}</p>
      <EmailField error={errors.email?.message} field={register('email')} autoFocus />

      {erreur && <FieldError className="text-center">{erreur}</FieldError>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? a.sending : a.forgotSend}
      </Button>
      <div className="text-center">
        <Button variant="link" className="text-sm" type="button" onClick={() => setVue('connexion')}>
          <ArrowLeft aria-hidden className="size-4" /> {a.back}
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Code à 6 chiffres                                                   */
/* ------------------------------------------------------------------ */

function DemandeCode({
  email,
  setEmail,
  erreur,
  setErreur,
  setVue,
  redirectTo,
}: {
  email: string;
  setEmail: (v: string) => void;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
  redirectTo: (vers?: string) => string;
}) {
  const a = fr.auth;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email } });

  const envoyer = handleSubmit(async ({ email: adresse }) => {
    setErreur(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: adresse,
      // Le modèle d'email peut ne pas encore afficher {{ .Token }} : tant que
      // c'est le cas, l'email ne contient qu'un lien, qui doit continuer à
      // marcher. D'où emailRedirectTo, conservé.
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) return setErreur(authMessage(error));
    setEmail(adresse);
    setVue('code');
  });

  return (
    <form onSubmit={envoyer} noValidate className="space-y-3">
      <EmailField error={errors.email?.message} field={register('email')} />
      {erreur && <FieldError className="text-center">{erreur}</FieldError>}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? a.codeSending : a.codeSend}
      </Button>
    </form>
  );
}

function SaisieCode({
  email,
  erreur,
  setErreur,
  setVue,
  reussite,
  redirectTo,
}: {
  email: string;
  erreur: string | null;
  setErreur: (v: string | null) => void;
  setVue: (v: Vue) => void;
  reussite: () => void;
  redirectTo: (vers?: string) => string;
}) {
  const a = fr.auth;
  const [code, setCode] = useState('');
  const [verif, setVerif] = useState(false);
  const [attente, setAttente] = useState(DELAI_RENVOI);
  const [renvoye, setRenvoye] = useState(false);
  const enCours = useRef(false);

  // Décompte du bouton « Renvoyer le code ».
  useEffect(() => {
    if (attente <= 0) return;
    const id = setTimeout(() => setAttente((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [attente]);

  const verifier = useCallback(
    async (token: string) => {
      // Garde-fou : la saisie automatique peut déclencher onComplete deux fois.
      if (enCours.current) return;
      enCours.current = true;
      setVerif(true);
      setErreur(null);
      const { error } = await createClient().auth.verifyOtp({ email, token, type: 'email' });
      enCours.current = false;
      if (error) {
        setVerif(false);
        setCode('');
        setErreur(authMessage(error));
      } else reussite();
    },
    [email, reussite, setErreur],
  );

  const renvoyer = async () => {
    setErreur(null);
    setRenvoye(false);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    if (error) return setErreur(authMessage(error));
    setAttente(DELAI_RENVOI);
    setRenvoye(true);
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h2 className="h3">{a.codeHeading}</h2>
        <p className="mt-2 text-sm text-muted">{t(a.codeLead, { email })}</p>
      </div>

      <OtpInput
        value={code}
        onChange={(v) => {
          setErreur(null);
          setCode(v);
        }}
        onComplete={verifier}
        label={a.codeLabel}
        digitLabel={(n) => t(a.codeDigit, { n })}
        describedBy={erreur ? 'code-err' : undefined}
        invalid={Boolean(erreur)}
        disabled={verif}
        autoFocus
      />

      {/* aria-live : l'erreur et la confirmation de renvoi sont annoncées sans
          déplacer le focus, qui doit rester dans les cases. */}
      <div aria-live="polite" className="min-h-5 text-center">
        {erreur && <FieldError id="code-err">{erreur}</FieldError>}
        {!erreur && renvoye && <FieldHint className="text-gain">{a.codeResent}</FieldHint>}
      </div>

      <Button className="w-full" onClick={() => verifier(code)} disabled={verif || code.length < 6}>
        {verif ? a.codeVerifying : a.codeVerify}
      </Button>

      <div className="flex items-center justify-between gap-3">
        <Button variant="link" className="text-[13px]" onClick={renvoyer} disabled={attente > 0 || verif}>
          {attente > 0 ? t(a.codeResendIn, { n: attente }) : a.codeResend}
        </Button>
        <Button
          variant="link"
          className="text-[13px]"
          onClick={() => {
            setErreur(null);
            setVue('connexion');
          }}
        >
          {a.codeChangeEmail}
        </Button>
      </div>

      <p className="text-center text-xs text-subtle">{a.codeAlsoLink}</p>
    </div>
  );
}
