import ShopManager from "../../_components/ShopComp/ShopManager";

const ShopDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const id = (await params).id;
  return <ShopManager id={id} />;
};

export default ShopDetailPage;
