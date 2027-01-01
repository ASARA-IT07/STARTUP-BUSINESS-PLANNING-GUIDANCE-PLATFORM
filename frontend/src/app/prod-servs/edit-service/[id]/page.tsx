import ItemForm from "@/components/prod-servs/ItemForm";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItemForm type="SERVICE" itemId={id} />;
}
