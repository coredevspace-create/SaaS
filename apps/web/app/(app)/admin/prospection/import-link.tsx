import Link from 'next/link';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fr } from '@/messages/fr';

/**
 * Entrée vers l'import d'abonnements. Un lien plutôt qu'une fenêtre : la page
 * d'import est aussi la cible du bouton de navigateur, elle doit donc être
 * une vraie page, ouvrable et rechargeable.
 */
export function ImportLink() {
  return (
    <Button asChild variant="secondary" size="md">
      <Link href="/admin/prospection/importer">
        <Download aria-hidden /> {fr.crm.import.cta}
      </Link>
    </Button>
  );
}
