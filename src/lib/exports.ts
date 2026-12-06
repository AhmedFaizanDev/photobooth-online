// Keepsake exports, composed at print resolution.
//   Full Strip   4×6 in  @ 600 dpi  2400×3600
//   Wallet Print CR80    @ 600 dpi  1275×2025 (wallets, clear phone cases)
//   Story card   9:16                1080×1920
import { airmail, cover, fonts, fontsReady, INK, loadImage, paper, postmark, stamp, CRIMSON } from "./paint";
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
  date: number;
}

const { SERIF, MONO, COND } = fonts;
const upper = (s: string) => s.toLocaleUpperCase();
const dateLine = (t: number) =>
  upper(new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
const who = (name: string, fallback: string) => name.trim() || fallback;

async function assets(k: Keepsake) {
  await fontsReady();
  const t = tierById(k.tier);
  const [art, ...photos] = await Promise.all([loadImage(`/stamps/plate-${t.plate}.jpg`), ...k.left.map(loadImage), ...k.right.map(loadImage)]);
  return { t, art, left: photos.slice(0, 4), right: photos.slice(4) };
}

function mark(k: Keepsake, r: number) {
  return postmark(r, { top: "NORTH POLE POST", bottom: "VERIFIED PAIR", day: "DEC 25", year: String(new Date(k.date).getFullYear()) });
}

function grid(c: CanvasRenderingContext2D, left: HTMLImageElement[], right: HTMLImageElement[], x0: number, y0: number, cw: number, gap: number) {
  const ch = cw * 0.75;
  for (let r = 0; r < 4; r++) {
    [left[r], right[r]].forEach((im, col) => {
      const x = x0 + col * (cw + gap), y = y0 + r * (ch + gap);
      c.save();
      c.globalCompositeOperation = "multiply"; // photographs take on the stock, like real prints
      cover(c, im, x, y, cw, ch);
      c.restore();
      c.strokeStyle = "rgba(28,26,23,.25)";
      c.lineWidth = Math.max(1, cw * 0.002);
      c.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
    });
  }
  return { w: cw * 2 + gap, h: ch * 4 + gap * 3 };
}

function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!] as const;
}

export async function composeStrip(k: Keepsake) {
  const { t, art, left, right } = await assets(k);
  const [cv, c] = canvas(2400, 3600);
  paper(c, 2400, 3600);
  airmail(c, 2400, 3600, 56);

  c.fillStyle = INK;
  c.textBaseline = "alphabetic";
  c.font = `600 132px ${SERIF}`;
  c.fillText("North Pole Post", 262, 250);
  c.font = `400 34px ${MONO}`;
  c.fillStyle = "#4b463d";
  c.fillText(`PHOTOGRAPHIC CORRESPONDENCE · No. ${k.id}`, 266, 312);
  stamp(c, art, 1960, 110, 178, 0.06);

  const g = grid(c, left, right, 262, 370, 920, 36);
  const pm = mark(k, 170);
  c.save();
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 0.9;
  c.translate(1200, 370 + g.h);
  c.rotate(-0.14);
  c.drawImage(pm, -170 * 1.2, -170 * 1.2);
  c.restore();

  const fy = 370 + g.h + 110;
  c.font = `600 30px ${COND}`;
  c.fillStyle = CRIMSON;
  c.letterSpacing = "6px";
  c.fillText("FROM", 262, fy);
  c.textAlign = "right";
  c.fillText("TO", 2138, fy);
  c.letterSpacing = "0px";
  c.fillStyle = INK;
  c.font = `italic 400 60px ${SERIF}`;
  c.textAlign = "left";
  c.fillText(who(k.aName, "Sender"), 262, fy + 70);
  c.textAlign = "right";
  c.fillText(who(k.bName, "Recipient"), 2138, fy + 70);
  c.font = `400 32px ${MONO}`;
  c.fillStyle = "#4b463d";
  c.textAlign = "left";
  c.fillText(upper(k.aCity || ""), 262, fy + 118);
  c.textAlign = "right";
  c.fillText(upper(k.bCity || ""), 2138, fy + 118);
  c.textAlign = "center";
  c.fillText(`${upper(t.name)} · ${dateLine(k.date)}`, 1200, fy + 118);
  return cv;
}

export async function composeWallet(k: Keepsake) {
  const { t, art, left, right } = await assets(k);
  const [cv, c] = canvas(1275, 2025);
  paper(c, 1275, 2025);
  airmail(c, 1275, 2025, 28);

  c.fillStyle = INK;
  c.font = `600 70px ${SERIF}`;
  c.fillText("North Pole Post", 158, 160);
  c.font = `400 22px ${MONO}`;
  c.fillStyle = "#4b463d";
  c.fillText(`WALLET PRINT · No. ${k.id}`, 161, 202);
  stamp(c, art, 1009, 70, 108, 0.07);

  const g = grid(c, left, right, 158.5, 250, 470, 18);
  const pm = mark(k, 92);
  c.save();
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 0.9;
  c.translate(637, 250 + g.h + 6);
  c.rotate(-0.12);
  c.drawImage(pm, -92 * 1.2, -92 * 1.2);
  c.restore();

  const fy = 250 + g.h + 70;
  const label = (x: number, align: CanvasTextAlign, tag: string, name: string, city: string) => {
    c.textAlign = align;
    c.font = `600 20px ${COND}`;
    c.fillStyle = CRIMSON;
    c.letterSpacing = "4px";
    c.fillText(tag, x, fy);
    c.letterSpacing = "0px";
    c.font = `italic 400 40px ${SERIF}`;
    c.fillStyle = INK;
    c.fillText(name, x, fy + 46);
    c.font = `400 21px ${MONO}`;
    c.fillStyle = "#4b463d";
    c.fillText(upper(city), x, fy + 78);
  };
  label(158, "left", "FROM", who(k.aName, "Sender"), k.aCity);
  label(1117, "right", "TO", who(k.bName, "Recipient"), k.bCity);
  c.textAlign = "center";
  c.font = `400 20px ${MONO}`;
  c.fillStyle = "#4b463d";
  c.fillText(dateLine(k.date), 637, fy + 118);
  c.font = `500 17px ${COND}`;
  c.letterSpacing = "3px";
  c.fillText(upper(t.name), 637, fy + 146);
  return cv;
}

export async function composeStory(strip: HTMLCanvasElement, k: Keepsake) {
  await fontsReady();
  const [cv, c] = canvas(1080, 1920);
  const bg = c.createRadialGradient(540, 700, 100, 540, 900, 1200);
  bg.addColorStop(0, "#24493a");
  bg.addColorStop(1, "#0d1f17");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 1920);
  c.textAlign = "center";
  c.fillStyle = "#efe6d4";
  c.font = `400 30px ${MONO}`;
  c.letterSpacing = "6px";
  c.fillText("NORTH POLE POST", 540, 150);
  c.letterSpacing = "0px";
  c.font = `italic 400 70px ${SERIF}`;
  c.fillText(`${who(k.aCity, "Here")} to ${who(k.bCity, "there")}`, 540, 245);
  const h = 1440, w = h * (2 / 3);
  c.save();
  c.translate(540, 300 + h / 2);
  c.rotate(-0.018);
  c.shadowColor = "rgba(0,0,0,.55)";
  c.shadowBlur = 60;
  c.shadowOffsetY = 30;
  c.drawImage(strip, -w / 2, -h / 2, w, h);
  c.restore();
  c.font = `400 26px ${MONO}`;
  c.fillStyle = "#cfc4ad";
  c.fillText("TWO CITIES · ONE STRIP · SEALED BY CHRISTMAS", 540, 1840);
  return cv;
}

/** Encode as JPEG and stamp the JFIF header with 600 dpi so print shops size it correctly. */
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
