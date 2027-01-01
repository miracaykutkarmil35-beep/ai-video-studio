"use client";
import { useState } from "react";

/** Copies text to the clipboard and says so. */
export const CopyButton = ({
  text,
  label,
}: {
  text: string;
  label: string;
}) => {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("done");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState("idle"), 1800);
      }}
    >
      <span aria-live="polite">
        {state === "done"
          ? "Kopyalandı"
          : state === "failed"
            ? "Kopyalanamadı"
            : label}
      </span>
    </button>
  );
};
