import ProductFormComp from "../_components/ProductsComp/ProductFormComp";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <div className="">
      <ProductFormComp slug={slug} />
    </div>
  );
}
