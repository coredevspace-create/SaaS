import Link from 'next/link';
import { fr } from '@/messages/fr';

/** Squelette de page légale : titres et TODO visibles, aucun texte juridique inventé. */
export function LegalPage({ title, sections }: { title: string; sections: string[] }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-32 pb-24 sm:px-6">
      <h1 className="h2">{title}</h1>
      <p role="note" className="mt-6 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
        {fr.legal.todo}
      </p>
      {sections.map((s) => (
        <section key={s} className="mt-10">
          <h2 className="h3">{s}</h2>
          <p className="mt-2 text-sm text-muted">TODO</p>
        </section>
      ))}
      <Link href="/" className="mt-14 inline-block text-sm font-semibold hover:underline">
        ← {fr.legal.back}
      </Link>
    </article>
  );
}
