import StudyClient from "@/components/StudyClient";

export const dynamic = "force-dynamic";

export default async function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudyClient deck={id} />;
}
