"use client";

/**
 * Status toasts, adapted from the Uiverse status toast by akshat-patel28 (MIT) and recoloured
 * to CCK tokens: wavy tinted edge, round icon, bold title, soft subtext, close button.
 * Use toast({ tone, title, text }) from anywhere on the client. Toasts are polite live regions.
 */
import { useEffect, useState } from "react";
import { cn } from "@/redesign/lib/format";

type Tone = "success" | "error" | "info" | "loading";
interface ToastItem { id: number; tone: Tone; title: string; text?: string }

const EVENT = "cck:toast";
let nextId = 1;

export function toast(t: Omit<ToastItem, "id">) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { ...t, id: nextId++ } }));
}

const WAVE = "M0,256L11.4,240C22.9,224,46,192,69,192C91.4,192,114,224,137,234.7C160,245,183,235,206,213.3C228.6,192,251,160,274,149.3C297.1,139,320,149,343,181.3C365.7,213,389,267,411,282.7C434.3,299,457,277,480,250.7C502.9,224,526,192,549,181.3C571.4,171,594,181,617,208C640,235,663,277,686,256C708.6,235,731,149,754,122.7C777.1,96,800,128,823,165.3C845.7,203,869,245,891,224C914.3,203,937,117,960,112C982.9,107,1006,181,1029,197.3C1051.4,213,1074,171,1097,144C1120,117,1143,107,1166,133.3C1188.6,160,1211,224,1234,218.7C1257.1,213,1280,139,1303,133.3C1325.7,128,1349,192,1371,192C1394.3,192,1417,128,1429,96L1440,64L1440,320L0,320Z";

const toneCls: Record<Tone, { fg: string; tint: string }> = {
  success: { fg: "text-clay-dark", tint: "fill-clay/25" },
  error: { fg: "text-error", tint: "fill-error/20" },
  info: { fg: "text-ink", tint: "fill-sand-2" },
  loading: { fg: "text-clay", tint: "fill-clay-light/30" },
};

export function ToastCard({ t, onClose }: { t: ToastItem; onClose?: () => void }) {
  const c = toneCls[t.tone];
  return (
    <div className="animate-rise relative flex w-[min(92vw,22rem)] items-center gap-3 overflow-hidden rounded-xl border border-sand-2 bg-paper-card py-3.5 pl-12 pr-10 shadow-[var(--shadow-lift)]">
      <svg aria-hidden="true" viewBox="0 0 1440 320" preserveAspectRatio="none" className={cn("absolute -left-[52px] top-1/2 h-[30px] w-[120px] -translate-y-1/2 rotate-90", c.tint)}><path d={WAVE} /></svg>
      <span aria-hidden="true" className={cn("absolute left-3 grid size-8 place-items-center rounded-full bg-paper", c.fg)}>
        {t.tone === "success" ? "✓" : t.tone === "error" ? "!" : t.tone === "loading" ? "…" : "i"}
      </span>
      <div className="min-w-0">
        <p className={cn("text-[15px] font-semibold", c.fg)}>{t.title}</p>
        {t.text && <p className="text-[13px] text-ink-muted">{t.text}</p>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-sand">×</button>
      )}
    </div>
  );
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<ToastItem>).detail;
      setItems((s) => [...s.slice(-2), t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), 5000);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 right-5 z-[350] flex flex-col gap-3 [&>*]:pointer-events-auto">
      {items.map((t) => (
        <ToastCard key={t.id} t={t} onClose={() => setItems((s) => s.filter((x) => x.id !== t.id))} />
      ))}
    </div>
  );
}
