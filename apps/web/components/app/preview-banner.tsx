import { Eye } from 'lucide-react';
import { fr } from '@/messages/fr';

export function PreviewBanner() {
  return (
    <p role="note" className="flex items-center justify-center gap-2 border-b border-teal/30 bg-teal-soft px-4 py-2 text-center text-[12.5px] font-medium text-teal">
      <Eye aria-hidden className="size-3.5 shrink-0" /> {fr.preview.banner}
    </p>
  );
}
