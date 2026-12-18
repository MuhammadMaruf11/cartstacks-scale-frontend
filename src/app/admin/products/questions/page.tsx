"use client";

import QuestionsManager from "@/components/admin/QuestionsManager";

// Customer questions about products and categories. Answer, approve, hide or delete them here;
// the product / category edit forms show the same list filtered to that one item.
// Viewing needs `questions.view`, changes need `questions.manage` (enforced by the API too).
export default function AdminQuestionsPage() {
  return (
    <div className="space-y-5">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Customer Questions</h1>
          <p className="admin-page-desc">
            Questions customers ask on product and category pages. A question becomes public once it has an answer
            and is approved.
          </p>
        </div>
      </div>
      <div className="admin-card">
        <QuestionsManager />
      </div>
    </div>
  );
}
