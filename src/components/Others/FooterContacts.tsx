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
    <div className="border-t border-border-subtle pt-6 text-text-secondary">
      <h3 className="font-bold text-lg mb-2">📞 Contact Us</h3>
      {address.address && <p className="mb-2">{address.address}</p>}
      {address.email && <p>Email: <a href={`mailto:${address.email}`} className="rounded-sm underline-offset-2 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{address.email}</a></p>}
      {address.phone && <p>Phone: <a href={`tel:${address.phone}`} className="rounded-sm underline-offset-2 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{address.phone}</a></p>}
    </div>
  );
};

export default FooterContacts;
