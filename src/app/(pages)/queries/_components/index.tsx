import QueriesAccordion from "./QueriesAccordion";
import { getActiveFaqs } from "@/services/queriesPublicService";
import QuestionsSection from "@/components/common/QuestionsSection";

const QueriesComp = async () => {
  const faqs = await getActiveFaqs();


  return (
    <div className="container mx-auto max-w-3xl px-4 pb-12 pt-4">
      <h1 className="text-2xl font-bold mb-6 text-secondary">Frequently Asked Questions</h1>
      <QueriesAccordion data={faqs} />
      {/* customers can ask a general question; only approved, answered ones appear here */}
      <div className="-mx-4 mt-8">
        <QuestionsSection target={{}} heading="Ask us a question" />
      </div>
    </div>
  );
};

export default QueriesComp;
