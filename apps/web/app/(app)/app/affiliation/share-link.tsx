'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { fr, t } from '@/messages/fr';

const A = fr.affiliate;

/** Le lien à partager, en gros, avec un bouton « copier » qui dit ce qu'il a fait. */
export function ShareLink({ link, code }: { link: string; code: string }) {
  const [fait, setFait] = useState(false);
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold">{A.link}</h2>
      {/* Une seule ligne, coupée à droite : à 390 px, une URL repliée sur
          trois lignes en gras occupe l'écran pour rien — elle se copie au
          bouton, elle ne se recopie pas à la main. */}
      <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
        <code
          title={link}
          className="min-w-0 flex-1 truncate rounded-xl border border-line bg-fg/5 px-3.5 py-2.5 text-[14px] font-semibold text-fg"
        >
          {link}
        </code>
        <Button
          className="w-full sm:w-auto"
          size="md"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setFait(true);
              setTimeout(() => setFait(false), 2000);
            } catch {
              /* presse-papiers refusé : le lien reste sélectionnable à la main */
            }
          }}
        >
          {fait ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{fait ? A.copied : A.copy}</span>
        </Button>
      </div>
      <p className="mt-2 text-[12.5px] text-subtle">
        {A.linkHint} · {t(A.code, { code })}
      </p>
    </Card>
  );
}
