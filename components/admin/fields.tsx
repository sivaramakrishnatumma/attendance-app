"use client";

import { useState, type ComponentProps } from "react";
import { generateTemporaryPassword } from "@/lib/validation";

const inputClass = (error?: string | null) =>
  `h-11 w-full rounded-lg border bg-white px-3 text-[15px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 ${error ? "border-danger" : "border-field"}`;

export function AdminField({
  label,
  id,
  error,
  hint,
  ...input
}: { label: string; id: string; error?: string | null; hint?: string } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#344054]">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputClass(error)}
        {...input}
      />
      {error ? (
        <span id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="text-[13px] text-muted">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function TemporaryPasswordField({
  value,
  onChange,
  error,
  label = "Temporary password",
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const smallButton =
    "h-11 flex-none rounded-lg border border-field bg-white px-3.5 text-sm font-medium text-[#344054] hover:bg-page";

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="temporaryPassword" className="text-sm font-medium text-[#344054]">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id="temporaryPassword"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          className={`${inputClass(error)} flex-1 font-mono`}
        />
        <button type="button" onClick={() => onChange(generateTemporaryPassword())} className={smallButton}>
          Generate
        </button>
        <button type="button" onClick={copy} className={smallButton}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {error ? (
        <span className="text-[13px] text-danger">{error}</span>
      ) : (
        <span className="text-[13px] leading-[19px] text-muted">
          Give this to the employee yourself. They must change it the first time they sign in.
        </span>
      )}
    </div>
  );
}
