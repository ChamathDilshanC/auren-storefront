/**
 * @file checkout-fields.tsx
 * @description Form building blocks of the checkout: numbered sections, labelled text and
 * select fields with inline errors, and radio cards. Inputs use 16 px text on phones so iOS
 * does not zoom into them; errors are linked with `aria-describedby` and `aria-invalid`.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/** Props of {@link Section}. */
export interface SectionProps {
  id: string;
  step: number;
  title: string;
  /** Right-aligned extra in the heading row (a badge or action). */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * A numbered checkout step with a heading.
 * @param props - Anchor id, step number, title, optional aside and content.
 * @returns The section.
 */
export function Section({ id, step, title, aside, children }: SectionProps) {
  return (
    <section aria-labelledby={`${id}-title`} className="border-t border-line pt-7 pb-9 first:border-t-0 first:pt-0">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id={`${id}-title`} className="flex items-baseline gap-3 text-[17px] font-medium tracking-[-0.01em]">
          <span className="text-[12px] font-normal text-soft tabular-nums">{String(step).padStart(2, "0")}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const CONTROL =
  "h-11 w-full rounded-[2px] border bg-white px-3 text-[16px] text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#9a9a9a] focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-[14px]";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, optional, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[12.5px] font-medium">
        {label}
        {optional && <span className="font-normal text-soft"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[12px] text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12px] text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: ReactNode) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

/** Props of {@link TextField}. */
export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id"> {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  /** Content drawn inside the right edge of the input (for example a card brand). */
  trailing?: ReactNode;
}

/**
 * A labelled, controlled text input with an inline error or hint.
 * @param props - Field id, label, value, change handler, messages and native input attributes.
 * @returns The field.
 */
export function TextField({
  id,
  label,
  value,
  onValueChange,
  error,
  hint,
  optional,
  trailing,
  className,
  ...input
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional} className={className}>
      <div className="relative">
        <input
          {...input}
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(CONTROL, error ? "border-error" : "border-black/15 hover:border-black/30", trailing && "pr-20")}
        />
        {trailing && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">{trailing}</span>
        )}
      </div>
    </FieldShell>
  );
}

/** Props of {@link SelectField}. */
export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value" | "id"> {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  onValueChange: (value: string) => void;
  error?: string;
}

/**
 * A labelled native select (native for the best phone pickers and accessibility).
 * @param props - Field id, label, value, options and change handler.
 * @returns The field.
 */
export function SelectField({ id, label, value, options, onValueChange, error, className, ...select }: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} className={className}>
      <div className="relative">
        <select
          {...select}
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error)}
          className={cn(CONTROL, "appearance-none pr-9", error ? "border-error" : "border-black/15 hover:border-black/30")}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <Chevron className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
      </div>
    </FieldShell>
  );
}

/** Props of {@link ChoiceCard}. */
export interface ChoiceCardProps {
  name: string;
  value: string;
  checked: boolean;
  onSelect: (value: string) => void;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  /** Right-aligned detail such as a price. */
  aside?: ReactNode;
  /** Content revealed under the card while it is selected (for example card fields). */
  children?: ReactNode;
}

/**
 * A radio option drawn as a card. The native radio stays in the DOM (visually hidden) so
 * arrow keys, labels and screen readers work as for any radio group.
 * @param props - Radio name/value, checked state, handler and the card's content.
 * @returns The card.
 */
export function ChoiceCard({ name, value, checked, onSelect, title, description, icon, aside, children }: ChoiceCardProps) {
  return (
    // The focus ring sits on the whole card, and the label fills it, because grid rows stretch
    // a card with a short description to its neighbour's height.
    <div
      className={cn(
        "flex flex-col rounded-[3px] border bg-white transition-[border-color,box-shadow] duration-200 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink",
        checked ? "border-ink shadow-[inset_0_0_0_1px_var(--ink)]" : "border-black/15 hover:border-black/30",
      )}
    >
      <label className="flex flex-1 cursor-pointer items-start gap-3.5 p-4">
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          onChange={() => onSelect(value)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors",
            checked ? "border-ink" : "border-black/30",
          )}
        >
          <span className={cn("size-2 rounded-full bg-ink transition-transform duration-200", checked ? "scale-100" : "scale-0")} />
        </span>
        {icon && <span className="mt-px shrink-0 text-ink">{icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[14px] font-medium">{title}</span>
          {description && <span className="text-[12.5px] leading-[1.45] text-soft">{description}</span>}
        </span>
        {aside && <span className="shrink-0 text-[13px] tabular-nums">{aside}</span>}
      </label>
      {checked && children ? <div className="border-t border-line px-4 pt-4 pb-5">{children}</div> : null}
    </div>
  );
}

/**
 * Small downward chevron used by selects and disclosure buttons.
 * @param props - Optional class name.
 * @returns The icon.
 */
export function Chevron({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={cn("size-3", className)} fill="none">
      <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
