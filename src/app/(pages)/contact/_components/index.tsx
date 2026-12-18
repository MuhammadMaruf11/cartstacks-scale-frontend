import ContactLeft from "./ContactLeft";
import ContactRight from "./ContactRight";

export default function ContactComp() {
  return (
    <div className=" p-6 max-w-7xl mx-auto">
      <div className="grid md:grid-cols-12 gap-3">
        <ContactLeft />
        <ContactRight />
      </div>
    </div>
  );
}
