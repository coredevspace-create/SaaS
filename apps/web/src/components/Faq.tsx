'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { estimateRender } from '@/lib/estimate';

const QA = [
  ['Faut-il savoir animer en 3D ?', "Non. Tu écris une idée en une à trois phrases, Storybloc écrit le script, découpe les plans, pose la voix et assemble la vidéo. Tu ne touches jamais à de la 3D."],
  ['Combien de temps pour une vidéo ?', `Le storyboard arrive en 20 à 40 secondes. Pour le rendu d'une vidéo de 60 secondes, compte ${estimateRender(60).label}. Tu reçois un email quand c'est prêt, tu n'as pas à attendre devant l'écran.`],
  ['Comment marchent les crédits ?', "Un crédit vaut 30 secondes de vidéo rendue. Une vidéo de 60 secondes coûte donc 2 crédits. Régénérer le script ou une scène est gratuit, dans la limite de 5 fois par projet : seul le rendu final consomme des crédits."],
  ['Et si le rendu échoue ?', "Les crédits te sont rendus automatiquement. Tu n'as rien à demander."],
  ['Je suis propriétaire des vidéos ?', "Oui. Les vidéos que tu génères t'appartiennent et tu es libre de les publier où tu veux. Tu restes responsable de ce que tu publies."],
  ['Les personnages sont-ils réutilisables ?', "Oui. Tu crées des personnages nommés avec leur peau, leurs cheveux et leurs vêtements, et tu les retrouves d'une vidéo à l'autre."],
  ['En quelles langues ?', "Français au lancement. L'anglais et l'espagnol suivent : la voix et l'écriture les gèrent déjà, c'est l'interface qui reste à traduire."],
  ['Je peux arrêter quand je veux ?', "Oui, l'abonnement se résilie en un clic depuis ton espace. Les crédits déjà achetés restent utilisables."],
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-[760px] divide-y divide-[var(--line)] overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--surface)]">
      {QA.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <div key={i}>
            <button
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
            >
              <span className="text-[15px] font-semibold text-[var(--fg)]">{q}</span>
              <Plus
                size={18}
                className={`shrink-0 text-[var(--color-accent)] transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`}
              />
            </button>
            {isOpen && (
              <p className="px-5 pb-5 text-[15px] leading-relaxed text-[var(--fg-soft)]">{a}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
