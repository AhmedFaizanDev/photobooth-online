const $ = (s) => document.querySelector(s);
const icons = {
  post: '<path d="m3 9 9-6 9 6v11H3z M3 9l9 6 9-6 M3 20l6-7m12 7-6-7"/><path d="M8 8h8"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  mail: '<rect x="2" y="5" width="20" height="14" rx="1"/><path d="m2 6 10 8L22 6"/>',
  print: '<path d="M6 2h12v20H6z M8 5h8v5H8z M8 12h8v5H8z M10 19h4"/>',
  sound: '<path d="M3 10h4l5-5v14l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 10h4l5-5v14l-5-5H3z M16 9l6 6m0-6-6 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  heart: '<path d="M12 20 3 11C-1 4 8 1 12 7c4-6 13-3 9 4z"/>',
  star: '<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>',
};
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' +
  icons[n] +
  "</svg>";

const occasions = [
  "Miss you",
  "Make me laugh",
  "Christmas tradition",
  "Just because",
];
const notes = [
  "Wish you were here for this one.",
  "Please explain what’s in this box.",
  "Our Christmas photo, wherever we are.",
  "A little something for you.",
];
const prompts = [
  [
    ["Make half a heart at the center.", "Complete their heart."],
    ["Send a kiss across the frame.", "Catch their kiss."],
    ["Lean in for a shoulder rest.", "Lean your head toward theirs."],
    ["Give them your biggest smile.", "Smile back at them."],
  ],
  [
    ["Pass an imaginary heavy present.", "Try lifting their present."],
    ["Pull your most serious face.", "Try to make them laugh."],
    ["Point at something above you.", "React to what they spotted."],
    ["Make your silliest face.", "Outdo their silly face."],
  ],
  [
    ["Raise a mug toward the middle.", "Clink mugs across the frame."],
    ["Hang an imaginary ornament.", "Steady their ornament."],
    ["Offer them a Christmas cookie.", "Take a bite of their cookie."],
    ["Wave a Christmas hello.", "Wave hello back."],
  ],
  [
    ["Reach a hand toward the middle.", "Meet their hand."],
    ["Look into the next frame.", "Return their look."],
    ["Strike your signature pose.", "Mirror their pose."],
    ["Send them a smile.", "Send a smile back."],
  ],
];
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function loadImage(src) {
  return new Promise((resolve, reject) => {
    let im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}
function cover(c, im, x, y, w, h) {
  const iw = im.videoWidth || im.naturalWidth,
    ih = im.videoHeight || im.naturalHeight,
    r = Math.max(w / iw, h / ih);
  c.drawImage(im, (iw - w / r) / 2, (ih - h / r) / 2, w / r, h / r, x, y, w, h);
}
async function api(url, data) {
  const r = await fetch(
    url,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const j = await r.json();
  if (!r.ok) throw Object.assign(Error(j.error), { status: r.status });
  return j;
}
function newCanvas(w, h) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
}
function fitText(c, s, x, y, w, size, style = "Georgia") {
  c.font = size + "px " + style;
  while (size > 10 && c.measureText(s).width > w)
    c.font = --size + "px " + style;
  c.fillText(s, x, y);
}
async function wallet() {
  const cv = newCanvas(600, 900),
    c = cv.getContext("2d");
  c.fillStyle = "#f8f1df";
  c.fillRect(0, 0, 600, 900);
  c.strokeStyle = "#bca37c";
  c.strokeRect(12, 12, 576, 876);
  c.textAlign = "center";
  c.fillStyle = "#264435";
  c.font = "34px Georgia";
  c.fillText("North Pole Post", 300, 51);
  const engravings = await loadImage("/occasion-plates.jpg");
  const half = engravings.naturalWidth / 2;
  const motif = strip.occasion;
  c.save();
  c.globalCompositeOperation = "multiply";
  c.drawImage(
    engravings,
    (motif % 2) * half,
    Math.floor(motif / 2) * half,
    half,
    half,
    30,
    17,
    52,
    52,
  );
  c.restore();
  c.textAlign = "right";
  c.font = "italic 15px Georgia";
  c.fillText("Christmas", 565, 44);
  c.textAlign = "center";
  const images = await Promise.all(
    [...strip.left, ...strip.right].map(loadImage),
  );
  for (let i = 0; i < 4; i++) {
    cover(c, images[i], 27, 75 + i * 174, 270, 168);
    cover(c, images[i + 4], 303, 75 + i * 174, 270, 168);
  }
  const words = (strip.note || occasions[strip.occasion]).split(/\s+/);
  let lines = [""];
  c.font = "italic 21px Georgia";
  for (const word of words) {
    const i = lines.length - 1,
      next = (lines[i] + " " + word).trim();
    if (c.measureText(next).width > 520 && lines[i]) lines.push(word);
    else lines[i] = next;
  }
  lines
    .slice(0, 3)
    .forEach((l, i) => fitText(c, l, 300, 793 + i * 22, 526, 21, "Georgia"));
  c.fillStyle = "#823832";
  c.font = "14px Georgia";
  const date = (s) =>
    new Date(s)
      .toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
      .toUpperCase();
  function postmark(x, label, time, angle) {
    c.save();
    c.translate(x, 854);
    c.rotate(angle);
    c.strokeStyle = "#975e50";
    c.lineWidth = 1;
    c.setLineDash([3, 2]);
    c.strokeRect(-95, -18, 190, 36);
    c.setLineDash([]);
    c.strokeRect(-92, -15, 184, 30);
    c.fillStyle = "#823832";
    c.font = "10px Georgia";
    c.fillText(label, 0, -2);
    c.font = "13px Georgia";
    c.fillText(date(time), 0, 12);
    c.restore();
  }
  postmark(155, "POSTED", strip.created, -0.025);
  postmark(445, "RECEIVED", strip.completed, 0.025);
  c.fillText("✧", 300, 859);
  return cv;
}
async function download(cv, name) {
  // PNG physical dimensions are stored in pixels per metre.
  const blob = await new Promise((r) => cv.toBlob(r, "image/png")),
    src = new Uint8Array(await blob.arrayBuffer());
  const chunk = new Uint8Array(21),
    dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4);
  dv.setUint32(8, 11811);
  dv.setUint32(12, 11811);
  chunk[16] = 1;
  let crc = 0xffffffff;
  for (const byte of chunk.slice(4, 17)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  dv.setUint32(17, (crc ^ 0xffffffff) >>> 0);
  const parts = [src.slice(0, 33), chunk],
    view = new DataView(src.buffer);
  for (let pos = 33; pos < src.length;) {
    const end = pos + 12 + view.getUint32(pos);
    if (String.fromCharCode(...src.slice(pos + 4, pos + 8)) !== "pHYs")
      parts.push(src.slice(pos, end));
    pos = end;
  }
  const url = URL.createObjectURL(new Blob(parts, { type: "image/png" })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
let occasion = 0,
  note = notes[0],
  phase = "ready",
  recipient = false,
  photos = [],
  strip = null,
  id = "",
  row = 0,
  stream = null,
  run = 0,
  walletCanvas = null,
  alertText = "",
  audioContext = null;
let sound = localStorage.getItem("npp-muted") !== "1";
const plate = (i) =>
  '<span aria-hidden="true" class="plate p' + i + '"></span>';
const action = (id, label, secondary = false) =>
  '<button id="' +
  id +
  '" class="' +
  (secondary ? "secondary" : "primary") +
  '">' +
  label +
  "</button>";
const active = () => phase === "shooting" || phase === "opening";
const dialog = document.querySelector("dialog");
function modal(title, body) {
  $("#dialog-body").innerHTML =
    '<h2 id="dialog-title">' + title + "</h2>" + body;
  dialog.showModal();
}
$("#close").onclick = () => dialog.close();
$("#help").onclick = () =>
  modal(
    "How the booth works",
    "<ol><li><strong>Take your half.</strong> Choose a stamp and start your camera. The music counts you into four photos.</li><li><strong>Post the invitation.</strong> Review your poses and send the private link to your person.</li><li><strong>Keep the print.</strong> They pose beside your photos. Both of you can save the finished strip.</li></ol>",
  );
function soundLabel() {
  $("#sound").innerHTML =
    icon(sound ? "sound" : "mute") + "Sound " + (sound ? "on" : "off");
  $("#sound").setAttribute("aria-pressed", sound);
}
$("#sound").onclick = () => {
  sound = !sound;
  localStorage.setItem("npp-muted", sound ? "0" : "1");
  if (sound) unlock();
  else audioContext?.suspend();
  $(".vinyl")?.classList.toggle("playing", sound && phase === "shooting");
  soundLabel();
};
soundLabel();
function unlock() {
  if (!sound) return;
  try {
    audioContext ??= new AudioContext();
    audioContext.resume().catch(() => {});
  } catch {}
}
function tone(hz, time, duration, volume) {
  if (!sound || !audioContext) return;
  const o = audioContext.createOscillator(),
    g = audioContext.createGain();
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(volume, time + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  o.connect(g).connect(audioContext.destination);
  o.start(time);
  o.stop(time + duration);
}
function beat(r, b) {
  if (!sound || !audioContext) return;
  const melody = [
      [392, 494, 587, 494],
      [523, 659, 784, 659],
      [440, 523, 659, 587],
      [494, 440, 392, 392],
    ][r],
    root = [196, 131, 147, 196][r],
    t = audioContext.currentTime;
  tone(melody[b], t, 0.65, 0.13);
  tone(root * (b % 2 ? 1.5 : 1), t, 0.88, 0.07);
  tone(root * 2.5, t + 0.25, 0.26, 0.035);
  tone(melody[b] * 2, t + 0.5, 0.3, 0.025);
}
function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
function titleForPhase() {
  if (phase === "ready")
    return recipient
      ? ["Your half", "is waiting."]
      : ["Four poses.", "One song.", "Two places."];
  if (phase === "opening") return ["Opening", "the lens."];
  if (phase === "shooting") return ["Four poses.", "One song.", "Two places."];
  if (phase === "review") return ["Your half", "is ready."];
  if (phase === "sent") return ["Signed and", "ready to send."];
  if (phase === "done") return ["Together,", "in print."];
  return ["Opening", "your post."];
}
function story() {
  const titles = titleForPhase(),
    headline = titles
      .map((s, i) => (i === titles.length - 1 ? "<em>" + s + "</em>" : s))
      .join("<br>");
  let body = "",
    buttons = "";
  switch (phase) {
    case "ready":
      body = recipient
        ? "Your person left four photos for you. Look over their poses, then take your place on the right."
        : "A Christmas photo strip for two. Take your half, then send it to someone dear to finish from wherever they are.";
      buttons =
        action(
          "start",
          icon("camera") +
            (recipient ? "Take my half" : "Start the booth") +
            "<span>→</span>",
        ) + '<p class="aside-note">No account or live call needed.</p>';
      break;
    case "opening":
      body = "Allow camera access to begin your four-pose session.";
      break;
    case "shooting":
      body = "Follow the count. The shutter releases on the beat.";
      break;
    case "review":
      body =
        "Select a photograph in your column to retake it, or keep these four poses.";
      buttons = action(
        "send",
        recipient ? "Print our strip" : "Create invitation",
      );
      break;
    case "sent":
      body =
        "Send the private invitation to your person. Return here to collect your finished print.";
      buttons =
        '<label for="url">Private invitation</label><input id="url" readonly value="' +
        location.origin +
        "/#post/" +
        id +
        '">' +
        action("copy", "Copy invitation") +
        action("refresh", "Check for their half", true);
      break;
    case "done":
      body =
        "One print, from two places. Slip it into your wallet or print a copy for each of you.";
      buttons =
        action("save", "Save wallet strip") +
        action("sheet", "Save 4 × 6 print sheet", true);
      break;
  }
  $("#story").innerHTML =
    '<div class="eyebrow"><i></i> Christmas photo booth</div><h1 class="' +
    (phase === "shooting" ? "pose-title" : "") +
    '">' +
    headline +
    '</h1><p class="intro">' +
    body +
    '</p><div class="controls">' +
    buttons +
    '</div><p class="error" role="status">' +
    esc(alertText) +
    "</p>";
  if (phase === "ready") $("#start").onclick = () => begin();
  if (phase === "review") $("#send").onclick = send;
  if (phase === "sent") {
    $("#copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("#url").value);
        message("Invitation copied.");
      } catch {
        $("#url").select();
        message("Copy the selected invitation link.");
      }
    };
    $("#refresh").onclick = refresh;
  }
  if (phase === "done") bindDownloads();
}
function message(s) {
  alertText = s;
  $(".error").textContent = s;
}
function cell(r, c) {
  let mine = c === Number(recipient),
    src = mine ? photos[r] : strip?.left?.[r];
  if (!mine && !recipient) src = null;
  const live = phase === "shooting" && mine && row === r;
  const cls =
    "cell " +
    (mine ? "mine" : "theirs") +
    (live ? " live" : "") +
    (src ? " filled" : "");
  let content = live
    ? '<video muted playsinline autoplay></video><b id="count"></b>'
    : src
      ? '<img alt="Pose ' + (r + 1) + '" src="' + src + '">'
      : mine
        ? '<span class="cross">+</span>'
        : '<span class="ghost-cross">+</span>';
  if (phase === "review" && mine)
    return (
      '<button class="' +
      cls +
      '" data-retake="' +
      r +
      '" aria-label="Retake pose ' +
      (r + 1) +
      '">' +
      content +
      '<span class="retake">Retake</span></button>'
    );
  return '<div class="' + cls + '">' + content + "</div>";
}
function stage() {
  if (phase === "done") {
    $("#stage").innerHTML =
      '<div class="print-slot"><img class="final-print" src="' +
      walletCanvas.toDataURL() +
      '" alt="Your completed wallet photo strip"></div>';
    return;
  }
  $("#stage").innerHTML =
    '<div class="strip"><div class="strip-head"><div><span class="micro">Photographic post</span><strong>North Pole Post</strong></div>' +
    plate(occasion) +
    '</div><div class="column-labels"><span>' +
    (recipient ? "Their half" : "Your half") +
    "</span><span>" +
    (recipient ? "Your half" : "Their half") +
    '</span></div><div class="cells">' +
    [0, 1, 2, 3].map((r) => cell(r, 0) + cell(r, 1)).join("") +
    '</div><div class="strip-foot"><span>Christmas Edition</span><b>✧</b><span>2 × 3 in.</span></div></div>';
  document
    .querySelectorAll("[data-retake]")
    .forEach((b) => (b.onclick = () => begin(Number(b.dataset.retake))));
}
function desk() {
  if (phase === "shooting") {
    $("#desk").innerHTML =
      '<div class="eyebrow"><i></i> Pose 0' +
      (row + 1) +
      ' / 04</div><h2 class="prompt">' +
      prompts[occasion][row][recipient ? 1 : 0] +
      '</h2><div class="record-card"><div class="vinyl ' +
      (sound ? "playing" : "") +
      '" aria-hidden="true"><i></i></div><div><strong>December Waltz</strong><small>Original booth score</small></div></div>';
    return;
  }
  const editable = phase === "ready" && !recipient;
  const stamps = occasions
    .map(
      (s, i) =>
        '<button class="stamp-button" aria-label="' +
        s +
        '" title="' +
        s +
        '" aria-pressed="' +
        (i === occasion) +
        '" data-choice="' +
        i +
        '" ' +
        (editable ? "" : "disabled") +
        ">" +
        plate(i) +
        "</button>",
    )
    .join("");
  $("#desk").innerHTML =
    '<div class="desk-title"><i></i><h2>Session details</h2></div><div class="setting"><div class="micro">Soundtrack</div><div class="record-card"><div class="vinyl ' +
    (phase === "shooting" && sound ? "playing" : "") +
    '" aria-hidden="true"><i></i></div><div><strong>December Waltz</strong><small>Original booth score</small></div></div></div><div class="setting"><div class="setting-heading"><span class="micro">Occasion stamp</span><em>' +
    occasions[occasion] +
    '</em></div><div class="stamp-list">' +
    stamps +
    '</div></div><div class="setting message-setting"><div class="setting-heading"><span class="micro">Postscript</span>' +
    (editable ? '<button id="edit">Edit note</button>' : "") +
    "</div><blockquote>" +
    esc(note || "An unwritten note") +
    "</blockquote></div>";
  document.querySelectorAll("[data-choice]").forEach(
    (b) =>
      (b.onclick = () => {
        const previous = occasion;
        occasion = Number(b.dataset.choice);
        if (note === notes[previous]) note = notes[occasion];
        render();
        document.querySelector('[data-choice="' + occasion + '"]').focus();
      }),
  );
  if (editable)
    $("#edit").onclick = () => {
      modal(
        "Your postscript",
        '<label for="note">A line to keep with the photographs</label><textarea id="note" maxlength="100" rows="3">' +
          esc(note) +
          "</textarea>" +
          action("keep", "Save note"),
      );
      $("#keep").onclick = () => {
        note = $("#note").value.trim();
        dialog.close();
        desk();
        $("#edit").focus();
      };
    };
}
function render() {
  story();
  stage();
  desk();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function begin(single = null) {
  if (active()) return;
  unlock();
  const token = ++run,
    previous = phase;
  phase = "opening";
  alertText = "";
  render();
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 960 } },
      audio: false,
    });
    if (run !== token) {
      s.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = s;
    for (const index of single === null ? [0, 1, 2, 3] : [single]) {
      row = index;
      phase = "shooting";
      render();
      const video = $("video");
      video.srcObject = stream;
      await video.play();
      for (let b = 0; b < 4; b++) {
        if (token !== run) return;
        $("#count").textContent = b === 0 ? "" : 4 - b;
        $("#announce").textContent =
          b === 0 ? prompts[occasion][row][recipient ? 1 : 0] : String(4 - b);
        beat(row, b);
        await sleep(750);
      }
      if (token !== run) return;
      const cv = newCanvas(720, 540),
        c = cv.getContext("2d");
      c.translate(720, 0);
      c.scale(-1, 1);
      cover(c, video, 0, 0, 720, 540);
      photos[row] = cv.toDataURL("image/jpeg", 0.84);
      $(".live").classList.add("flash");
      await sleep(130);
      if (token !== run) return;
    }
    stop();
    phase = "review";
    render();
  } catch (e) {
    if (token !== run) return;
    stop();
    phase = previous;
    render();
    message(
      "Camera unavailable. Allow camera access and try again, or choose photos.",
    );
    const fallback = document.createElement("button");
    fallback.className = "secondary";
    fallback.textContent =
      single === null ? "Choose four photos" : "Replace this photo";
    $(".controls").append(fallback);
    fallback.onclick = () => upload(single);
  }
}
function upload(single) {
  const input = $("#files");
  input.value = "";
  input.multiple = single === null;
  input.onchange = async () => {
    if (input.files.length !== (single === null ? 4 : 1)) {
      message(
        single === null ? "Select exactly four photos." : "Select one photo.",
      );
      return;
    }
    try {
      const images = await Promise.all(
        [...input.files].map(async (file) => {
          const url = URL.createObjectURL(file);
          try {
            const im = await loadImage(url),
              cv = newCanvas(720, 540);
            cover(cv.getContext("2d"), im, 0, 0, 720, 540);
            return cv.toDataURL("image/jpeg", 0.84);
          } finally {
            URL.revokeObjectURL(url);
          }
        }),
      );
      if (single === null) photos = images;
      else photos[single] = images[0];
      phase = "review";
      alertText = "";
      render();
    } catch {
      message("Choose images that your browser can open.");
    }
  };
  input.click();
}
async function send() {
  const b = $("#send");
  b.disabled = true;
  try {
    if (recipient) {
      await api("/api/strips/" + id, { photos });
      await refresh();
    } else {
      const r = await api("/api/strips", { photos, occasion, note });
      id = r.id;
      history.replaceState(null, "", "/#sent/" + id);
      phase = "sent";
      render();
    }
  } catch (e) {
    if (e.status === 409) {
      await refresh();
      return;
    }
    message(e.message);
    b.disabled = false;
  }
}
async function refresh() {
  try {
    strip = await api("/api/strips/" + id);
    if (strip.right) {
      walletCanvas = await wallet();
      phase = "done";
      alertText = "";
      render();
    } else message("Still waiting for their four poses.");
  } catch (e) {
    message(e.message);
    if ($("#send")) $("#send").disabled = false;
  }
}
function bindDownloads() {
  const cv = walletCanvas;
  $("#save").onclick = () => download(cv, "North Pole Post — wallet strip.png");
  $("#sheet").onclick = () => {
    const sheet = newCanvas(1800, 1200),
      c = sheet.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 1800, 1200);
    for (let x of [270, 930]) {
      c.drawImage(cv, x, 150);
      c.strokeStyle = "#777";
      for (let dx of [0, 600])
        for (let dy of [0, 900]) {
          const a = x + dx,
            b = 150 + dy,
            s = dx ? 1 : -1,
            t = dy ? 1 : -1;
          c.beginPath();
          c.moveTo(a + 4 * s, b);
          c.lineTo(a + 20 * s, b);
          c.moveTo(a, b + 4 * t);
          c.lineTo(a, b + 20 * t);
          c.stroke();
        }
    }
    download(sheet, "North Pole Post — 4x6 print sheet.png");
  };
}
async function route() {
  const token = ++run;
  stop();
  phase = "ready";
  photos = [];
  strip = null;
  recipient = false;
  occasion = 0;
  note = notes[0];
  alertText = "";
  const m = location.hash.match(/^#(post|sent)\/([a-f0-9]{48})$/);
  if (!m) {
    render();
    return;
  }
  phase = "loading";
  render();
  id = m[2];
  try {
    const data = await api("/api/strips/" + id);
    if (token !== run) return;
    strip = data;
    occasion = data.occasion;
    note = data.note;
    if (data.right) {
      walletCanvas = await wallet();
      phase = "done";
    } else if (m[1] === "sent") {
      photos = data.left;
      phase = "sent";
    } else {
      recipient = true;
      phase = "ready";
    }
    render();
  } catch (e) {
    message(e.message);
    $(".controls").innerHTML = action("retry", "Try again");
    $("#retry").onclick = route;
  }
}
window.addEventListener("pagehide", () => {
  run++;
  stop();
});
window.addEventListener("hashchange", route);
route();
