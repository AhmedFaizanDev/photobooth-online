// Dev tool: renders the link-preview card with the app's own print helpers.
// In the dev server console: (await import("/scripts/og.ts")).render() → returns a JPEG Blob.
import { airmail, CRIMSON, fonts, fontsReady, loadImage, paper, postmark, stamp, wax } from "../src/lib/paint";

export async function render() {
  await fontsReady();
  const W = 1200, H = 630;
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = cv.getContext("2d")!;

  // The lacquered counter under one warm lamp.
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#5a0c13");
  bg.addColorStop(1, "#1a0205");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const lamp = c.createRadialGradient(360, 160, 20, 360, 220, 620);
  lamp.addColorStop(0, "#ff9a7a30");
  lamp.addColorStop(1, "#0000");
  c.fillStyle = lamp;
  c.fillRect(0, 0, W, H);

  const [lovers, horn] = await Promise.all([loadImage("/stamps/plate-0.jpg"), loadImage("/stamps/plate-3.jpg")]);

  // The half-finished strip, sliding out of the envelope.
  c.save();
  c.translate(250, 120);
  c.rotate(-0.07);
  c.shadowColor = "#0008";
  c.shadowBlur = 30;
  c.shadowOffsetY = 14;
  c.fillStyle = "#f5efe3";
  c.fillRect(0, 0, 250, 330);
  c.shadowColor = "transparent";
  c.font = `400 30px ${fonts.SERIF}`;
  c.fillStyle = "#1c1a17";
  c.fillText("North Pole Post", 14, 40);
  for (let r = 0; r < 3; r++) {
    const y = 58 + r * 86;
    const glass = c.createLinearGradient(12, y, 124, y + 80);
    glass.addColorStop(0, "#4a504c");
    glass.addColorStop(1, "#1b1e1c");
    c.fillStyle = glass;
    c.fillRect(14, y, 110, 80);
    c.fillStyle = "#e3d9c5";
    c.fillRect(126, y, 110, 80); // the halves meet at the seam
  }
  c.restore();

  // Kraft envelope, airmail edged, front pocket over the strip.
  const ew = 600, eh = 360;
  const env = Object.assign(document.createElement("canvas"), { width: ew, height: eh });
  const e = env.getContext("2d")!;
  paper(e, ew, eh, "#cdb185");
  airmail(e, ew, eh, 14);
  e.strokeStyle = "#5a452833";
  e.lineWidth = 2;
  e.beginPath();
  e.moveTo(14, 14);
  e.lineTo(ew / 2, eh * 0.5);
  e.lineTo(ew - 14, 14);
  e.stroke();
  wax(e, ew / 2, eh * 0.5, 38, "#8e1f24");
  stamp(e, lovers, ew - 128, 40, 88, 0.06);
  const pm = postmark(44, { top: "NORTH POLE POST", bottom: "DISPATCH", day: "DEC 25", year: String(new Date().getFullYear()) });
  e.globalCompositeOperation = "multiply";
  e.drawImage(pm, ew - 300, 58);
  e.globalCompositeOperation = "source-over";
  e.fillStyle = CRIMSON;
  e.font = `400 44px ${fonts.SERIF}`;
  e.fillText("To you", 54, eh - 90);
  e.fillStyle = "#3a2e1e";
  e.font = `500 19px ${fonts.SANS}`;
  e.fillText("from someone far away", 56, eh - 56);
  c.save();
  c.translate(70, 250);
  c.rotate(-0.035);
  c.shadowColor = "#000a";
  c.shadowBlur = 40;
  c.shadowOffsetY = 20;
  c.drawImage(env, 0, 0);
  c.restore();

  // The invitation.
  const x = 735;
  stamp(c, horn, x, 116, 46, -0.1);
  const foil = c.createLinearGradient(x + 64, 0, x + 330, 0);
  [["#9c7434", 0], ["#f0d9a0", 0.4], ["#c9a15a", 0.6], ["#d9bd7f", 1]].forEach(([col, at]) => foil.addColorStop(at as number, col as string));
  c.fillStyle = foil;
  c.font = `600 15px ${fonts.SANS}`;
  c.letterSpacing = "5px";
  c.fillText("NORTH POLE POST", x + 66, 152);
  c.letterSpacing = "0px";
  c.fillStyle = "#f1e9dc";
  c.font = `300 84px ${fonts.SERIF}`;
  ["Half a photo", "strip is waiting", "for you."].forEach((l, i) => c.fillText(l, x - 4, 268 + i * 78));
  c.fillStyle = "#f1e9dcb0";
  c.font = `500 21px ${fonts.SANS}`;
  c.fillText("Open it. Pose beside them.", x, 500);
  c.fillText("It prints for you both.", x, 530);

  return new Promise<Blob>((r) => cv.toBlob((b) => r(b!), "image/jpeg", 0.88));
}
