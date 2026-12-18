import BrandManager from "../../_components/BrandComp/BrandManager";

const BrandDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const id = (await params).id;
  return <BrandManager id={id} />;
};

export default BrandDetailPage;
