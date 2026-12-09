import { CircleCheck, CircleDashed, Clock3, Loader, PencilLine, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { STATUS_INFO, type DisplayStatus } from '@/lib/status';

const ICONS: Record<DisplayStatus, React.ComponentType<{ 'aria-hidden'?: boolean; className?: string }>> = {
  draft: PencilLine,
  scripting: Loader,
  queued: Clock3,
  voice: Loader,
  shots: Loader,
  render: Loader,
  ready: CircleCheck,
  failed: TriangleAlert,
};

export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const info = STATUS_INFO[status];
  const Icon = ICONS[status] ?? CircleDashed;
  return (
    <Badge tone={info.tone} className={className}>
      <Icon aria-hidden /> {info.label}
    </Badge>
  );
}
