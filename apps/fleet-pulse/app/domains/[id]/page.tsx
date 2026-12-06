import { DomainDetail } from "@/components/DomainDetail";

type PageProps = { params: Promise<{ id: string }> };

export default async function DomainPage({ params }: PageProps) {
  const { id } = await params;
  return <DomainDetail id={id} />;
}