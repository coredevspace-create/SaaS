import Link from 'next/link';
import { fr } from '@/messages/fr';

/**
 * Squelette de page légale : titres et TODO visibles, aucun texte juridique
 * inventé.
 *
 * `contenus` permet de remplir POUR DE BON certaines sections tout en
 * laissant les autres marquées à rédiger — c'est le cas de la liste des
 * sous-traitants dans la politique de confidentialité, qui, elle, est une
 * donnée vérifiable et pas une rédaction juridique. Une section sans entrée
 * dans `contenus` affiche « TODO », et le bandeau du haut reste tant qu'il
 * en reste une.
 */
export function LegalPage({
  title,
  sections,
  contenus = {},
}: {
  title: string;
  sections: string[];
  contenus?: Record<string, React.ReactNode>;
}) {
  const reste = sections.some((s) => !contenus[s]);
  return (
    <article className="mx-auto max-w-3xl px-4 pt-32 pb-24 sm:px-6">
      <h1 className="h2">{title}</h1>
      {reste && (
        <p role="note" className="mt-6 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
          {fr.legal.todo}
        </p>
      )}
      {sections.map((s) => (
        <section key={s} className="mt-10">
          <h2 className="h3">{s}</h2>
          {contenus[s] ?? <p className="mt-2 text-sm text-muted">TODO</p>}
        </section>
      ))}
      <Link href="/" className="mt-14 inline-block text-sm font-semibold hover:underline">
        ← {fr.legal.back}
      </Link>
    </article>
  );
}
