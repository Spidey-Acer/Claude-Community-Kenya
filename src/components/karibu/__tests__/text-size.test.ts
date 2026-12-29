// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextSize } from "../TextSize";

let root: Root;
let box: HTMLDivElement;
const html = document.documentElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  html.removeAttribute("data-text");
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.unstubAllGlobals();
});

const show = (variant: "icon" | "segmented") => act(async () => root.render(createElement(TextSize, { variant })));
const press = (text: string) =>
  act(async () => [...box.querySelectorAll("button")].find((b) => (b.textContent || b.ariaLabel || b.getAttribute("aria-label"))?.includes(text))!.click());

describe("text size", () => {
  it("sets, keeps and clears the reader's choice", async () => {
    await show("segmented");
    await press("Larger");
    expect(html.getAttribute("data-text")).toBe("large");
    expect(localStorage.getItem("cck-text")).toBe("large");
    await press("Standard");
    expect(html.hasAttribute("data-text")).toBe(false);
    expect(localStorage.getItem("cck-text")).toBeNull();
  });

  it("shows the size that was kept, and steps on from it", async () => {
    html.setAttribute("data-text", "small");
    await show("icon");
    expect(box.querySelector("button")!.getAttribute("aria-label")).toBe("Text size: Smaller. Change to Standard");
    await press("Text size");
    expect(html.hasAttribute("data-text")).toBe(false);
  });

  it("is set before paint and has a root size for each step", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain("localStorage.getItem('cck-text')");
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/html\[data-text="small"\]/);
    expect(css).toMatch(/html\[data-text="large"\]/);
  });
});
