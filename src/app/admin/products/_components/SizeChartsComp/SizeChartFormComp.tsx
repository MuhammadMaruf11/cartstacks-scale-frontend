"use client";

import SizeChartsForm from "./SizeChartsForm";
import FormError from "@/app/admin/_components/ui/FormError";
import FormAndTableLoader from "@/app/admin/_components/ui/GlobalLoader";
import { useSizeChartDetail } from "@/hooks/useSizeChart";

const SizeChartFormComp = ({ id }: { id?: string }) => {
  const {
    data: sizeChartData,
    isLoading,
    error,
  } = useSizeChartDetail(id as string, { enabled: !!id });

  if (isLoading) {
    return <FormAndTableLoader type="form" />;
  }

  if (error) {
    return <FormError />;
  }

  return <SizeChartsForm id={id} data={sizeChartData?.data?.data} />;
};

export default SizeChartFormComp;
