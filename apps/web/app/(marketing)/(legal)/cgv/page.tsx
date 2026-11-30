import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';

export const metadata: Metadata = { title: "Conditions générales de vente" };

export default function Page() {
  return <LegalPage title={"Conditions générales de vente"} sections={["Offres et prix", "Crédits et durée de validité", "Paiement", "Droit de rétractation", "Remboursement des crédits en cas d'échec", "Résiliation de l'abonnement", "TVA (art. 293 B du CGI, à valider)"]} />;
}
