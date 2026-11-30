import type { Metadata } from 'next';
import { LegalPage } from '../legal-page';

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function Page() {
  return <LegalPage title={"Politique de confidentialité"} sections={["Responsable du traitement", "Données collectées", "Finalités et bases légales", "Sous-traitants (Anthropic, ElevenLabs, Stripe, Supabase, Vercel, AWS, Resend)", "Durées de conservation", "Mineurs", "Cookies et mesure d'audience", "Tes droits"]} />;
}
