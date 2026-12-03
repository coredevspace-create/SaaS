import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { ProjectGrid } from '@/components/app/project-grid';
import { Button } from '@/components/ui/button';
import { listProjects } from '@/lib/data/projects';
import { firstName, getViewer } from '@/lib/data/viewer';
import { fr, t } from '@/messages/fr';

export const metadata: Metadata = { title: fr.dashboard.title };

export default async function Dashboard() {
  const [viewer, projects] = await Promise.all([getViewer(), listProjects()]);
  const d = fr.dashboard;
  // Pas de nom choisi : on salue sans pseudo plutôt qu'avec la partie locale
  // de l'adresse email (voir realName() dans lib/data/viewer.ts).
  const prenom = viewer ? firstName(viewer) : null;
  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {prenom ? t(d.hello, { name: prenom }) : d.helloNoName}
          </h1>
          <p className="mt-1 text-sm text-muted">{d.lead}</p>
        </div>
        <Button asChild size="md" className="hidden sm:inline-flex">
          <Link href="/app/nouvelle">
            <Plus aria-hidden /> {d.create}
          </Link>
        </Button>
      </div>
      <ProjectGrid projects={projects} />
    </div>
  );
}
