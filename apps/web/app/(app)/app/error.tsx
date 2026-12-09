'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
        <TriangleAlert aria-hidden className="size-7" />
      </span>
      <h1 className="h3 mt-5">{fr.app.errorTitle}</h1>
      <p className="mt-2 text-sm text-muted">{fr.app.errorText}</p>
      <Button onClick={reset} variant="secondary" size="md" className="mt-6">
        <RotateCcw aria-hidden /> {fr.app.retry}
      </Button>
    </div>
  );
}
