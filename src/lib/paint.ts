// Canvas printmaking: cardstock, airmail borders, perforated stamps, and the ink postmark.
// The on-screen postmark and every export call the same functions.
export const INK = "#1c1a17";
export const PAPER = "#f3ecdf";
export const CRIMSON = "#a3302b";
export const PINE = "#1f2c4c";
export const POSTMARK = "#6e1f1c";

const SERIF = "'Imbue Variable', Didot, Georgia, serif";
const SANS = "'Schibsted Grotesk Variable', 'Helvetica Neue', Arial, sans-serif";
const MONO = SANS;
const COND = "'Oswald Variable', 'Arial Narrow', sans-serif";

export function fontsReady() {
  return Promise.all([
    document.fonts.load(`500 40px ${SERIF}`),
    document.fonts.load(`300 40px ${SERIF}`),
    document.fonts.load(`500 40px ${SANS}`),
    document.fonts.load(`600 40px ${COND}`),
  ]).catch(() => {});
}

let tile: HTMLCanvasElement | null = null;
/** A 512px tile of cotton cardstock: fine tooth plus a few long fibres. */
function paperTile() {
  if (tile) return tile;
  tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const c = tile.getContext("2d")!;
  const img = c.createImageData(512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    img.data[i] = 128 + n;
    img.data[i + 1] = 128 + n;
    img.data[i + 2] = 128 + n;
    img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  c.globalAlpha = 0.18;
  for (let i = 0; i < 70; i++) {
    c.strokeStyle = Math.random() > 0.5 ? "#ffffff" : "#5a4a35";
    c.lineWidth = Math.random() * 0.8 + 0.2;
    c.beginPath();
    const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * Math.PI;
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20 + 6, x + Math.cos(a) * 42, y + Math.sin(a) * 42);
    c.stroke();
  }
  return tile;
}

export function paper(c: CanvasRenderingContext2D, w: number, h: number, base = PAPER) {
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = "soft-light";
  c.globalAlpha = 0.55;
  c.fillStyle = c.createPattern(paperTile(), "repeat")!;
  c.fillRect(0, 0, w, h);
  c.restore();
  // Warm falloff at the edges, as stock picks up light.
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, "rgba(255,250,240,0)");
  g.addColorStop(1, "rgba(120,90,50,0.10)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

/** Diagonal crimson / cream / pine airmail band around the edge. */
export function airmail(c: CanvasRenderingContext2D, w: number, h: number, band: number) {
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.rect(band, band, w - band * 2, h - band * 2);
  c.clip("evenodd");
  const seg = band * 1.25;
  c.translate(w / 2, h / 2);
  c.rotate(-Math.PI / 4);
  const span = Math.hypot(w, h);
  for (let x = -span, i = 0; x < span; x += seg, i++) {
    c.fillStyle = i % 4 === 0 ? CRIMSON : i % 4 === 2 ? PINE : PAPER;
    c.fillRect(x, -span, seg + 1, span * 2);
  }
  c.restore();
  c.strokeStyle = "rgba(28,26,23,.35)";
  c.lineWidth = Math.max(1, band * 0.04);
  c.strokeRect(band + band * 0.35, band + band * 0.35, w - band * 2.7, h - band * 2.7);
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.decoding = "async";
    i.crossOrigin = "anonymous"; // photos may come from the API on another host; keeps the canvas exportable
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("Could not load " + src));
    i.src = src;
  });
}

export function cover(c: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / r, sh = h / r;
  c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** A perforated postage stamp, artwork inset on cream stock. */
export function stamp(c: CanvasRenderingContext2D, art: HTMLImageElement, x: number, y: number, w: number, rot = 0) {
  const h = w * 1.27, pad = w * 0.07, r = w * 0.028;
  const s = document.createElement("canvas");
  s.width = Math.ceil(w);
  s.height = Math.ceil(h);
  const k = s.getContext("2d")!;
  paper(k, w, h, "#f6f0e4");
  k.drawImage(art, pad, pad, w - pad * 2, h - pad * 2);
  k.globalCompositeOperation = "destination-out";
  const step = r * 3;
  for (let px = step / 2; px < w; px += step) for (const py of [0, h]) k.beginPath(), k.arc(px, py, r, 0, 7), k.fill();
  for (let py = step / 2; py < h; py += step) for (const px of [0, w]) k.beginPath(), k.arc(px, py, r, 0, 7), k.fill();
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate(rot);
  c.shadowColor = "rgba(40,28,10,.28)";
  c.shadowBlur = w * 0.05;
  c.shadowOffsetY = w * 0.02;
  c.drawImage(s, -w / 2, -h / 2);
  c.restore();
}

function arcText(c: CanvasRenderingContext2D, text: string, r: number, center: number, bottom: boolean) {
  const chars = [...text];
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + (chars.length - 1) * r * 0.035;
  let a = center - ((bottom ? -1 : 1) * total) / r / 2;
  chars.forEach((ch, i) => {
    const half = widths[i] / 2 / r;
    a += (bottom ? -1 : 1) * half;
    c.save();
    c.rotate(a);
    c.translate(0, bottom ? r : -r);
    c.fillText(ch, 0, 0);
    c.restore();
    a += (bottom ? -1 : 1) * (half + (r * 0.035) / r);
  });
}

export interface PostmarkText {
  top: string;
  bottom: string;
  day: string;
  year: string;
}

/** The cancel that ties the two halves together: one city on each side of the ring. */
export function tieMark(aCity: string, bCity: string, date = Date.now()): PostmarkText {
  const a = aCity.trim().toLocaleUpperCase(), b = bCity.trim().toLocaleUpperCase();
  const d = new Date(date);
  return {
    top: a || "NORTH POLE POST",
    bottom: b && b !== a ? b : a ? "NORTH POLE POST" : "VERIFIED PAIR",
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase(),
    year: String(d.getFullYear()),
  };
}

/**
 * Draw the circular postmark (plus wavy cancellation lines to the right) into a fresh canvas
 * of size (r*5.6) × (r*2.4), with ink voids. Composite it with "multiply".
 */
export function postmark(r: number, t: PostmarkText, ink = POSTMARK, waves = true) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(r * (waves ? 5.6 : 2.4));
  cv.height = Math.ceil(r * 2.4);
  const c = cv.getContext("2d")!;
  c.translate(r * 1.2, r * 1.2);
  c.strokeStyle = c.fillStyle = ink;
  c.lineWidth = r * 0.06;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = r * 0.025;
  c.beginPath();
  c.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "middle";
  // Long city names shrink to keep inside their half of the ring.
  for (const [text, bottom] of [[t.top, false], [t.bottom, true]] as const) {
    let px = r * 0.2;
    c.font = `600 ${px}px ${COND}`;
    const w = c.measureText(text).width + text.length * r * 0.03;
    if (w > r * 1.9) c.font = `600 ${(px *= (r * 1.9) / w)}px ${COND}`;
    arcText(c, text, r * 0.83, 0, bottom);
  }
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(s * r * 0.83, 0, r * 0.035, 0, 7);
    c.fill();
  }
  c.font = `600 ${r * 0.3}px ${COND}`;
  c.fillText(t.day, 0, -r * 0.08);
  c.font = `500 ${r * 0.16}px ${COND}`;
  c.fillText(t.year, 0, r * 0.26);
  if (waves) {
    c.lineWidth = r * 0.05;
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * r * 0.3;
      c.beginPath();
      for (let x = r * 1.15; x <= r * 4.3; x += r * 0.05) {
        const yy = y + Math.sin((x / r) * 4.2 + i * 0.4) * r * 0.08;
        x === r * 1.15 ? c.moveTo(x, yy) : c.lineTo(x, yy);
      }
      c.stroke();
    }
  }
  // Ink voids and uneven pressure: rubber never prints perfectly.
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < (cv.width * cv.height) / 140; i++) {
    c.globalAlpha = Math.random() * 0.7;
    c.fillRect(Math.random() * cv.width, Math.random() * cv.height, Math.random() * r * 0.03 + 0.5, Math.random() * r * 0.03 + 0.5);
  }
  c.globalAlpha = 0.35;
  const g = c.createLinearGradient(0, 0, cv.width, cv.height * 0.6);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.7, "rgba(0,0,0,0.2)");
  g.addColorStop(1, "rgba(0,0,0,.9)");
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

export function wax(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2, rr = r * (1 + Math.sin(i * 2.7) * 0.06);
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(rr, 0);
  }
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#ffffff40");
  g.addColorStop(0.4, color);
  g.addColorStop(1, "#00000080");
  c.fillStyle = color;
  c.fill();
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "#00000055";
  c.lineWidth = r * 0.06;
  c.beginPath();
  c.arc(0, 0, r * 0.68, 0, 7);
  c.stroke();
  c.fillStyle = "#ffffff55";
  c.font = `600 ${r * 0.62}px ${SERIF}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("NP", 0, r * 0.04);
  c.restore();
}

export const fonts = { SERIF, SANS, MONO, COND };
