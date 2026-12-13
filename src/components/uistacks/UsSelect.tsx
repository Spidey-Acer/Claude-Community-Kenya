"use client";

/**
 * Dropdown with the published UIStacks menu: 36px trigger, 14px radius,
 * overlay panel, check on the chosen row. The Pro select source is not
 * copied; this follows the free combobox menu that the kit documents.
 * Drop-in for `<select>`: keep `<option>` / `<optgroup>` children and
 * `onChange` that reads `event.target.value`.
 */

import {
  Fragment,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ChangeEventHandler,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

type UsSelectProps = {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  children?: ReactNode;
};

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in node) {
    const props = node.props as { children?: ReactNode };
    return textOf(props.children);
  }
  return "";
}

function readOptions(children: ReactNode, group?: string): Option[] {
  const out: Option[] = [];
  const visit = (node: ReactNode, g?: string) => {
    if (node == null || typeof node === "boolean") return;
    if (Array.isArray(node)) {
      node.forEach((item) => visit(item, g));
      return;
    }
    if (!isValidElement(node)) return;
    if (node.type === Fragment) {
      visit((node.props as { children?: ReactNode }).children, g);
      return;
    }
    const props = node.props as { value?: string | number; disabled?: boolean; label?: string; children?: ReactNode };
    if (node.type === "option") {
      const label = textOf(props.children).trim();
      out.push({
        value: props.value != null ? String(props.value) : label,
        label,
        disabled: props.disabled,
        group: g,
      });
      return;
    }
    if (node.type === "optgroup") visit(props.children, props.label);
  };
  visit(children, group);
  return out;
}

function layoutFrom(className?: string): string {
  if (!className) return "w-full";
  const kept = className.split(/\s+/).filter((c) =>
    /^(?:[\w-]+:)*(?:w-|min-w-|max-w-|m[trblxy]?-|flex-1|grow|shrink|self-|col-span-|basis-)/.test(c),
  );
  if (kept.length === 0) return "w-fit max-w-full min-w-[10rem]";
  return kept.join(" ");
}

function emit(onChange: UsSelectProps["onChange"], next: string) {
  onChange?.({
    target: { value: next },
    currentTarget: { value: next },
  } as ChangeEvent<HTMLSelectElement>);
}

export function UsSelect({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  className,
  children,
  ...aria
}: UsSelectProps) {
  const options = readOptions(children);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue != null ? String(defaultValue) : "");
  const current = controlled ? String(value) : inner;
  const selected = options.find((o) => o.value === current);
  const placeholder = !selected || selected.value === "";

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef("");
  const typedTimer = useRef(0);
  const listId = useId();
  const uid = useId();

  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    setOpen(false);
    buttonRef.current?.focus();
    if (option.value === current) return;
    if (!controlled) setInner(option.value);
    emit(onChange, option.value);
  }

  function move(from: number, dir: 1 | -1): number {
    if (options.length === 0) return -1;
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i]?.disabled) return i;
    }
    return from;
  }

  function jumpTo(query: string) {
    const start = active < 0 ? 0 : (active + 1) % options.length;
    const ordered = [...options.keys()].slice(start).concat([...options.keys()].slice(0, start));
    const hit = ordered.find((i) => !options[i].disabled && options[i].label.toLowerCase().startsWith(query));
    if (hit == null) return;
    if (open) setActive(hit);
    else choose(hit);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        const currentIndex = options.findIndex((o) => o.value === current);
        setActive(currentIndex >= 0 ? currentIndex : move(-1, 1));
        setOpen(true);
        return;
      }
      setActive((i) => move(i < 0 ? (e.key === "ArrowDown" ? -1 : 0) : i, e.key === "ArrowDown" ? 1 : -1));
      return;
    }
    if (e.key === "Home" && open) {
      e.preventDefault();
      setActive(move(-1, 1));
      return;
    }
    if (e.key === "End" && open) {
      e.preventDefault();
      setActive(move(0, -1));
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        const currentIndex = options.findIndex((o) => o.value === current);
        setActive(currentIndex >= 0 ? currentIndex : move(-1, 1));
        setOpen(true);
      } else if (active >= 0) {
        choose(active);
      }
      return;
    }
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    if (e.key.length === 1 && /\S/.test(e.key)) {
      typed.current = (typed.current + e.key).toLowerCase();
      window.clearTimeout(typedTimer.current);
      typedTimer.current = window.setTimeout(() => {
        typed.current = "";
      }, 500);
      jumpTo(typed.current);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  useLayoutEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    const menu = menuRef.current;
    if (!button || !menu) return;
    function place() {
      if (!button || !menu) return;
      const rect = button.getBoundingClientRect();
      const width = Math.max(rect.width, 240);
      const gap = 6;
      let left = rect.left;
      if (left + width > window.innerWidth - 16) left = Math.max(16, window.innerWidth - 16 - width);
      const below = window.innerHeight - rect.bottom;
      const up = below < 220 && rect.top > below;
      menu.style.width = `${width}px`;
      menu.style.left = `${left}px`;
      if (up) {
        menu.style.top = "auto";
        menu.style.bottom = `${window.innerHeight - rect.top + gap}px`;
      } else {
        menu.style.bottom = "auto";
        menu.style.top = `${rect.bottom + gap}px`;
      }
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const menu = open ? (
    <div
      ref={menuRef}
      className={`us us-menu fixed z-[200] max-w-[calc(100vw-32px)] rounded-[16px] p-1.5 shadow-[var(--shadow-overlay)]${
        buttonRef.current?.closest(".us-force-dark") ? " us-force-dark" : ""
      }`}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div ref={listRef} role="listbox" id={listId} className="flex max-h-[280px] flex-col gap-0.5 overflow-y-auto">
        {options.length === 0 && (
          <div className="px-2.5 py-6 text-center text-[13px] leading-5 text-fg-muted">No options</div>
        )}
        {options.map((option, index) => {
          const on = option.value === current && option.value !== "";
          const hot = index === active;
          const groupStart = option.group && option.group !== options[index - 1]?.group;
          return (
            <div key={`${option.group ?? ""}-${option.value}-${index}`}>
              {groupStart && (
                <div
                  className={`px-2.5 pb-1 pt-1.5 text-xs font-medium leading-4 text-fg-subtle ${index > 0 ? "mt-1 border-t border-[var(--border)] pt-2" : ""}`}
                >
                  {option.group}
                </div>
              )}
              <div
                id={`${uid}-opt-${index}`}
                data-index={index}
                role="option"
                aria-selected={on}
                aria-disabled={option.disabled || undefined}
                onMouseEnter={() => {
                  if (!option.disabled) setActive(index);
                }}
                onClick={() => choose(index)}
                className={`flex min-h-9 items-center gap-2.5 rounded-[12px] px-2.5 py-2 ${
                  option.disabled ? "opacity-50" : "cursor-pointer"
                } ${on ? (hot ? "bg-fg/[0.07]" : "bg-fg/[0.045]") : hot ? "bg-fg/[0.035]" : ""}`}
              >
                <span className="flex size-4 shrink-0 text-fg">{on && <Check size={16} strokeWidth={2} />}</span>
                <span className={`min-w-0 flex-1 truncate text-sm leading-5 text-fg ${on ? "font-medium" : ""}`}>
                  {option.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className={`us us-select relative ${layoutFrom(className)}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${uid}-opt-${active}` : undefined}
        aria-required={required || undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (disabled) return;
          if (!open) {
            const currentIndex = options.findIndex((o) => o.value === current);
            setActive(currentIndex >= 0 ? currentIndex : move(-1, 1));
          }
          setOpen((v) => !v);
        }}
        className={`flex h-9 w-full items-center gap-2 rounded-[14px] bg-surface px-3 text-left text-sm leading-5 shadow-[var(--shadow-control)] transition-[background-color] duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
          disabled ? "" : "hover:not-focus-visible:bg-subtle"
        }`}
      >
        <span className={`min-w-0 flex-1 truncate ${placeholder ? "text-fg-subtle" : "text-fg"}`}>
          {selected?.label || "Select"}
        </span>
        <ChevronDown
          size={20}
          strokeWidth={1.5}
          className={`-mr-1 shrink-0 text-fg-subtle transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <select
        name={name}
        required={required}
        disabled={disabled}
        value={current}
        tabIndex={-1}
        aria-hidden
        onChange={() => {}}
        onInvalid={(event) => {
          event.preventDefault();
          buttonRef.current?.focus();
          const currentIndex = options.findIndex((option) => option.value === current);
          setActive(currentIndex >= 0 ? currentIndex : 0);
          setOpen(true);
        }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0"
      >
        {options.map((option, index) => (
          <option key={`${option.value}-${index}`} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {typeof document !== "undefined" && menu ? createPortal(menu, document.body) : null}
    </div>
  );
}
