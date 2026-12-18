/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Radio } from "antd";
import { Controller, Control, FieldError } from "react-hook-form";

interface Option {
  label: React.ReactNode;
  value: string;
}

interface Props {
  name: string;
  control: Control<any>;
  label: string;
  options: Option[];
  error?: FieldError;
  className?: string;
  onChange?: (value: any) => void; 
}

const FormRadioGroupInput: React.FC<Props> = ({
  name,
  control,
  label,
  options,
  className,
  error,
  onChange,
}) => (
  <Form.Item
    label={label}
    className={`${className} mb-3`}
    help={error?.message}
    validateStatus={error ? "error" : ""}
    labelCol={{ span: 24 }}
  >
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Radio.Group 
          {...field} 
          className="flex gap-3 w-full"
          onChange={(e) => {
            field.onChange(e.target.value); 
            if (onChange) onChange(e.target.value); 
          }}
        >
          {options.map((option) => (
            <Radio.Button
              key={option.value}
              value={option.value}
              className="flex-1 text-center"
            >
              {option.label}
            </Radio.Button>
          ))}
        </Radio.Group>
      )}
    />
  </Form.Item>
);

export default FormRadioGroupInput;