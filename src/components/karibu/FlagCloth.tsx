"use client";

import { useEffect, useRef, type RefObject } from "react";
import { CLOTH_FOLDS, CLOTH_REACH } from "./Wave";
import styles from "./PhotoFlag.module.css";

const COLUMNS = 96;
const LINES = 48;
const WARM_UP = 30;
const SLOW_FRAME = 24;
/** Below this height a strip above the text shows no faces, so the still stays. */
const MIN_STRIP = 84;
/** Sheet pixels to a canvas pixel. A moving fold samples between pixels, so at
 * one to one the photos lose half their detail. Above two they would shimmer. */
const SHEET_DENSITY = 2;
const SHEET_LIMIT = 4096;
/** Where Home puts the text under the photos instead of over them. */
const PHONE = "(max-width: 700px)";

const float = (n: number) => n.toFixed(5);

// The same sum as clothHeight in Wave.tsx, written out from the same numbers.
// The test runs the reach and return lines below against that function.
const FOLDS = CLOTH_FOLDS.map(({ across, down, period, start, share }) =>
  `${float(share)} * sin(6.2831853 * (${float(across)} * p.x + ${float(down)} * p.y - time * ${float(1 / period)} + ${float(start)}))`,
).join(" + ");

export const VERTEX = `
precision highp float;
attribute vec2 point;
uniform vec2 stage;
uniform vec4 box;
uniform float time, lift, margin;
uniform vec3 pointer;
uniform vec2 fall;
varying vec2 at;
varying vec3 normal;
float height(vec2 p) {
  float reach = ${float(CLOTH_REACH.pin)} + p.x * (${float(CLOTH_REACH.near)} + ${float(CLOTH_REACH.far)} * p.x);
  vec2 d = (p - pointer.xy) * vec2(box.z / box.w, 1.0);
  float r = length(d);
  float ripple = pointer.z * exp(-r * r * 7.0) * cos(r * 11.0 - time * 1.8);
  return lift * reach * (${FOLDS} + ripple);
}
void main() {
  // The shadow is the same mesh, grown so that its soft rim has room.
  at = (point - 0.5) * (1.0 + 2.0 * margin / box.zw) + 0.5;
  vec2 p = clamp(at, 0.0, 1.0);
  float z = height(p);
  float e = 0.004;
  normal = vec3((z - height(p + vec2(e, 0.0))) / (e * box.z), (z - height(p + vec2(0.0, e))) / (e * box.w), 1.0);
  vec2 xy = box.xy + at * box.zw;
  // Seen from slightly above, so the hems rise and fall with the folds.
  xy += vec2((p.x - 0.4) * z * 0.22, z * 0.34 + (p.y - 0.5) * z * 0.16);
  xy += fall * (1.0 + 0.35 * z / lift) * smoothstep(0.0, 0.25, p.x);
  gl_Position = vec4(xy.x / stage.x * 2.0 - 1.0, 1.0 - xy.y / stage.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform vec4 box;
uniform float margin;
uniform sampler2D photos;
uniform vec2 pixel;
uniform float crisp;
varying vec2 at;
varying vec3 normal;
void main() {
  if (margin > 0.0) {
    vec2 inside = min(at, 1.0 - at) * box.zw + margin;
    vec2 soft = smoothstep(0.0, 2.0 * margin, inside);
    gl_FragColor = vec4(0.03, 0.02, 0.01, 1.0) * soft.x * soft.y * 0.62;
    return;
  }
  // One light, upper left. Flat cloth is neutral, folds move around it.
  vec3 light = normalize(vec3(-0.62, -0.5, 0.6));
  float turn = (dot(normalize(normal), light) - light.z) / 0.11;
  // Ease into both limits, so no fold ends in a flat patch.
  turn /= sqrt(1.0 + turn * turn);
  float shade = 1.0 + (turn > 0.0 ? 0.1 : 0.25) * turn;
  // Give back the edge contrast that sampling on a moving fold takes away.
  vec3 ink = texture2D(photos, at).rgb;
  vec2 x = vec2(pixel.x, 0.0);
  vec2 y = vec2(0.0, pixel.y);
  vec3 around = texture2D(photos, at + x).rgb + texture2D(photos, at - x).rgb
    + texture2D(photos, at + y).rgb + texture2D(photos, at - y).rgb;
  ink = clamp(ink + crisp * (ink - around * 0.25), 0.0, 1.0);
  gl_FragColor = vec4(ink * shade, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("no shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("shader failed");
  return shader;
}

function link(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("program failed");
  gl.useProgram(program);
  return program;
}

/** Fill the grid buffers once. Every frame only changes a few uniforms. */
function weave(gl: WebGLRenderingContext, program: WebGLProgram) {
  const points: number[] = [];
  const triangles: number[] = [];
  for (let y = 0; y <= LINES; y++) {
    for (let x = 0; x <= COLUMNS; x++) {
      points.push(x / COLUMNS, y / LINES);
      if (x === COLUMNS || y === LINES) continue;
      const i = y * (COLUMNS + 1) + x;
      triangles.push(i, i + 1, i + COLUMNS + 1, i + 1, i + COLUMNS + 2, i + COLUMNS + 1);
    }
  }
  const buffers = [gl.createBuffer(), gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  return { count: triangles.length, buffers };
}

/** The photos on show, by row. Only what the server put in the document. */
function shownPhotos(frame: HTMLElement, phone: boolean): HTMLImageElement[][] {
  const rows = [...frame.querySelectorAll<HTMLElement>("[data-row]")].map(row =>
    [...row.querySelectorAll("img")].filter(img => img.offsetWidth > 0 &&
      (!img.currentSrc || new URL(img.currentSrc).origin === location.origin)),
  ).filter(row => row.length > 0);
  // A strip above the text has room for one row of recognisable faces.
  return phone ? [rows.flat().slice(0, 3)] : rows;
}

/** Print the tiles on one sheet, with the seams and the hem of the flag.
 * `scale` is sheet pixels to a page pixel. */
function print(rows: HTMLImageElement[][], width: number, height: number, scale: number, small: boolean) {
  const sheet = document.createElement("canvas");
  sheet.width = Math.floor(width * scale);
  sheet.height = Math.floor(height * scale);
  const context = sheet.getContext("2d");
  if (!context) throw new Error("no sheet");
  context.imageSmoothingQuality = "high";
  // Work in page pixels.
  context.scale(sheet.width / width, sheet.height / height);
  const seam = small ? 1.5 : 2.5;
  const hem = small ? 4 : 8;
  rows.forEach((row, y) => {
    const high = height / rows.length;
    row.forEach((img, x) => {
      const wide = width / row.length;
      const cover = Math.max(wide / img.naturalWidth, high / img.naturalHeight);
      const [w, h] = [img.naturalWidth * cover, img.naturalHeight * cover];
      // Clip, never a source rectangle: with srcset that one counts file pixels.
      context.save();
      context.beginPath();
      context.rect(x * wide, y * high, wide, high);
      context.clip();
      context.drawImage(img, x * wide + (wide - w) * 0.5, y * high + (high - h) * 0.42, w, h);
      context.restore();
      context.fillStyle = "rgb(255 248 226 / 70%)";
      if (x) context.fillRect(x * wide - seam / 2, y * high, seam, high);
    });
    const stripe = row[0].closest("[data-row]");
    if (stripe && rows.length > 1) {
      context.fillStyle = getComputedStyle(stripe).getPropertyValue("--tint").trim();
      context.fillRect(0, y * high, width, high);
    }
    context.fillStyle = "rgb(255 250 235 / 90%)";
    if (y) context.fillRect(0, y * high - seam, width, seam * 2);
  });
  context.strokeStyle = "rgb(255 250 235)";
  context.lineWidth = hem;
  context.strokeRect(hem / 2, hem / 2, width - hem, height - hem);
  return sheet;
}

async function settled(images: HTMLImageElement[]) {
  await Promise.all(images.map(img => img.decode().catch(() => {})));
  return images.every(img => img.complete && img.naturalWidth > 0);
}

/** Returns the switches for one cloth. `fail` leaves the still in charge. */
function hang(canvas: HTMLCanvasElement, frame: HTMLElement, show: () => void, fail: (why: string) => void) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, depth: false });
  if (!gl) throw new Error("no WebGL");
  const program = link(gl);
  const { count, buffers } = weave(gl, program);
  const texture = gl.createTexture();
  const largest = Math.min(SHEET_LIMIT, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const place = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    stage: place("stage"), box: place("box"), time: place("time"), lift: place("lift"),
    margin: place("margin"), pointer: place("pointer"), fall: place("fall"),
    pixel: place("pixel"), crisp: place("crisp"),
  };
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const phoneQuery = window.matchMedia(PHONE);
  const hovers = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let box = { x: 0, y: 0, w: 1, h: 1 };
  let ratio = 1;
  let cast = 0;
  let printed = "";
  let order = 0;
  let ended = false;
  let inked = false;
  let request = 0;
  let last = 0;
  let clock = 0;
  let shown = false;
  const warmUp: number[] = [];
  const pointer = { u: 0.7, v: 0.5, toU: 0.7, toV: 0.5, strength: 0, target: 0 };

  function draw() {
    if (!gl || !inked) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(at.time, clock);
    gl.uniform3f(at.pointer, pointer.u, pointer.v, pointer.strength);
    for (const shadow of [true, false]) {
      gl.uniform1f(at.margin, shadow ? cast * 0.9 : 0);
      gl.uniform2f(at.fall, shadow ? cast * 0.8 : 0, shadow ? cast : 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
  }

  function step(now: number) {
    request = requestAnimationFrame(step);
    const gap = last ? now - last : 0;
    last = now;
    if (!inked) return;
    if (gap && warmUp.length < WARM_UP) {
      warmUp.push(gap);
      if (warmUp.length === WARM_UP) {
        const median = [...warmUp].sort((a, b) => a - b)[WARM_UP / 2];
        if (median > SLOW_FRAME) return fail(`slow frames, median ${median.toFixed(1)} ms`);
        shown = true;
        show();
      }
    }
    // A long gap is a pause, not a jump.
    const seconds = Math.min(gap, 50) / 1000;
    clock += seconds;
    const ease = 1 - Math.exp(-seconds * 1.6);
    pointer.u += (pointer.toU - pointer.u) * ease;
    pointer.v += (pointer.toV - pointer.v) * ease;
    pointer.strength += (pointer.target - pointer.strength) * ease;
    draw();
  }

  async function ink(phone: boolean) {
    const rows = shownPhotos(frame, phone);
    const images = rows.flat();
    const scale = Math.min(ratio * SHEET_DENSITY, largest / box.w, largest / box.h);
    const key = [phone, rows.map(row => row.length), box.w, box.h, scale, images.map(img => img.currentSrc)].join();
    if (key === printed) return;
    printed = key;
    const mine = ++order;
    // While a window is dragged the last sheet stretches. Print once it rests.
    if (inked) await new Promise(rest => setTimeout(rest, 150));
    if (ended || mine !== order) return;
    const ready = images.length >= 3 && await settled(images);
    if (ended || mine !== order || !gl) return;
    if (!ready) return fail("photos did not load");
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, print(rows, box.w, box.h, scale, phone));
      inked = true;
      draw();
    } catch {
      fail("photos could not be drawn");
    }
  }

  function measure() {
    if (!gl || ended) return;
    const phone = phoneQuery.matches;
    const hero = frame.getBoundingClientRect();
    // Home is on its way out, and has nothing to measure.
    if (!hero.width) return;
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    const text = canvas.nextElementSibling?.getBoundingClientRect().top ?? hero.top;
    const strip = Math.round(text - hero.top);
    if (phone && strip - header < MIN_STRIP) return fail("no room above the text");
    const width = hero.width;
    const height = phone ? strip : hero.height;
    canvas.style.setProperty("--cloth-height", height + "px");
    const screen = window.devicePixelRatio || 1;
    ratio = Math.min(screen, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    box = phone
      ? { x: -8, y: header + 9, w: width - 10, h: height - header - 34 }
      : { x: -14, y: header + 22, w: width * 0.955 + 14, h: height * 0.86 - header - 22 };
    cast = phone ? 7 : Math.min(34, width * 0.02);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.stage, width, height);
    gl.uniform2f(at.pixel, 1 / (box.w * ratio), 1 / (box.h * ratio));
    // A denser screen stretches the canvas, which softens it further.
    gl.uniform1f(at.crisp, screen > ratio ? 0.75 : 0.25);
    gl.uniform4f(at.box, box.x, box.y, box.w, box.h);
    gl.uniform1f(at.lift, phone ? box.h * 0.13 : Math.min(box.h * 0.12, box.w * 0.055));
    draw();
    void ink(phone);
  }

  function follow(event: PointerEvent) {
    if (!request) return;
    const area = canvas.getBoundingClientRect();
    pointer.toU = (event.clientX - area.left - box.x) / box.w;
    pointer.toV = (event.clientY - area.top - box.y) / box.h;
    const over = pointer.toU > 0 && pointer.toU < 1 && pointer.toV > 0 && pointer.toV < 1;
    pointer.target = over ? 0.3 : 0;
  }
  const lost = () => fail("context lost");

  canvas.addEventListener("webglcontextlost", lost);
  if (hovers) window.addEventListener("pointermove", follow, { passive: true });
  const sizes = new ResizeObserver(measure);
  sizes.observe(frame);
  if (canvas.nextElementSibling) sizes.observe(canvas.nextElementSibling);

  return {
    run(on: boolean) {
      if (on === !!request) return;
      cancelAnimationFrame(request);
      last = 0;
      // Judge the machine on one unbroken run of frames.
      if (!shown) warmUp.length = 0;
      request = on ? requestAnimationFrame(step) : 0;
    },
    end() {
      ended = true;
      cancelAnimationFrame(request);
      sizes.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("pointermove", follow);
      gl.deleteTexture(texture);
      buffers.forEach(buffer => gl.deleteBuffer(buffer));
      gl.deleteProgram(program);
      // Give the context back once the canvas has left the page. If React only
      // re-runs the effect, the same canvas is still there and needs it.
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      }, 1000);
    },
  };
}

type Props = {
  frame: RefObject<HTMLDivElement | null>;
  playing: boolean;
  shown: boolean;
  onShow: () => void;
  onFail: () => void;
};

/** Decoration over the still flag. It owns no content and takes no pointer. */
export function FlagCloth({ frame, playing, shown, onShow, onFail }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cloth = useRef<ReturnType<typeof hang>>(null);
  const wanted = useRef({ playing, visible: false });

  useEffect(() => {
    const el = canvas.current;
    if (!el || !frame.current) return;
    const want = wanted.current;
    let inView = false;
    function update() {
      want.visible = inView && !document.hidden;
      cloth.current?.run(want.playing && want.visible);
    }
    function fail(why: string) {
      cloth.current?.end();
      cloth.current = null;
      console.info("Photo cloth off: " + why);
      onFail();
    }
    try {
      cloth.current = hang(el, frame.current, onShow, fail);
    } catch (error) {
      fail(error instanceof Error ? error.message : "unknown");
      return;
    }
    const view = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    view.observe(frame.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      view.disconnect();
      document.removeEventListener("visibilitychange", update);
      cloth.current?.end();
      cloth.current = null;
    };
  }, [frame, onShow, onFail]);

  useEffect(() => {
    wanted.current.playing = playing;
    cloth.current?.run(playing && wanted.current.visible);
  }, [playing]);

  return <canvas ref={canvas} aria-hidden="true" className={styles.cloth} data-shown={shown || undefined} />;
}
