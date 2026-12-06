// Keepsake exports, composed at print resolution.
//   Full Strip   4×6 in  @ 600 dpi  2400×3600
//   Wallet Print CR80    @ 600 dpi  1275×2025 (wallets, clear phone cases)
//   Story card   9:16                1080×1920
import { cover, fonts, fontsReady, loadImage, paper, postmark, stamp, tieMark } from "./paint";
import { tierById, type TierId } from "./tiers";

export interface Keepsake {
  id: string;
  tier: TierId;
  left: string[];
  right: string[];
  aName: string;
  aCity: string;
  bName: string;
  bCity: string;
  /** When the first half was posted, and when the second half finished it. */
  posted: number;
  date: number;
}

/**
 * Frame stock. Photos are black and white, so the frame carries all the colour.
 * Dark stocks are finished with a gilt hairline and a foil wordmark.
 * `ground` is the story card's backdrop, `onGround` its type, `far` the colour of the far city.
 */
export const FRAMES = {
  lacquer: { name: "Lacquer", paper: "#4a0a10", ink: "#f3e6d3", soft: "#d4ad7c", gilt: true, ground: "#efe7da", onGround: "#2a0407", far: "#8c1820" },
  ivory: { name: "Ivory", paper: "#f3eee4", ink: "#17140f", soft: "#6f6758", gilt: false, ground: "#3d070c", onGround: "#f1e9dc", far: "foil" },
  midnight: { name: "Midnight", paper: "#131a2b", ink: "#f2ede4", soft: "#b5b9c6", gilt: true, ground: "#efe7da", onGround: "#131a2b", far: "#8c1820" },
  noir: { name: "Noir", paper: "#121010", ink: "#f2ece0", soft: "#c9b48e", gilt: true, ground: "#3d070c", onGround: "#f1e9dc", far: "foil" },
} as const;
export type FrameId = keyof typeof FRAMES;

const { SERIF, SANS, COND } = fonts;
const who = (name: string, fallback: string) => name.trim() || fallback;
const shortDate = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** How long the strip spent half-finished, said the way a person would. */
export function transit(from: number, to: number) {
  const h = (to - from) / 3_600_000;
  if (!(h >= 0)) return "";
  if (h < 1) return "Finished within the hour";
  if (h < 20) return h < 1.5 ? "An hour in the post" : `${Math.round(h)} hours in the post`;
  const d = Math.round(h / 24);
  return d === 1 ? "A day in the post" : `${WORDS[d] ?? d} days in the post`;
}

/** Each half's place: the city if they gave one, else their name. */
const place = (city: string, name: string, fallback: string) => (city.trim() || name.trim() || fallback).toLocaleUpperCase();

async function assets(k: Keepsake) {
  await fontsReady();
  const t = tierById(k.tier);
  const [art, ...photos] = await Promise.all([loadImage(`/stamps/plate-${t.plate}.jpg`), ...k.left.map(loadImage), ...k.right.map(loadImage)]);
  return { t, art, left: photos.slice(0, 4), right: photos.slice(4) };
}

function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!] as const;
}

/** Shrink a line of type until it fits. */
function fit(c: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, max: number) {
  c.font = font(px);
  while (c.measureText(text).width > max && px > 10) c.font = font((px *= 0.94));
}

/** Film-edge printing: a frame number, a pointer, and the place, run along the margin. */
function edge(c: CanvasRenderingContext2D, num: string, where: string, x: number, y: number, rot: number, px: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `500 ${px}px ${COND}`;
  c.letterSpacing = `${px * 0.16}px`;
  c.textBaseline = "middle";
  c.textAlign = "left";
  const gap = px * 0.7, tri = px * 0.42;
  const a = c.measureText(num).width, b = c.measureText(where).width;
  let at = -(a + gap * 2 + tri + b) / 2;
  c.fillText(num, at, 0);
  at += a + gap;
  c.beginPath();
  c.moveTo(at, -tri * 0.6);
  c.lineTo(at + tri, 0);
  c.lineTo(at, tri * 0.6);
  c.fill();
  c.fillText(where, at + tri + gap, 0);
  c.restore();
}

/** Gold foil across a span: a gradient with a hot highlight, like leaf catching a lamp. */
function foil(c: CanvasRenderingContext2D, x0: number, x1: number) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  [["#9c7434", 0], ["#f0d9a0", 0.36], ["#c9a15a", 0.52], ["#8a6428", 0.78], ["#d9bd7f", 1]].forEach(([col, at]) => g.addColorStop(at as number, col as string));
  return g;
}

/**
 * One layout for every print size, drawn in units of a 2400px-wide 4×6 card.
 * The two halves meet edge to edge, so every row reads as one picture taken in two places.
 * Each half carries its own film-edge printing in the margin, and in the footer a single
 * postmark naming both cities ties them together across the seam, with a name on either side.
 */
async function card(k: Keepsake, W: number, H: number, frame: FrameId) {
  const f = FRAMES[frame];
  const ivory = frame === "ivory";
  const { t, art, left, right } = await assets(k);
  const [cv, c] = canvas(W, H);
  const u = W / 2400, Hu = H / u;
  paper(c, W, H, f.paper);
  c.scale(u, u); // everything below is in card units

  // A gilt hairline set in from the edge, on the dark stocks.
  if (f.gilt) {
    c.strokeStyle = foil(c, 0, 2400);
    c.globalAlpha = 0.85;
    c.lineWidth = 3;
    c.strokeRect(58, 58, 2400 - 116, Hu - 116);
    c.lineWidth = 1.5;
    c.globalAlpha = 0.45;
    c.strokeRect(74, 74, 2400 - 148, Hu - 148);
    c.globalAlpha = 1;
  }

  // Header: the wordmark, foiled on dark stock, and the class of post in spaced capitals.
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = `400 124px ${SERIF}`;
  c.fillStyle = f.gilt ? foil(c, 760, 1640) : f.ink;
  c.fillText("North Pole Post", 1200, 204);
  c.fillStyle = f.soft;
  c.font = `600 28px ${SANS}`;
  c.letterSpacing = "8px";
  c.fillText(t.name.toLocaleUpperCase(), 1204, 260);
  c.letterSpacing = "0px";

  // Photographs, joined at the seam
  const cw = 880, ch = 660, seam = 6, gap = 24;
  const x0 = (2400 - (cw * 2 + seam)) / 2, y0 = 316;
  for (let r = 0; r < 4; r++)
    [left[r], right[r]].forEach((im, col) => {
      c.save();
      if (ivory) c.globalCompositeOperation = "multiply"; // prints take on warm stock
      cover(c, im, x0 + col * (cw + seam), y0 + r * (ch + gap), cw, ch);
      c.restore();
    });
  const yg = y0 + ch * 4 + gap * 3;

  // Registration ticks where the halves were joined
  c.strokeStyle = f.soft;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(1200, y0 - 40);
  c.lineTo(1200, y0 - 14);
  c.moveTo(1200, yg + 14);
  c.lineTo(1200, yg + 40);
  c.stroke();

  // Edge printing, mirrored: the left half reads up, the right half reads down.
  const A = place(k.aCity, k.aName, "HERE"), B = place(k.bCity, k.bName, "THERE");
  c.fillStyle = f.soft;
  c.globalAlpha = 0.75;
  for (let r = 0; r < 4; r++) {
    const cy = y0 + r * (ch + gap) + ch / 2;
    edge(c, String(r + 1), A, x0 - 70, cy, -Math.PI / 2, 32);
    edge(c, `${r + 1}A`, B, 2400 - x0 + 70, cy, Math.PI / 2, 32);
  }
  c.globalAlpha = 1;
  c.letterSpacing = "0px";

  // Footer: two names set large, the stamp between them tied by one postmark.
  const room = Hu - yg - (f.gilt ? 74 : 0);
  const base = yg + room * 0.43;
  stamp(c, art, 1200 - 70, base - 152, 140, 0.05);
  const pr = 112;
  const pm = postmark(pr * u, tieMark(k.aCity, k.bCity, k.date), ivory ? "#7a1b22" : f.ink, false);
  c.save();
  c.globalAlpha = ivory ? 0.9 : 0.7;
  if (ivory) c.globalCompositeOperation = "multiply";
  c.translate(1200 + 44, base - 40);
  c.rotate(-0.22);
  c.drawImage(pm, -pr * 1.2, -pr * 1.2, pr * 2.4, pr * 2.4);
  c.restore();

  const span = 1200 - 170 - x0;
  const name = (px: number) => `300 ${px}px ${SERIF}`;
  c.fillStyle = f.ink;
  c.textAlign = "right";
  fit(c, who(k.aName, "You"), name, 220, span);
  c.fillText(who(k.aName, "You"), 1200 - 170, base);
  c.textAlign = "left";
  fit(c, who(k.bName, "them"), name, 220, span);
  c.fillText(who(k.bName, "them"), 1200 + 170, base);

  c.fillStyle = f.soft;
  c.letterSpacing = "6px";
  const sub = (city: string, t: number) => (city.trim() ? `${city.trim()} · ${shortDate(t)}` : shortDate(t)).toLocaleUpperCase();
  const small = (px: number) => `600 ${px}px ${SANS}`;
  c.textAlign = "right";
  fit(c, sub(k.aCity, k.posted), small, 28, span);
  c.fillText(sub(k.aCity, k.posted), 1200 - 172, base + 74);
  c.textAlign = "left";
  fit(c, sub(k.bCity, k.date), small, 28, span);
  c.fillText(sub(k.bCity, k.date), 1200 + 176, base + 74);
  c.letterSpacing = "0px";

  c.textAlign = "center";
  c.fillStyle = f.ink;
  c.font = `400 50px ${SERIF}`;
  c.fillText(transit(k.posted, k.date), 1200, yg + room * 0.8);
  c.fillStyle = f.soft;
  c.font = `500 24px ${SANS}`;
  c.letterSpacing = "6px";
  c.fillText(`NO. ${k.id}`, 1203, yg + room * 0.8 + 56);
  c.letterSpacing = "0px";
  return cv;
}

export const composeStrip = (k: Keepsake, frame: FrameId = "ivory") => card(k, 2400, 3600, frame);
export const composeWallet = (k: Keepsake, frame: FrameId = "ivory") => card(k, 1275, 2025, frame);

/**
 * The story card, set like the front page: the two places enormous, one above the print and one below,
 * the print standing between them in a fall of window light. The type sits inside the band
 * Instagram leaves clear between its top bar (~250px) and reply bar (~300px).
 */
export async function composeStory(strip: HTMLCanvasElement, k: Keepsake, frame: FrameId = "lacquer") {
  await fontsReady();
  const f = FRAMES[frame];
  const dark = f.ground !== "#efe7da";
  const [cv, c] = canvas(1080, 1920);
  paper(c, 1080, 1920, f.ground);
  // Lamp light from above, falling off into the corners.
  const lamp = c.createRadialGradient(540, 700, 60, 540, 900, 1250);
  lamp.addColorStop(0, dark ? "rgba(170,40,48,.55)" : "rgba(255,252,244,.6)");
  lamp.addColorStop(1, dark ? "rgba(10,0,2,.55)" : "rgba(90,60,30,.18)");
  c.fillStyle = lamp;
  c.fillRect(0, 0, 1080, 1920);

  const same = k.aCity.trim() && k.aCity.trim().toLowerCase() === k.bCity.trim().toLowerCase();
  const p = same ? "Both in" : k.aCity.trim() || who(k.aName, "Here");
  const q = same ? k.aCity.trim() : k.bCity.trim() || who(k.bName, "There");
  const big = (px: number) => `300 ${px}px ${SERIF}`;
  c.textBaseline = "alphabetic";

  // Small capitals: the wordmark and the two dates.
  c.font = `600 22px ${SANS}`;
  c.letterSpacing = "7px";
  c.fillStyle = dark ? foil(c, 380, 700) : f.onGround;
  c.textAlign = "center";
  c.fillText("NORTH POLE POST", 544, 168);
  c.fillStyle = f.onGround;
  c.globalAlpha = 0.6;
  c.textAlign = "left";
  c.fillText(`POSTED ${shortDate(k.posted).toLocaleUpperCase()}`, 66, 284);
  c.textAlign = "right";
  c.fillText(`PRINTED ${shortDate(k.date).toLocaleUpperCase()}`, 1018, 1668);
  c.globalAlpha = 1;
  c.letterSpacing = "0px";

  // The near city above the print, the far one below, both running under its edges.
  c.textAlign = "left";
  fit(c, p, big, 236, 960);
  c.fillStyle = f.onGround;
  c.fillText(p, 56, 548);
  c.textAlign = "right";
  fit(c, q, big, 236, 960);
  const qw = c.measureText(q).width;
  c.fillStyle = f.far === "foil" ? foil(c, 1024 - qw, 1024) : f.far;
  c.fillText(q, 1024, 1612);

  // The print, with a contact shadow under a long soft one.
  const h = 960, w = h * (strip.width / strip.height);
  c.save();
  c.translate(540, 1002);
  c.rotate(-0.03);
  c.shadowColor = "rgba(0,0,0,.42)";
  c.shadowBlur = 90;
  c.shadowOffsetY = 50;
  c.drawImage(strip, -w / 2, -h / 2, w, h);
  c.shadowColor = "rgba(0,0,0,.35)";
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  c.drawImage(strip, -w / 2, -h / 2, w, h);
  c.restore();

  // Window light: three soft bars falling across everything at an angle.
  c.save();
  c.globalCompositeOperation = "soft-light";
  c.translate(540, 960);
  c.rotate(-0.52);
  for (const [x, bw] of [[-420, 150], [-170, 230], [140, 120]]) {
    const g = c.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, "rgba(255,244,220,0)");
    g.addColorStop(0.5, "rgba(255,244,220,.55)");
    g.addColorStop(1, "rgba(255,244,220,0)");
    c.fillStyle = g;
    c.fillRect(x, -1400, bw, 2800);
  }
  c.restore();
  return cv;
}

export async function toFile(cv: HTMLCanvasElement, name: string, dpi = 600) {
  const blob = await new Promise<Blob>((r, j) => cv.toBlob((b) => (b ? r(b) : j(new Error("export failed"))), "image/jpeg", 0.93));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(6, 10)) === "JFIF") {
    bytes[13] = 1; // units: dots per inch
    bytes[14] = dpi >> 8;
    bytes[15] = dpi & 255;
    bytes[16] = dpi >> 8;
    bytes[17] = dpi & 255;
  }
  return new File([bytes], name, { type: "image/jpeg" });
}

export async function save(file: File) {
  const nav = navigator as Navigator & { canShare?(d: ShareData): boolean };
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "North Pole Post" });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
