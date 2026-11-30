import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';

export const metadata: Metadata = { title: "Mentions légales" };

export default function Page() {
  return <LegalPage title={"Mentions légales"} sections={["Éditeur du site", "Directeur de la publication", "Hébergement", "Contact"]} />;
}
