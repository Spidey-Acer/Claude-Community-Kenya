"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/redesign/lib/format";
import { ClaudeRig, type RigMode } from "./ClaudeRig";
import { createDuneField, type DuneUniforms } from "./duneField";
import { AUTH_EVENT, type AuthOutcome } from "./events";

type Field = "none" | "name" | "email" | "password" | "code";

const LINES: Record<RigMode, (f: Field, ok: boolean) => string> = {
  idle: () => "Hello. I am Claude. Take your time.",
  watch: (f, ok) => (f === "name" ? "Nice to meet you." : f === "code" ? "Six digits. I am counting." : ok ? "That looks like an email to me." : "Reading along with you."),
  cover: () => "Not looking. Promise.",
  peek: () => "Only a tiny peek. Sorry.",
  think: () => "Checking with the door.",
  happy: () => "There you are. Come on in.",
  sad: () => "Hmm. Something is not quite right.",
};

const isEmailish = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));

function fieldOf(el: Element | null): { field: Field; input: HTMLInputElement | null } {
  // The Show or Hide password button keeps Claude on the password, so it can peek.
  if (el instanceof HTMLButtonElement && /password/i.test(el.getAttribute("aria-label") ?? "") && el.closest("[data-auth-root] form")) {
    const input = el.closest("[data-slot=base], .group, div")?.querySelector<HTMLInputElement>("input") ?? null;
    if (input) return { field: "password", input };
  }
  if (!(el instanceof HTMLInputElement) || !el.closest("[data-auth-root] form")) return { field: "none", input: null };
  const ac = el.autocomplete || "";
  if (ac.includes("password") || el.name === "password" || el.name === "confirm") return { field: "password", input: el };
  if (el.type === "email" || ac === "email" || el.name === "email") return { field: "email", input: el };
  if (ac === "name" || el.name === "name") return { field: "name", input: el };
  if (ac === "one-time-code" || el.inputMode === "numeric") return { field: "code", input: el };
  return { field: "email", input: el };
}

let measureCtx: CanvasRenderingContext2D | null = null;
/** Caret position in the viewport: email inputs do not expose selection, so read to the end. */
function caretPoint(input: HTMLInputElement) {
  const r = input.getBoundingClientRect();
  const cs = getComputedStyle(input);
  measureCtx ??= document.createElement("canvas").getContext("2d");
  let w = 0;
  let pos = input.value.length;
  try { if (input.selectionStart != null) pos = input.selectionStart; } catch { /* email inputs throw */ }
  if (measureCtx) {
    measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const text = input.type === "password" ? "•".repeat(pos) : input.value.slice(0, pos);
    w = measureCtx.measureText(text).width;
  }
  const pad = parseFloat(cs.paddingLeft) || 0;
  const x = r.left + pad + Math.min(w - input.scrollLeft, r.width - pad);
  return { x, y: r.top + r.height / 2, ratio: clamp(w / Math.max(1, r.width - pad * 2), 0, 1) };
}

/**
 * The clay panel's living scene: WebGL dunes behind Claude, with a single spoken line.
 * Reads the auth form from the DOM (focus, caret, show password) and the outcome bus, so the
 * forms, their handlers and browser autofill are untouched. Everything here is decorative (aria-hidden).
 */
export function AuthStage({ compact = false }: { compact?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const [field, setField] = useState<Field>("none");
  const [shown, setShown] = useState(false);
  const [emailOk, setEmailOk] = useState(false);
  const [outcome, setOutcome] = useState<AuthOutcome | null>(null);
  const [look, setLook] = useState({ x: 0, y: 0.2 });
  const [blink, setBlink] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const live = useRef<DuneUniforms & { tSunX: number; tSunY: number }>({ sunX: 0.62, sunY: 0.62, tSunX: 0.62, tSunY: 0.62, energy: 0, storm: 0, flare: 0, night: 1 });

  // Field focus, caret and pointer.
  useEffect(() => {
    const eyeCentre = () => {
      const r = rigRef.current?.getBoundingClientRect();
      return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.32 } : { x: 0, y: 0 };
    };
    const aim = (x: number, y: number, reading?: number) => {
      const c = eyeCentre();
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) || 1;
      const lx = reading == null ? clamp(dx / 420) : clamp((dx / d) * 0.75 + (reading - 0.5) * 0.7);
      const ly = reading == null ? clamp(dy / 420) : clamp((dy / d) * 0.8);
      setLook({ x: lx, y: ly });
    };
    const read = () => {
      const { field: f, input } = fieldOf(document.activeElement);
      setField(f);
      setShown(f === "password" && input?.type === "text");
      if (f === "email" && input) setEmailOk(isEmailish(input.value));
      if (input && (f === "email" || f === "name" || f === "code")) {
        const p = caretPoint(input);
        aim(p.x, p.y, p.ratio);
      }
    };
    const onInput = () => { live.current.energy = Math.min(1, live.current.energy + 0.22); read(); };
    const later = () => requestAnimationFrame(read);
    const onPointer = (e: PointerEvent) => {
      const root = rootRef.current?.getBoundingClientRect();
      if (root && root.width) {
        live.current.tSunX = clamp((e.clientX - root.left) / root.width, 0.05, 0.95);
        live.current.tSunY = clamp(1 - (e.clientY - root.top) / root.height, 0.35, 0.92);
      }
      if (fieldOf(document.activeElement).field === "none") aim(e.clientX, e.clientY);
    };
    document.addEventListener("focusin", later);
    document.addEventListener("focusout", later);
    document.addEventListener("input", onInput);
    document.addEventListener("keyup", read);
    document.addEventListener("click", later);
    document.addEventListener("selectionchange", read);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      document.removeEventListener("focusin", later);
      document.removeEventListener("focusout", later);
      document.removeEventListener("input", onInput);
      document.removeEventListener("keyup", read);
      document.removeEventListener("click", later);
      document.removeEventListener("selectionchange", read);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  // Outcomes from the forms.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      const o = (e as CustomEvent<AuthOutcome>).detail;
      clearTimeout(t);
      setOutcome(o);
      if (o === "error") live.current.storm = 1;
      if (o === "success") live.current.flare = 1;
      if (o !== "pending") t = setTimeout(() => setOutcome(null), o === "success" ? 2600 : 2400);
    };
    window.addEventListener(AUTH_EVENT, on);
    return () => { window.removeEventListener(AUTH_EVENT, on); clearTimeout(t); };
  }, []);

  // Idle blink, every few seconds. Dropped under reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => { t = setTimeout(() => { setBlink(true); setTimeout(() => setBlink(false), 130); loop(); }, 2600 + Math.random() * 3200); };
    loop();
    return () => clearTimeout(t);
  }, []);

  // The dunes: one loop, paused when the tab is hidden or the panel is off screen (or display: none).
  useEffect(() => {
    const canvas = canvasRef.current, root = rootRef.current;
    if (!canvas || !root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const field = createDuneField(canvas);
    setWebgl(Boolean(field));
    if (!field) return;
    const u = live.current;
    const setNight = () => { u.night = document.documentElement.classList.contains("dark") ? 1 : 0; };
    setNight();
    let raf = 0, visible = false, last = performance.now(), clock = 8;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      u.sunX += (u.tSunX - u.sunX) * Math.min(1, dt * 2.2);
      u.sunY += (u.tSunY - u.sunY) * Math.min(1, dt * 2.2);
      u.energy *= Math.exp(-dt * 1.4);
      u.storm *= Math.exp(-dt * 0.9);
      u.flare *= Math.exp(-dt * 0.8);
      field.render(clock, u);
      raf = requestAnimationFrame(frame);
    };
    const still = () => { field.resize(); field.render(clock, { ...u, energy: 0, storm: 0, flare: 0 }); };
    const start = () => { if (reduce) return still(); if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(root);
    const ro = new ResizeObserver(() => { field.resize(); if (reduce) still(); });
    ro.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    const onTheme = () => { setNight(); still(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("cck:theme", onTheme);
    still();
    return () => { stop(); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("cck:theme", onTheme); field.destroy(); };
  }, []);

  const mode: RigMode =
    outcome === "success" ? "happy"
    : outcome === "error" ? "sad"
    : outcome === "pending" ? "think"
    : field === "password" ? (shown ? "peek" : "cover")
    : field !== "none" ? "watch"
    : "idle";
  const line = LINES[mode](field, emailOk);

  return (
    <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Static fallback first: shows with no WebGL, before the first frame, and in screenshots of slow GPUs. */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#a84e2d_0%,#c0623e_38%,#d97757_58%,#b45a37_76%,#7a3520_100%)]" />
      <canvas ref={canvasRef} className={cn("absolute inset-0 size-full transition-opacity duration-700", webgl ? "opacity-100" : "opacity-0")} />
      <div className={cn("absolute", compact ? "bottom-[14%] left-[7%] flex items-end gap-3" : "bottom-[15%] left-1/2 flex -translate-x-1/2 flex-col items-center")}>
        {!compact && <Speech text={line} />}
        <div ref={rigRef} className={compact ? "w-[86px]" : "w-[min(30vw,300px)] xl:w-[330px]"}>
          <ClaudeRig mode={mode} lookX={look.x} lookY={look.y} blink={blink} className="block w-full drop-shadow-[0_10px_18px_rgba(35,32,27,0.25)]" />
        </div>
        {compact && <Speech text={line} compact />}
      </div>
    </div>
  );
}

function Speech({ text, compact }: { text: string; compact?: boolean }) {
  return (
    <p
      key={text}
      className={cn(
        "cck-speech relative rounded-[14px] bg-[#fbf7f0] font-medium text-[#23201b] shadow-[0_8px_20px_-10px_rgba(35,32,27,0.45)]",
        compact ? "mb-9 max-w-[19ch] px-3 py-1.5 text-[13px] leading-snug" : "mb-5 px-4 py-2 text-[15px]",
      )}
      style={{ animation: "cck-speech-in 220ms ease-out" }}
    >
      {text}
      <span aria-hidden="true" className={cn("absolute size-3 rotate-45 bg-[#fbf7f0]", compact ? "-left-1 bottom-3" : "-bottom-1 left-1/2 -translate-x-1/2")} />
    </p>
  );
}
