// The whole booth as one state machine. Components read from `booth` and call its verbs.
import { api, ApiError, blobFrom, dispatches, guessCity, type Room } from "./api";
import { sfx, stopPreview, unlock } from "./audio";
import { type Camera, type CameraError, inAppBrowser, openCamera } from "./camera";
import { clock } from "./clock.svelte";
import { composeStory, composeStrip, composeWallet, type FrameId, type Keepsake } from "./exports";
import { develop } from "./mono";
import { runSession, type Session } from "./session";
import { SONGS } from "./songs";
import { tierById, type TierId } from "./tiers";

export type Phase =
  | "boot" | "landing" | "arrival" | "booth" | "review" | "sealing" | "sent"
  | "stamping" | "printing" | "done" | "missing";
export type Format = "strip" | "wallet" | "story";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const empty = () => [null, null, null, null] as (string | null)[];

class Booth {
  phase = $state<Phase>("boot");
  role = $state<"a" | "b">("a");
  tierId = $state<TierId>("lovers");
  tier = $derived(tierById(this.tierId));
  song = $derived(SONGS[tierById(this.tierId).song]);

  aName = $state("");
  aCity = $state(guessCity());
  toName = $state("");
  note = $state("");
  bName = $state("");
  bCity = $state(guessCity());

  room = $state<Room | null>(null);
  id = $state("");
  token = "";
  mine = $state(empty());
  private blobs: (Blob | null)[] = [null, null, null, null];

  // booth
  camera = $state.raw<Camera | null>(null);
  camStatus = $state<"off" | "asking" | "live">("off");
  camError = $state<CameraError | null>(null);
  shooting = $state(false);
  row = $state<number | null>(null);
  count = $state<number | null>(null);
  flash = $state({ row: -1, key: 0 });
  prompt = $state<{ row: number; at: number } | null>(null);
  shotsTaken = $state(0);
  private session: Session | null = null;

  opened = $state(false);
  presence = $state<"sent" | "in_booth" | "complete">("sent");
  copied = $state(false);
  message = $state("");
  busy = $state(false);

  keepsake = $state.raw<Keepsake | null>(null);
  prints = $state<Partial<Record<Format, string>>>({});
  canvases: Partial<Record<Format, HTMLCanvasElement>> = {};
  format = $state<Format>("strip");
  frame = $state<FrameId>("lacquer");

  left = $derived(this.role === "a" ? this.mine : (this.room?.a ?? empty()));
  right = $derived(this.role === "b" ? this.mine : (this.room?.b ?? empty()));
  link = $derived(this.id ? `${location.origin}/?id=${this.id}` : "");
  lamp = $derived(this.phase === "booth" && this.camStatus === "live");

  // ── Routing ────────────────────────────────────────────────────────────────
  /** Swap the time zone's city (every Indian zone is "Kolkata") for the one their connection is in. */
  locate() {
    const guess = guessCity();
    api.here().then((h) => {
      if (h.lat != null && h.lon != null) clock.at = [h.lat, h.lon];
      if (!h.city || localStorage.getItem("npp:city")) return;
      if (this.aCity === guess) this.aCity = h.city;
      if (this.bCity === guess) this.bCity = h.city;
      clock.hereCity = h.city;
    }, () => {});
  }

  /** Remember the city they settled on, for next time. */
  keepCity(city: string) {
    try {
      if (city.trim()) localStorage.setItem("npp:city", city.trim());
    } catch {}
  }

  async boot() {
    this.locate();
    const id = new URLSearchParams(location.search).get("id");
    if (!id) return void (this.phase = "landing");
    try {
      const room = await api.get(id);
      this.load(room);
      const mineSaved = dispatches.get(id);
      if (mineSaved) {
        this.role = "a";
        this.token = mineSaved.token;
        this.mine = [...room.a];
      } else this.role = "b";
      if (room.status === "complete") return this.toPrint(this.seen(id) ? "done" : "printing");
      if (this.role === "a") return this.enterSent();
      this.phase = "arrival";
    } catch (e) {
      const gone = e instanceof ApiError && (e.status === 404 || e.status === 410);
      this.message = (e as Error).message + (gone ? " Dispatches are kept for 7 days, so ask the sender for a fresh link, or post one of your own." : "");
      this.phase = "missing";
    }
  }

  private load(room: Room) {
    this.room = room;
    this.id = room.id;
    this.tierId = room.tier;
    this.aName = room.aName;
    this.aCity = room.aCity;
    this.toName = room.toName;
    this.note = room.note;
    this.presence = room.status;
    if (room.status === "complete") {
      this.bName = room.bName;
      this.bCity = room.bCity;
    } else if (!this.bName) this.bName = room.toName;
  }

  private seen(id: string) {
    try {
      return localStorage.getItem("npp:printed:" + id) === "1";
    } catch {
      return false;
    }
  }

  newDispatch() {
    history.replaceState(null, "", "/");
    this.room = null;
    this.id = "";
    this.token = "";
    this.role = "a";
    this.mine = empty();
    this.blobs = [null, null, null, null];
    this.keepsake = null;
    this.prints = {};
    this.canvases = {};
    this.toName = this.note = "";
    this.opened = false;
    this.message = "";
    this.phase = "landing";
  }

  // ── Booth ──────────────────────────────────────────────────────────────────
  async start(rows = [0, 1, 2, 3]) {
    if (this.shooting || this.busy) return;
    unlock();
    stopPreview();
    this.message = "";
    this.camError = null;
    this.phase = "booth";
    if (inAppBrowser() && !navigator.mediaDevices?.getUserMedia) return void (this.camError = "inapp");
    this.camStatus = "asking";
    try {
      this.camera = await openCamera(() => this.abort("The camera disconnected."));
    } catch (e) {
      this.camStatus = "off";
      this.camError = typeof e === "string" ? (e as CameraError) : "busy";
      return;
    }
    this.camStatus = "live";
    if (this.role === "b" && this.presence === "sent") api.presence(this.id);
    this.row = rows[0];
    await sleep(900); // let the booth lamp warm the room before the count
    if (this.camStatus !== "live") return;
    this.shooting = true;
    this.shotsTaken = 0;
    this.session = runSession(this.song, rows, {
      prompt: (row, at) => {
        this.row = row;
        this.prompt = { row, at };
      },
      count: (n) => (this.count = n),
      shutter: (row) => this.capture(row),
      done: () => this.finishShooting(),
    });
  }

  private async capture(row: number) {
    const video = this.camera?.video;
    if (!video) return;
    // Fire the screen flash first and expose a few frames later, so the white screen lights the face
    // the way a real booth's flash does.
    this.flash = { row, key: this.flash.key + 1 };
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 70))));
    const { blob, url } = await develop(video, true);
    const old = this.mine[row];
    if (old?.startsWith("blob:")) URL.revokeObjectURL(old);
    this.blobs[row] = blob;
    this.mine[row] = url;
    this.shotsTaken++;
  }

  private finishShooting() {
    this.shooting = false;
    this.row = null;
    this.prompt = null;
    this.count = null;
    this.stopCamera();
    this.phase = "review";
  }

  private stopCamera() {
    this.camera?.stop();
    this.camera = null;
    this.camStatus = "off";
  }

  abort(message = "") {
    this.session?.cancel();
    this.session = null;
    this.shooting = false;
    this.row = null;
    this.prompt = null;
    this.count = null;
    this.stopCamera();
    this.message = message;
    this.phase = this.mine.some(Boolean) && this.mine.every(Boolean) ? "review" : this.role === "b" ? "arrival" : "landing";
  }

  /** Camera-less fallback: four (or one) photos from the library, developed through the same shader. */
  async usePhotos(files: FileList, rows: number[]) {
    if (files.length !== rows.length) return void (this.message = `Choose exactly ${rows.length} photo${rows.length > 1 ? "s" : ""}.`);
    try {
      await Promise.all(
        [...files].map(async (f, i) => {
          const src = URL.createObjectURL(f);
          const img = new Image();
          img.src = src;
          await img.decode();
          const { blob, url } = await develop(img, false);
          URL.revokeObjectURL(src);
          this.blobs[rows[i]] = blob;
          this.mine[rows[i]] = url;
        }),
      );
      this.camError = null;
      this.message = "";
      this.phase = "review";
    } catch {
      this.message = "Those images couldn’t be opened. Try JPEG or PNG photos.";
    }
  }

  private async allBlobs() {
    return Promise.all(this.blobs.map((b, i) => b ?? blobFrom(this.mine[i]!)));
  }

  // ── Person A: seal and send ────────────────────────────────────────────────
  async seal() {
    if (this.busy) return;
    this.keepCity(this.aCity);
    this.busy = true;
    this.message = "";
    this.phase = "sealing";
    const minimum = sleep(4300); // the envelope choreography
    try {
      const photos = await this.allBlobs();
      if (this.id && this.token) {
        this.load(await api.retake(this.id, this.token, photos));
      } else {
        const r = await api.create({ tier: this.tierId, note: this.note, aName: this.aName, aCity: this.aCity, toName: this.toName }, photos);
        this.id = r.id;
        this.token = r.token;
        dispatches.save({ id: r.id, token: r.token, tier: this.tierId, toName: this.toName, createdAt: Date.now() });
        history.replaceState(null, "", "/?id=" + r.id);
      }
      await minimum;
      this.enterSent();
    } catch (e) {
      await minimum;
      this.message = (e as Error).message;
      this.phase = "review";
      if (e instanceof ApiError && e.status === 409) this.presence = "in_booth";
    } finally {
      this.busy = false;
    }
  }

  private poller = 0;
  private enterSent() {
    this.phase = "sent";
    clearInterval(this.poller);
    this.poller = window.setInterval(() => this.poll(), 6000);
  }

  async poll() {
    if (this.phase !== "sent" || document.hidden) return;
    try {
      const room = await api.get(this.id);
      if (room.status !== this.presence && room.status === "complete") sfx.chime();
      this.load(room);
      if (room.status === "complete") clearInterval(this.poller);
    } catch {}
  }

  async share() {
    unlock();
    const touch = matchMedia("(pointer: coarse)").matches;
    const text = this.phase === "done"
      ? `${this.bName || "I"} finished our strip. It’s printed:`
      : `${this.aName || "Someone"} posted you half a photo strip. Finish it here:`;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title: "North Pole Post", text, url: this.link });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(this.link);
      sfx.thud(undefined, 0.35);
      this.copied = true;
      setTimeout(() => (this.copied = false), 2200);
    } catch {
      this.message = "Copy the link above to send it.";
    }
  }

  retakeAfterSend() {
    if (this.presence !== "sent") return;
    clearInterval(this.poller);
    this.phase = "review";
  }

  // ── Person B: open, shoot, stamp ───────────────────────────────────────────
  breakSeal() {
    unlock();
    this.opened = true;
  }

  async stamp() {
    if (this.busy) return;
    this.busy = true;
    this.message = "";
    this.phase = "stamping";
    const choreography = sleep(2600);
    try {
      this.keepCity(this.bCity);
      const room = await api.complete(this.id, { bName: this.bName, bCity: this.bCity }, await this.allBlobs());
      this.load(room);
      await choreography;
      await this.toPrint("printing");
    } catch (e) {
      await choreography;
      if (e instanceof ApiError && e.status === 409) {
        this.load(await api.get(this.id));
        this.role = "a"; // someone else finished it: show their completed strip read-only
        this.mine = [...this.room!.a];
        return this.toPrint("printing");
      }
      this.message = (e as Error).message;
      this.phase = "review";
    } finally {
      this.busy = false;
    }
  }

  // ── Print and keep ─────────────────────────────────────────────────────────
  private async toPrint(next: "printing" | "done") {
    const r = this.room!;
    this.keepsake = {
      id: r.id, tier: r.tier, left: r.a, right: r.b!, aName: r.aName, aCity: r.aCity,
      bName: r.bName, bCity: r.bCity, posted: r.createdAt, date: r.completedAt ?? Date.now(),
    };
    await this.render("strip");
    this.phase = next;
    if (next === "done") this.warm();
  }

  printed() {
    try {
      localStorage.setItem("npp:printed:" + this.id, "1");
    } catch {}
    this.phase = "done";
    this.warm();
  }

  /** Render the other keepsakes in the background so their previews are instant. */
  private warm() {
    this.render("wallet").then(() => this.render("story"));
  }

  async render(f: Format) {
    const k = this.keepsake, fr = this.frame;
    if (this.prints[f] || !k) return;
    const strip = () => (this.canvases.strip ?? composeStrip(k, fr));
    const cv =
      f === "strip" ? await composeStrip(k, fr)
      : f === "wallet" ? await composeWallet(k, fr)
      : await composeStory(await strip(), k, fr);
    if (fr !== this.frame) return; // the frame changed while this one was drawing
    this.canvases[f] = cv;
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.88));
    if (blob && fr === this.frame) this.prints = { ...this.prints, [f]: URL.createObjectURL(blob) };
  }

  async choose(f: Format) {
    this.format = f;
    sfx.tick();
    await this.render(f);
  }

  async chooseFrame(fr: FrameId) {
    if (fr === this.frame) return;
    sfx.tick();
    Object.values(this.prints).forEach((u) => u && URL.revokeObjectURL(u));
    this.frame = fr;
    this.prints = {};
    this.canvases = {};
    await this.render(this.format);
    this.warm();
  }
}

export const booth = new Booth();
if (import.meta.env.DEV) (window as any).booth = booth;

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && booth.shooting) booth.abort("Paused. The booth needs you in frame, so we stopped the count.");
    if (!document.hidden) booth.poll();
  });
}
