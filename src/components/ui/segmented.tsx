import { cn } from "@/lib/utils";

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; tone?: "income" | "expense" }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-lg bg-muted p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-11 flex-1 rounded-md px-4 text-sm font-medium transition-colors sm:min-h-9",
              active ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
              active && o.tone === "income" && "text-income",
              active && o.tone === "expense" && "text-expense",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal scrolling chips: 1-tap pick from a master list. */
export function ChipPicker({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { name: string; tone: string }[];
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-medium text-muted-foreground">{label}</legend>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        {options.map((o) => {
          const active = o.name === value;
          return (
            <button
              key={o.name}
              type="button"
              aria-pressed={active}
              data-tone={active ? o.tone : undefined}
              onClick={() => onChange(o.name)}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors sm:min-h-9",
                active ? "border-transparent ring-2 ring-current" : "border-input text-muted-foreground hover:bg-muted",
              )}
            >
              {o.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
