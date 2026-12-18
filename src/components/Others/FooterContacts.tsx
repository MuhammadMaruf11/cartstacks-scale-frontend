interface ContactAddress {
  label?: string;
  address?: string;
  phone?: string | null;
  email?: string | null;
}

interface Props {
  // Real contact address record from Admin > Contact Address (or null if
  // none is configured yet) — this used to be a hardcoded fake company/
  // officer/email/phone block regardless of real settings.
  address?: ContactAddress | null;
}

const FooterContacts = ({ address }: Props) => {
  if (!address) return null;

  return (
    <div className="border-t pt-6 border-border-subtle">
      <h3 className="font-bold text-lg mb-2">📞 Contact Us</h3>
      {address.address && <p className="text-slate-700 mb-2">{address.address}</p>}
      {address.email && <p>Email: {address.email}</p>}
      {address.phone && <p>Phone: {address.phone}</p>}
    </div>
  );
};

export default FooterContacts;
