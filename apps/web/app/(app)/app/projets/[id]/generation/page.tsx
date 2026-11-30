import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProject } from '@/lib/data/projects';
import { fr } from '@/messages/fr';
import { GenerationScreen } from './generation-screen';

export const metadata: Metadata = { title: fr.generation.title };

export default async function GenerationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getProject(id);
  if (!detail) notFound();
  return <GenerationScreen projectId={id} />;
}
