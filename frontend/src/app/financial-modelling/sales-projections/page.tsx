import ProjectionsView from "@/components/financial-modelling/ProjectionsView";

// ?item=... opens the page with that product or service chosen
type Props = { searchParams: Promise<{ item?: string }> };

export default async function SalesProjectionsPage({ searchParams }: Props) {
  const { item } = await searchParams;
  return <ProjectionsView startItemId={item} />;
}
