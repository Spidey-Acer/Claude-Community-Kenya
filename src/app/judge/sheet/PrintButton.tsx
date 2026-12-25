"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-11 shrink-0 rounded-card border border-black px-5 py-2 font-semibold print:hidden"
    >
      Print
    </button>
  );
}
