import ItemForm from "@/components/prod-servs/ItemForm";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItemForm type="PRODUCT" itemId={id} />;
}
