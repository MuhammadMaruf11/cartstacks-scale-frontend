import ContactLeft from "./ContactLeft";
import ContactRight from "./ContactRight";

export default function ContactComp() {
  return (
    <div className=" p-6 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <ContactLeft />
        <ContactRight />
      </div>
    </div>
  );
}
