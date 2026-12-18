import { Form } from "antd";

export const ScriptEditorField = ({
  name,
  label,
  description,
}: {
  name: string;
  label: string;
  description: string;
}) => (
  <div className="space-y-2">
    <div>
      <label className="block font-semibold text-text-secondary text-sm">
        {label}
      </label>
      <p className="text-text-muted text-xs">{description}</p>
    </div>

    {/* কোড এডিটর স্টাইল বক্স যেখানে ট্যাগগুলো ফিক্সড থাকবে */}
    <div className="border border-border-subtle rounded-lg overflow-hidden bg-secondary shadow-inner">
      {/* Fixed Opening Tag */}
      <div className="bg-secondary/90 px-4 py-2 text-xs font-mono text-primary border-b border-slate-700 select-none">
        &lt;script&gt;
      </div>

      {/* Textarea for inner script code */}
      <Form.Item name={name} noStyle>
        <textarea
          rows={5}
          className="w-full bg-secondary text-tertiary font-mono text-xs p-4 focus:outline-none resize-y placeholder:text-text-secondary/80"
          placeholder="// Write your script logic here (without script tags)..."
        />
      </Form.Item>

      {/* Fixed Closing Tag */}
      <div className="bg-secondary/90 px-4 py-2 text-xs font-mono text-primary border-t border-slate-700 select-none">
        &lt;/script&gt;
      </div>
    </div>
  </div>
);
