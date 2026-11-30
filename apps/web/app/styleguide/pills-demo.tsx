'use client';

import { useState } from 'react';
import { Pills } from '@/components/ui/pills';

export function PillsDemo() {
  const [period, setPeriod] = useState<'mensuel' | 'annuel'>('mensuel');
  const [duration, setDuration] = useState<'30' | '60' | '90' | '120'>('60');
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Pills
        label="Période de facturation"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'mensuel', label: 'Mensuel' },
          { value: 'annuel', label: 'Annuel', hint: '2 mois offerts' },
        ]}
      />
      <Pills
        label="Durée"
        size="sm"
        value={duration}
        onChange={setDuration}
        options={(['30', '60', '90', '120'] as const).map((d) => ({ value: d, label: `${d} s` }))}
      />
    </div>
  );
}
