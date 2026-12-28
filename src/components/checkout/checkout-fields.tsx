/**
 * @file checkout-fields.tsx
 * @description Form building blocks of the checkout: numbered sections, labelled text and
 * select fields with inline errors, and radio cards. Roomy by default; `compact:` tightens them
 * on short desktop screens so the checkout fits without scrolling. Inputs use 16 px text on phones so iOS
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
    <section aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col gap-4 compact:gap-3">
      <div className="flex min-h-6 items-center justify-between gap-4">
        <h2
          id={`${id}-title`}
          className="flex items-baseline gap-2.5 text-[17px] font-medium tracking-[-0.01em] compact:text-[15px]"
        >
          <span className="text-[12px] font-normal text-soft tabular-nums compact:text-[11.5px]">{String(step).padStart(2, "0")}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const CONTROL =
  "h-12 w-full rounded-[2px] border bg-white px-3.5 text-[16px] text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#9a9a9a] focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-[14px] compact:h-10 compact:px-3";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  /** A small action at the right of the label row (outside the label). */
  labelAside?: ReactNode;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, optional, labelAside, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 compact:gap-1", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[12.5px] font-medium compact:text-[12px]">
          {label}
          {optional && <span className="font-normal text-soft"> (optional)</span>}
        </label>
        {labelAside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[11.5px] text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[11.5px] text-soft">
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
  /** A small action at the right of the label row, such as "Use test card". */
  labelAside?: ReactNode;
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
  labelAside,
  trailing,
  className,
  ...input
}: TextFieldProps) {
  return (
    <FieldShell
      id={id}
      label={label}
      error={error}
      hint={hint}
      optional={optional}
      labelAside={labelAside}
      className={className}
    >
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
  /** A second line under the title (text or logos); long text is clamped to two lines. */
  description?: ReactNode;
  /** A small icon before the title. */
  icon?: ReactNode;
  /** Right-aligned detail in the title row, such as a price or badge. */
  aside?: ReactNode;
}

/**
 * A radio option drawn as a card: radio, icon, title and aside on one row, the
 * description under it. The native radio stays in the DOM (visually hidden) so arrow keys,
 * labels and screen readers work as for any radio group.
 * @param props - Radio name/value, checked state, handler and the card's content.
 * @returns The card.
 */
export function ChoiceCard({ name, value, checked, onSelect, title, description, icon, aside }: ChoiceCardProps) {
  return (
    // The focus ring sits on the whole card, and the label fills it, because grid rows stretch
    // a card with a short description to its neighbour's height.
    <div
      className={cn(
        "@container flex flex-col rounded-[3px] border bg-white transition-[border-color,box-shadow] duration-200 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink",
        checked ? "border-ink shadow-[inset_0_0_0_1px_var(--ink)]" : "border-black/15 hover:border-black/30",
      )}
    >
      <label className="flex flex-1 cursor-pointer flex-col gap-1 px-4 py-3.5 compact:px-3 compact:py-2.5">
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          onChange={() => onSelect(value)}
          className="peer sr-only"
        />
        <span className="flex min-h-6 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors",
              checked ? "border-ink" : "border-black/30",
            )}
          >
            <span className={cn("size-2 rounded-full bg-ink transition-transform duration-200", checked ? "scale-100" : "scale-0")} />
          </span>
          {/* A paired card narrower than 190 px drops its icon so the title stays on one line. */}
          {icon && <span className="hidden shrink-0 text-ink @min-[190px]:inline-flex">{icon}</span>}
          <span className="min-w-0 flex-1 text-[14px] font-medium compact:text-[13.5px]">{title}</span>
          {aside && <span className="shrink-0 text-[13px] tabular-nums compact:text-[12.5px]">{aside}</span>}
        </span>
        {description && (
          <span className="line-clamp-2 pl-7 text-[12.5px] leading-[1.45] text-soft compact:text-[12px]">
            {description}
          </span>
        )}
      </label>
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
