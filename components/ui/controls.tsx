"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "ghost" | "danger" | "outline";

const BUTTON_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-[#2f86e0] text-white hover:bg-[#2169b3] border-transparent",
  ghost: "bg-transparent text-slate-300 hover:bg-[#27313b] border-transparent",
  danger: "bg-[#7c2b2b] text-white hover:bg-[#993535] border-transparent",
  outline: "bg-[#1f262e] text-slate-200 hover:bg-[#27313b] border-[#33404c]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: ReactNode;
}

export function Button({ variant = "outline", icon, children, className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${BUTTON_CLASSES[variant]} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  accent?: boolean;
}

export function IconButton({ label, active = false, accent = false, className = "", children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "border-[#4fa3ff]/60 bg-[#2f86e0]/25 text-[#7cc0ff]"
          : accent
            ? "border-transparent text-[#e2b23c] hover:bg-[#27313b]"
            : "border-transparent text-slate-300 hover:bg-[#27313b]"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Divider() {
  return <div className="mx-1.5 h-6 w-px bg-[#2b3540]" />;
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      {children}
      {hint && <span className="text-[10px] text-slate-500">{hint}</span>}
    </label>
  );
}

const INPUT_CLASSES =
  "w-full rounded-lg border border-[#33404c] bg-[#181d24] px-2.5 py-1.5 text-sm text-slate-100 outline-none transition-colors focus:border-[#4fa3ff]/70 disabled:opacity-50";

export interface NumberFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  onChangeLive?: (value: number) => void;
  step?: number;
  suffix?: string;
}

export function NumberField({ label, value, onCommit, onChangeLive, step = 0.1, suffix, ...props }: NumberFieldProps) {
  return (
    <Field label={suffix ? `${label} (${suffix})` : label}>
      <input
        type="number"
        step={step}
        className={INPUT_CLASSES}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) {
            onChangeLive?.(next);
            onCommit(next);
          }
        }}
        {...props}
      />
    </Field>
  );
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  label?: string;
  value: string;
  onCommit: (value: string) => void;
}

export function TextField({ label, value, onCommit, className = "", ...props }: TextFieldProps) {
  const input = (
    <input
      type="text"
      className={`${INPUT_CLASSES} ${className}`}
      value={value}
      onChange={(event) => onCommit(event.target.value)}
      {...props}
    />
  );
  if (!label) return input;
  return <Field label={label}>{input}</Field>;
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> {
  label?: string;
  value: string;
  onCommit: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}

export function SelectField({ label, value, onCommit, options, className = "", ...props }: SelectFieldProps) {
  const select = (
    <select
      className={`${INPUT_CLASSES} ${className}`}
      value={value}
      onChange={(event) => onCommit(event.target.value)}
      {...props}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
  if (!label) return select;
  return <Field label={label}>{select}</Field>;
}

export function Toggle({
  label,
  checked,
  onCommit,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onCommit: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCommit(!checked)}
      className="flex items-center justify-between gap-3 rounded-lg px-1 py-1 text-sm text-slate-300 transition-colors hover:bg-[#27313b]/60 disabled:opacity-40"
    >
      <span>{label}</span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-[#2f86e0]" : "bg-[#33404c]"}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? "right-0.5" : "right-4.5"}`}
        />
      </span>
    </button>
  );
}

export function ColorField({ label, value, onCommit }: { label: string; value: string; onCommit: (value: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          className="h-8 w-12 cursor-pointer rounded-lg"
          value={value}
          onChange={(event) => onCommit(event.target.value)}
        />
        <input
          type="text"
          className={`${INPUT_CLASSES} text-left`}
          dir="ltr"
          value={value}
          onChange={(event) => onCommit(event.target.value)}
        />
      </div>
    </Field>
  );
}

export function SearchInput({
  value,
  onCommit,
  placeholder,
}: {
  value: string;
  onCommit: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input
        type="text"
        className={`${INPUT_CLASSES} pr-8`}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onCommit(event.target.value)}
      />
      {value && (
        <button
          type="button"
          className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          onClick={() => onCommit("")}
          aria-label="پاک کردن جستجو"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`animate-fade-in-up max-h-[85vh] w-full ${wide ? "max-w-3xl" : "max-w-lg"} overflow-y-auto rounded-2xl border border-[#2b3540] bg-[#181d24] shadow-2xl`}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
          >
            <div className="flex items-center justify-between border-b border-[#2b3540] px-5 py-3.5">
              <h3 className="text-base font-bold text-slate-100">{title}</h3>
              <IconButton label="بستن" onClick={onClose}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="px-5 py-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
