import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/app/page-header';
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
    <>
      <PageHeader
        title={prenom ? t(d.hello, { name: prenom }) : d.helloNoName}
        lead={d.lead}
        hideActionOnMobile
        action={
          // Liste vide : le seul bouton orange est celui de l'état vide.
          projects.length > 0 ? (
            <Button asChild size="md">
              <Link href="/app/nouvelle">
                <Plus aria-hidden /> {d.create}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <ProjectGrid projects={projects} />
    </>
  );
}
