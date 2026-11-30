import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';

export const metadata: Metadata = { title: "Conditions générales d'utilisation" };

export default function Page() {
  return <LegalPage title={"Conditions générales d'utilisation"} sections={["Objet", "Accès au service", "Compte et âge minimum", "Contenus générés et propriété", "Contenus interdits et modération", "Responsabilité", "Résiliation", "Droit applicable"]} />;
}
