"use client";

import FormError from "@/app/admin/_components/ui/FormError";
import FormAndTableLoader from "@/app/admin/_components/ui/GlobalLoader";
import CategoryForm from "./CategoryForm";
import { useCategoryDetail } from "@/hooks/useCategories";
import CategoryEcosystemPanel from "../ShopComp/CategoryEcosystemPanel";
import QuestionsManager from "@/components/admin/QuestionsManager";

const CategoryFormComp = ({ id }: { id?: string }) => {
  const {
    data: categoryData,
    isLoading,
    error,
  } = useCategoryDetail(id as string, { enabled: !!id });

  if (isLoading) {
    return <FormAndTableLoader type="form" />;
  }

  if (error) {
    return <FormError />;
  }

  return (
    <>
      <CategoryForm id={id} data={categoryData?.data} />
      {/* SHOP ECOSYSTEM: shops carrying this category + its products */}
      {id && <CategoryEcosystemPanel id={id} />}
      {/* FAQ / customer questions about this category (saved independently of the form above) */}
      {id ? (
        <div className="admin-card mt-6 space-y-2">
          <h2 className="admin-section-title">FAQ &amp; Customer Questions</h2>
          <p className="text-sm text-text-secondary">
            Questions customers ask about this category, plus FAQs you add yourself. Only approved,
            answered questions show on the category page.
          </p>
          <QuestionsManager target={{ categoryId: id }} />
        </div>
      ) : null}
    </>
  );
};

export default CategoryFormComp;
