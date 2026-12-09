import { fr } from '@/messages/fr';

/** Uniquement des chiffres vrais d'après le cahier des charges et le moteur actuel. */
export function Stats() {
  return (
    <section aria-label="Chiffres clés" className="border-y border-fg/6 bg-fg/[0.01] px-4 sm:px-6">
      <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 py-10 lg:grid-cols-4">
        {fr.stats.map((s) => (
          // dt avant dd dans le DOM (ordre sémantique), chiffre au-dessus à l'écran.
          <div key={s.label} className="flex flex-col-reverse px-2 text-center">
            <dt className="mt-1 text-[13px] text-muted">{s.label}</dt>
            <dd className="text-2xl font-bold tracking-tight sm:text-3xl">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
