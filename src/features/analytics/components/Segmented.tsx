type SegmentedProps<T extends string> = {
  options: { value: T; label: string; title?: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** Hides the visible label (it stays for screen readers). */
  hideLabel?: boolean;
  /** Keeps every label on one line; a control wider than its place scrolls sideways instead of squeezing the labels. */
  scrollable?: boolean;
};

export function Segmented<T extends string>({ options, value, onChange, label, hideLabel = false, scrollable = false }: SegmentedProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-1.5 text-sm font-medium text-slate-700"}>{label}</legend>
      <div
        className={[
          "inline-flex h-11 max-w-full rounded-xl border border-slate-200 bg-slate-50 p-1",
          scrollable ? "overflow-x-auto [scrollbar-width:none]" : "",
        ].join(" ")}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={[
              "rounded-lg px-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
              scrollable ? "shrink-0 whitespace-nowrap" : "",
              option.value === value ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
