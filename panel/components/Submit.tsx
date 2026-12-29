"use client";
import { useFormStatus } from "react-dom";

/** Submit button that shows the action is running. */
export const Submit = ({
  children,
  className = "btn",
  disabled,
  busy = "Kaydediliyor…",
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  busy?: string;
  name?: string;
  value?: string;
}) => {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={disabled || pending}
      name={name}
      value={value}
    >
      {pending ? busy : children}
    </button>
  );
};
