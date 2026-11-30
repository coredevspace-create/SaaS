import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';

/** Projet inexistant OU appartenant à quelqu'un d'autre : la RLS rend les deux cas indiscernables, et c'est voulu. */
export default function AppNotFound() {
  return (
    <div className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-fg/6 text-muted">
        <SearchX aria-hidden className="size-7" />
      </span>
      <h1 className="h3 mt-5">{fr.app.notFound}</h1>
      <Button asChild variant="secondary" size="md" className="mt-6">
        <Link href="/app">{fr.app.back}</Link>
      </Button>
    </div>
  );
}
