"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";

const control =
  "w-full min-h-11 rounded-md border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground/70 aria-invalid:border-expense";

type FieldProps = { label: string; error?: string; hint?: string; className?: string; hideLabel?: boolean };

function Field({
  label,
  error,
  hint,
  className,
  hideLabel,
  children,
}: FieldProps & { children: (ids: { id: string; describedBy?: string }) => React.ReactNode }) {
  const id = useId();
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className={cn("text-xs font-medium text-muted-foreground", hideLabel && "sr-only")}>
        {label}
      </label>
      {children({ id, describedBy })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="text-xs text-expense">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({
  label,
  error,
  hint,
  className,
  hideLabel,
  ...props
}: FieldProps & React.ComponentProps<"input">) {
  return (
    <Field label={label} error={error} hint={hint} className={className} hideLabel={hideLabel}>
      {({ id, describedBy }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={control}
          {...props}
        />
      )}
    </Field>
  );
}

export function Textarea({
  label,
  error,
  className,
  ...props
}: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error} className={className}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={cn(control, "py-2 min-h-20")}
          {...props}
        />
      )}
    </Field>
  );
}

export function Select({
  label,
  error,
  className,
  hideLabel,
  options,
  ...props
}: FieldProps &
  React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <Field label={label} error={error} className={className} hideLabel={hideLabel}>
      {({ id, describedBy }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={control}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** ₹ input: shows rupees, works in rupees string; parent converts with toPaise(). */
export function MoneyInput({
  label,
  error,
  className,
  hideLabel,
  big,
  ...props
}: FieldProps & React.ComponentProps<"input"> & { big?: boolean }) {
  return (
    <Field label={label} error={error} className={className} hideLabel={hideLabel}>
      {({ id, describedBy }) => (
        <div className="relative">
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground",
              big && "text-2xl",
            )}
          >
            ₹
          </span>
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            className={cn(control, "num pl-7 text-right", big && "min-h-14 pl-9 text-2xl font-semibold")}
            {...props}
          />
        </div>
      )}
    </Field>
  );
}
