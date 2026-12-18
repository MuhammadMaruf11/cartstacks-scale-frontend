export function Select({ value, onChange, options, className, ...rest }) {
  return (
    <select value={value} className={className} onChange={(e) => onChange(typeof options[0].value === "number" ? Number(e.target.value) : e.target.value)} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
export default function ProductCard({ product }) {
  return <article data-testid="product-card" data-id={product.id}>{product.name}</article>;
}
