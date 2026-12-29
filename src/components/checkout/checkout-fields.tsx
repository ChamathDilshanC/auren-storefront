/**
 * @file checkout-fields.tsx
 * @description Form building blocks of the checkout: numbered sections, labelled text and
 * select fields with inline errors, and radio options in one ruled group whose chosen row can
 * open to show its details. Every size comes from the `--co-*` tokens in globals.css, which grow
 * with the screen. Inputs use 16 px text on phones so iOS does not zoom into them; errors are
 * linked with `aria-describedby` and `aria-invalid`.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module storefront/components/checkout
 */

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/** Props of {@link Section}. */
export interface SectionProps {
  id: string;
  step: number;
  title: string;
  children: ReactNode;
}

/**
 * A numbered checkout step with a heading.
 * @param props - Anchor id, step number, title and content.
 * @returns The section.
 */
export function Section({ id, step, title, children }: SectionProps) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col gap-(--co-gap-field)">
      <h2
        id={`${id}-title`}
        className="flex items-baseline gap-3 text-(length:--co-title) leading-[1.35] font-medium tracking-[-0.015em]"
      >
        <span className="text-(length:--co-small) font-normal tracking-normal text-soft tabular-nums">
          {String(step).padStart(2, "0")}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const CONTROL =
  "h-(--co-control) w-full rounded-[3px] border bg-white px-(--co-option-x) text-[16px] text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#9a9a9a] focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-(length:--co-text)";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, optional, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-(--co-gap-label)", className)}>
      <label htmlFor={id} className="self-start text-(length:--co-small) leading-[1.4] font-medium">
        {label}
        {optional && <span className="font-normal text-soft"> (optional)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-(length:--co-small) leading-[1.4] text-error">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, error?: string) => (error ? `${id}-error` : undefined);

/** Props of {@link TextField}. */
export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id"> {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
  optional?: boolean;
  /** Content drawn inside the right edge of the input (for example a card brand). */
  trailing?: ReactNode;
}

/**
 * A labelled, controlled text input with an inline error.
 * @param props - Field id, label, value, change handler, error and native input attributes.
 * @returns The field.
 */
export function TextField({
  id,
  label,
  value,
  onValueChange,
  error,
  optional,
  trailing,
  className,
  ...input
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} optional={optional} className={className}>
      <div className="relative">
        <input
          {...input}
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error)}
          className={cn(CONTROL, error ? "border-error" : "border-black/15 hover:border-black/30", trailing && "pr-20")}
        />
        {trailing && (
          <span className="pointer-events-none absolute inset-y-0 right-(--co-option-x) flex items-center">{trailing}</span>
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
          className={cn(CONTROL, "appearance-none pr-10", error ? "border-error" : "border-black/15 hover:border-black/30")}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <Chevron className="pointer-events-none absolute top-1/2 right-(--co-option-x) -translate-y-1/2" />
      </div>
    </FieldShell>
  );
}

/** Props of {@link OptionGroup}. */
export interface OptionGroupProps {
  /** What the options choose, for screen readers. */
  legend: string;
  /** Extra grid classes, for example columns on short screens. */
  className?: string;
  /** {@link OptionRow} items. */
  children: ReactNode;
}

/**
 * One ruled box of radio options. The hairlines are the group's own background showing through
 * 1 px gaps, so they are right whether the options sit in rows or side by side.
 * @param props - Legend, grid classes and options.
 * @returns The group.
 */
export function OptionGroup({ legend, className, children }: OptionGroupProps) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className={cn("grid gap-px overflow-hidden rounded-[4px] border border-black/15 bg-black/15 bg-clip-padding", className)}>
        {children}
      </div>
    </fieldset>
  );
}

/** Props of {@link OptionRow}. */
export interface OptionRowProps {
  name: string;
  value: string;
  checked: boolean;
  onSelect: (value: string) => void;
  title: string;
  /** A second line under the title; long text is clamped to two lines. */
  description?: ReactNode;
  /** A small icon before the title. */
  icon?: ReactNode;
  /** Right-aligned detail in the title row, such as a price or logos. */
  aside?: ReactNode;
  /** What choosing this option asks for or explains; shown inside the row while it is chosen. */
  children?: ReactNode;
}

/**
 * A radio option of an {@link OptionGroup}. The native radio stays in the DOM (visually hidden)
 * so arrow keys, labels and screen readers work as for any radio group. The chosen row is tinted
 * and its radio filled.
 * @param props - Radio name/value, checked state, handler and the row's content.
 * @returns The row.
 */
export function OptionRow({ name, value, checked, onSelect, title, description, icon, aside, children }: OptionRowProps) {
  return (
    <div className={cn("@container flex flex-col transition-colors duration-200", checked ? "bg-paper" : "bg-white")}>
      <label
        // Leaving a field can show its error and move this row down. Keeping the focus until the
        // click has landed stops the row from slipping away between mouse down and mouse up.
        onMouseDown={(event) => event.preventDefault()}
        className={cn(
          "flex flex-1 cursor-pointer flex-col gap-1 rounded-[3px] px-(--co-option-x) py-(--co-option-y) transition-colors duration-200 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-ink",
          !checked && "hover:bg-black/[0.02]",
        )}
      >
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          onChange={() => onSelect(value)}
          className="sr-only"
        />
        <span className="flex min-h-6 items-center gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors duration-200",
              checked ? "border-ink bg-ink" : "border-black/30 bg-white",
            )}
          >
            <span className={cn("size-1.5 rounded-full bg-white transition-transform duration-200", checked ? "scale-100" : "scale-0")} />
          </span>
          {/* A paired option narrower than 230 px drops its icon so the title stays on one line. */}
          {icon && <span className="hidden shrink-0 text-ink @min-[230px]:inline-flex">{icon}</span>}
          <span className="min-w-0 flex-1 text-(length:--co-text) leading-[1.4] font-medium">{title}</span>
          {aside && <span className="shrink-0 text-(length:--co-text) tabular-nums">{aside}</span>}
        </span>
        {description && (
          <span className="line-clamp-3 pl-[30px] text-(length:--co-small) leading-[1.5] text-soft">{description}</span>
        )}
      </label>
      {checked && children && <div className="px-(--co-option-x) pt-1 pb-(--co-option-x)">{children}</div>}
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
