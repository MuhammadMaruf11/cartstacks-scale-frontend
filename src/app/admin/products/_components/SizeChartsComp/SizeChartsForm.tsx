/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Button, Form, Input, Switch } from "antd";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { SizeChart } from "./sizeChart";
import { useCreateSizeChart, useUpdateSizeChart } from "@/hooks/useSizeChart";
import ImageFileField from "@/components/ui/image-uploader/ImageFileField";

interface SizeChartsFormProps {
  id?: string;
  data?: SizeChart;
}

const SizeChartsForm = ({ id, data }: SizeChartsFormProps) => {
  const router = useRouter();
  const { mutate: createSizeChart, isPending: isCreating } =
    useCreateSizeChart();
  const { mutate: updateSizeChart, isPending: isUpdating } =
    useUpdateSizeChart();

  const onFinish = async (values: any) => {
    const formData = new FormData();

    formData.append("title", values.title);
    formData.append("isActive", values.isActive.toString());

    if (values.image && values.image.length > 0) {
      const file = values.image[0].originFileObj;
      if (file) {
        formData.append("image", file);
      }
    }

    try {
      if (id) {
        await updateSizeChart(
          { id, formData },
          {
            onSuccess: () => {
              router.push("/admin/products/size-charts");
            },
          },
        );
      } else {
        await createSizeChart(formData, {
          onSuccess: () => {
            router.push("/admin/products/size-charts");
          },
        });
      }
    } catch (error: any) {
      toast.error(
        error?.message || error?.error?.message || "Something went wrong",
      );
      console.error("Submission failed:", error);
    }
  };


  return (
    <div className="admin-card">

      <Form
        layout="vertical"
        onFinish={onFinish}
        initialValues={{
          title: data?.title ?? "",
          isActive: data?.isActive ?? true,
          image: data?.image
            ? [
                {
                  uid: "-1",
                  name: "image.png",
                  status: "done",
                  url: data.image,
                },
              ]
            : [],
        }}
      >
        <div className="grid grid-cols-1 gap-6">
          <Form.Item
            name="title"
            label="Size Chart Title"
            rules={[
              { required: true, message: "Please enter size chart title" },
            ]}
          >
            <Input
              placeholder="e.g. Men's Shoes Size Chart"
              className="px-4 py-2 border border-border-subtle rounded-lg"
            />
          </Form.Item>

          <Form.Item
            name="image"
            label="Size Chart Image"
          >
            <ImageFileField emit="array" allowRemove={false} spec="sizeChart" label="Size chart image" />
          </Form.Item>

          <Form.Item name="isActive" label="Status" valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90 px-6 py-2 rounded-lg transition-colors duration-200"
          >
            {id ? "Update Size Chart" : "Create Size Chart"}
          </Button>
          <Button
            onClick={() => router.back()}
            className="border border-border-subtle text-text-secondary px-6 py-2 rounded-lg"
          >
            Cancel
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default SizeChartsForm;
