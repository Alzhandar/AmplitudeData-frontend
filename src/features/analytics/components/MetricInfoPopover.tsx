import { ReactNode } from "react";

export function MetricInfoPopover({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group relative inline-block align-middle">
      <summary
        aria-label={`Как считается: ${label}`}
        className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:h-8 sm:w-8 [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 10.5v5M12 7.5h.01" strokeLinecap="round" />
        </svg>
      </summary>
      <div className="fixed inset-x-4 bottom-24 z-50 rounded-xl border border-slate-200 bg-white p-4 text-left text-sm font-normal leading-6 text-slate-600 shadow-xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 sm:p-3 sm:leading-5">
        <p className="font-semibold text-slate-900">{label}</p>
        <div className="mt-1">{children}</div>
      </div>
    </details>
  );
}
