import Link from 'next/link';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main id="contenu" className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo gradientId="sb-g-404" />
      <p className="eyebrow mt-10">Erreur 404</p>
      <h1 className="h2 mt-2">Cette page n’existe pas.</h1>
      <p className="lead mt-3 max-w-md">Le lien est peut-être ancien, ou la page a été déplacée.</p>
      <Button asChild size="md" className="mt-8">
        <Link href="/">Retour à l'accueil</Link>
      </Button>
    </main>
  );
}
