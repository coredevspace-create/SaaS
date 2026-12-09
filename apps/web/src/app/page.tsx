import { Check, Sparkles, Mic, Clapperboard, Download, ArrowRight } from 'lucide-react';
import { Nav } from '@/components/Nav';
import { Phone } from '@/components/Phone';
import { Faq } from '@/components/Faq';
import { Button, Card, Pill, IconTile, Section, Eyebrow } from '@/components/ui';
import { Logo } from '@/components/Logo';

const PROMESSES = [
  'Script, voix et sous-titres écrits pour toi',
  'Mêmes personnages d’une vidéo à l’autre',
  'MP4 vertical prêt à poster, sans filigrane',
];

const ETAPES = [
  { icon: Sparkles, tile: 'bg-[#ffe4ea]', t: 'Tu écris ton idée', d: "Une à trois phrases suffisent. Tu choisis la durée, le ton et la voix." },
  { icon: Clapperboard, tile: 'bg-[#e3fbfa]', t: 'Le storyboard arrive', d: "Le script est découpé en plans, avec un aperçu de chacun. Tu corriges ce que tu veux." },
  { icon: Download, tile: 'bg-[#e7f3ee]', t: 'Tu télécharges', d: "MP4 vertical, sous-titres, description et hashtags. Prêt à publier." },
];

const OFFRES = [
  { nom: 'Starter', prix: '19', credits: 20, videos: 10, pop: false,
    inclus: ['1080p sans filigrane', '3 personnages récurrents', 'Toutes les voix'] },
  { nom: 'Créateur', prix: '39', credits: 60, videos: 30, pop: true,
    inclus: ['Personnages illimités', 'File prioritaire', 'Tous les décors'] },
  { nom: 'Pro', prix: '79', credits: 160, videos: 80, pop: false,
    inclus: ['Mode qualité maximale', 'Génération par lot', 'Support prioritaire'] },
];

export default function Home() {
  return (
    <>
      <Nav />

      {/* ---------- HÉROS ---------- */}
      <Section className="relative isolate overflow-hidden pb-16 pt-12 sm:pt-16">
        <div className="aurora absolute inset-0 -z-10" />
        <div className="text-center">
          <Pill tone="accent" className="mb-6">
            <Sparkles size={13} /> Nouvelle vidéo en moins de 10 minutes
          </Pill>

          {/* La partie italique occupe sa propre ligne : sinon « une » reste
              orphelin en fin de ligne et le geste se perd. */}
          <h1 className="display text-[var(--fg)]">
            <span className="block">Ton idée d’histoire devient</span>
            <span className="ital-grad block">une vidéo animée.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-[54ch] text-pretty text-[17px] leading-relaxed text-[var(--fg-soft)]">
            Storybloc écrit le script, pose la voix, anime les personnages en 3D et
            cale les sous-titres au mot près. Tu récupères un MP4 vertical prêt à
            poster sur TikTok, Reels et Shorts.
          </p>

          {/* Rangée de trois cartes blanches à coche — le motif de la référence */}
          <ul className="mx-auto mt-8 grid max-w-[920px] gap-3 sm:grid-cols-3">
            {PROMESSES.map((p) => (
              <li key={p}>
                <Card className="flex h-full items-start gap-2.5 px-4 py-3.5 text-left">
                  <Check size={16} className="mt-0.5 shrink-0 text-[var(--color-accent)]" strokeWidth={3} />
                  <span className="text-[13.5px] font-medium leading-snug text-[var(--fg)]">{p}</span>
                </Card>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button href="/login" size="lg">Créer ma première vidéo <ArrowRight size={17} /></Button>
            <Button href="#exemples" variant="outline" size="lg">Voir des exemples</Button>
          </div>
          <p className="mt-3.5 text-[13px] text-[var(--fg-soft)]">
            1 vidéo d’essai gratuite · Dès 19 €/mois · Sans engagement
          </p>

          <div className="mt-14">
            <Phone src="/exemples/demo.mp4" poster="/exemples/demo-poster.jpg" />
          </div>
        </div>
      </Section>

      {/* ---------- COMMENT ---------- */}
      <Section id="comment" className="scroll-mt-20 py-20">
        <div className="text-center">
          <Eyebrow>Comment ça marche</Eyebrow>
          <h2 className="mx-auto max-w-[18ch] text-balance text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.06] tracking-[-0.02em]">
            Trois étapes, et c’est en ligne.
          </h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {ETAPES.map((e, i) => (
            <Card key={e.t} className="p-6">
              <div className="flex items-center justify-between">
                <IconTile className={e.tile}><e.icon size={19} /></IconTile>
                <span className="text-[13px] font-bold text-[var(--fg-soft)]">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-[17px] font-bold tracking-[-0.01em]">{e.t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--fg-soft)]">{e.d}</p>
            </Card>
          ))}
        </div>
      </Section>

      {/* ---------- EXEMPLES ---------- */}
      <Section id="exemples" className="scroll-mt-20 py-20">
        <div className="text-center">
          <Eyebrow>Exemples</Eyebrow>
          <h2 className="mx-auto max-w-[20ch] text-balance text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.06] tracking-[-0.02em]">
            Des vidéos faites avec Storybloc.
          </h2>
          <p className="mx-auto mt-4 max-w-[48ch] text-[15.5px] text-[var(--fg-soft)]">
            Même direction artistique, mêmes personnages, même typographie de
            sous-titres — d’une vidéo à l’autre.
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { t: 'Le mensonge de Mathis', p: '/exemples/poster-1.jpg', d: '60 s' },
            { t: 'La chaise qui grince',  p: '/exemples/poster-2.jpg', d: '30 s' },
            { t: 'Personne ne m’a cru',   p: '/exemples/poster-3.jpg', d: '90 s' },
          ].map((v) => (
            <figure key={v.t} className="group">
              <div className="overflow-hidden rounded-[14px] border border-[var(--line)] bg-black">
                <video
                  className="block aspect-[9/16] w-full object-cover"
                  src="/exemples/demo.mp4"
                  poster={v.p}
                  muted loop playsInline autoPlay preload="metadata"
                />
              </div>
              <figcaption className="mt-3 flex items-center justify-between">
                <span className="text-[14.5px] font-semibold">{v.t}</span>
                <Pill tone="neutral">{v.d}</Pill>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      {/* ---------- TARIFS ---------- */}
      <Section id="tarifs" className="scroll-mt-20 py-20">
        <div className="text-center">
          <Eyebrow>Tarifs</Eyebrow>
          <h2 className="mx-auto max-w-[16ch] text-balance text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.06] tracking-[-0.02em]">
            Un crédit vaut 30 secondes.
          </h2>
          <p className="mx-auto mt-4 max-w-[46ch] text-[15.5px] text-[var(--fg-soft)]">
            Une vidéo de 60 secondes coûte 2 crédits. Si un rendu échoue, les
            crédits te sont rendus automatiquement.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {OFFRES.map((o) => (
            <Card key={o.nom} className={o.pop ? 'relative p-6 ring-2 ring-[var(--color-accent)]' : 'p-6'}>
              {o.pop && (
                <span className="absolute -top-3 left-6 rounded-full bg-[var(--color-accent)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  Le plus choisi
                </span>
              )}
              <h3 className="text-[15px] font-bold">{o.nom}</h3>
              <p className="mt-3 flex items-baseline gap-1">
                <span className="text-[40px] font-extrabold tracking-[-0.03em]">{o.prix}</span>
                <span className="text-[15px] font-semibold text-[var(--fg-soft)]">€/mois</span>
              </p>
              <p className="mt-1 text-[14px] text-[var(--fg-soft)]">
                {o.credits} crédits · environ {o.videos} vidéos de 60 s
              </p>
              <ul className="mt-5 space-y-2.5">
                {o.inclus.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[14px]">
                    <Check size={15} className="mt-0.5 shrink-0 text-[var(--color-accent)]" strokeWidth={3} />
                    <span className="text-[var(--fg-soft)]">{f}</span>
                  </li>
                ))}
              </ul>
              <Button href="/login" size="lg" variant={o.pop ? 'primary' : 'outline'} className="mt-6 w-full">
                Choisir {o.nom}
              </Button>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-center text-[13px] text-[var(--fg-soft)]">
          Abonnement annuel : 2 mois offerts. TVA non applicable, art. 293 B du CGI.
        </p>
      </Section>

      {/* ---------- FAQ ---------- */}
      <Section id="faq" className="scroll-mt-20 py-20">
        <div className="text-center">
          <Eyebrow>Questions fréquentes</Eyebrow>
          <h2 className="mx-auto max-w-[16ch] text-balance text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.06] tracking-[-0.02em]">
            Ce qu’on nous demande le plus.
          </h2>
        </div>
        <div className="mt-10"><Faq /></div>
      </Section>

      {/* ---------- APPEL FINAL ---------- */}
      <Section className="pb-24">
        <div className="relative isolate overflow-hidden rounded-[22px] bg-[#161823] px-6 py-16 text-center">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 opacity-[0.22]"
            style={{ background: 'radial-gradient(44% 60% at 20% 20%, #e0144a 0%, transparent 70%), radial-gradient(46% 60% at 82% 70%, #bff3f1 0%, transparent 72%)' }}
          />
          <h2 className="mx-auto max-w-[17ch] text-balance text-[clamp(1.8rem,4.2vw,2.8rem)] font-bold leading-[1.08] tracking-[-0.02em] text-white">
            Ta première vidéo est gratuite.
          </h2>
          <p className="mx-auto mt-4 max-w-[44ch] text-[15.5px] text-white/70">
            Écris une idée, regarde-la devenir une vidéo. Sans carte bancaire.
          </p>
          <Button href="/login" size="lg" className="mt-8">
            Commencer maintenant <ArrowRight size={17} />
          </Button>
        </div>
      </Section>

      <footer className="border-t border-[var(--line)] px-4 py-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col items-center justify-between gap-5 sm:flex-row">
          <Logo />
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13.5px] text-[var(--fg-soft)]">
            <a href="/legal/cgu" className="hover:text-[var(--fg)]">CGU</a>
            <a href="/legal/cgv" className="hover:text-[var(--fg)]">CGV</a>
            <a href="/legal/confidentialite" className="hover:text-[var(--fg)]">Confidentialité</a>
            <a href="/legal/mentions" className="hover:text-[var(--fg)]">Mentions légales</a>
            <a href="mailto:contact@storybloc.fr" className="hover:text-[var(--fg)]">Contact</a>
          </nav>
          <p className="text-[13px] text-[var(--fg-soft)]">© 2026 Storybloc</p>
        </div>
      </footer>
    </>
  );
}
