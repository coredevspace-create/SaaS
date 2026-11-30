import { GradientText } from '@/components/ui/gradient-text';
import { cn } from '@/lib/utils';

/** En-tête de section : eyebrow teal, H2 avec fin en dégradé, chapeau centré. */
export function SectionHeading({
  eyebrow,
  titleStart,
  titleEnd,
  lead,
  id,
  className,
}: {
  eyebrow?: string;
  titleStart: string;
  titleEnd?: string;
  lead?: string;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto max-w-3xl text-center', className)}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 id={id} className="h2 text-balance">
        {titleStart} {titleEnd && <GradientText>{titleEnd}</GradientText>}
      </h2>
      {lead && <p className="lead mx-auto mt-4 max-w-xl text-pretty">{lead}</p>}
    </div>
  );
}

export function Section({ className, ...props }: React.ComponentProps<'section'>) {
  return <section className={cn('scroll-mt-16 px-4 py-20 sm:px-6 sm:py-28', className)} {...props} />;
}
