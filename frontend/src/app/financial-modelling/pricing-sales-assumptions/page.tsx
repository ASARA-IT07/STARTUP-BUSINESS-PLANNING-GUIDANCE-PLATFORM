import PricingForm from "@/components/financial-modelling/PricingForm";

// ?item=... opens the page with that product or service chosen
type Props = { searchParams: Promise<{ item?: string }> };

export default async function PricingSalesAssumptionsPage({ searchParams }: Props) {
  const { item } = await searchParams;
  return <PricingForm startItemId={item} />;
}
