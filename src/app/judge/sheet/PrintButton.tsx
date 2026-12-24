"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-11 shrink-0 rounded border border-black px-4 py-2 font-semibold print:hidden"
    >
      Print
    </button>
  );
}
