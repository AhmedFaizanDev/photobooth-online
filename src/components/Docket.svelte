<script lang="ts">
  /** The words beside the object: one short passage per step, set on the lacquer like a programme note. */
  import { tick } from "svelte";
  import { fade } from "svelte/transition";
  import { cubicIn, cubicOut } from "svelte/easing";
  import { magnetic, radios } from "../lib/actions";
  import { sfx, unlock } from "../lib/audio";
  import { cameraMessages } from "../lib/camera";
  import { FRAMES, save, toFile, type FrameId } from "../lib/exports";
  import { booth, type Format } from "../lib/store.svelte";
  import Headline from "./Headline.svelte";

  let files: HTMLInputElement;
  let pickRows = [0, 1, 2, 3];
  let saving = $state(false);
  let pad: HTMLElement;

  const formats: { id: Format; name: string; dims: string }[] = [
    { id: "strip", name: "Photo strip", dims: "4 by 6 inches, ready to print" },
    { id: "wallet", name: "Wallet print", dims: "Fits behind a phone case" },
    { id: "story", name: "Story card", dims: "Portrait, for sharing" },
  ];
  const dpi: Record<Format, number> = { strip: 600, wallet: 600, story: 72 };
  // ── Progress, as the boxes along the top of the form ──
  const steps = $derived(booth.role === "a" ? ["Pose", "Address", "Post", "Print"] : ["Open", "Pose", "Stamp", "Print"]);
  const step = $derived.by(() => {
    const p = booth.phase;
    if (p === "done") return 4;
    if (booth.role === "a") return p === "landing" || p === "booth" ? 0 : p === "review" ? 1 : p === "sealing" ? 2 : 3;
    return p === "arrival" ? (booth.opened ? 1 : 0) : p === "booth" ? 1 : p === "review" || p === "stamping" ? 2 : 3;
  });

  // Every distinct sheet gets its own key, so moving between them tears a sheet off the pad.
  const sheet = $derived(
    booth.phase === "booth" ? "booth-" + (booth.camError ?? booth.camStatus)
    : booth.phase === "arrival" ? "arrival-" + booth.opened
    : booth.phase === "sent" ? "sent-" + (booth.presence === "complete")
    : booth.phase,
  );
  let last = "";
  $effect(() => {
    const s = sheet;
    if (last && last !== s) {
      sfx.slide(undefined, 0.35);
      // Keep keyboard and screen-reader users with the new sheet if they were on the old one.
      const inside = pad?.contains(document.activeElement) || document.activeElement === document.body;
      if (inside) tick().then(() => pad?.querySelector<HTMLElement>(".sheet:last-child h1")?.focus({ preventScroll: true }));
    }
    last = s;
  });

  const route = $derived.by(() => {
    const k = booth.keepsake;
    const [p, q] = [...new Set([k?.aCity.trim(), k?.bCity.trim()].filter(Boolean))];
    return q ? `${p} to ${q}` : p ? `Both in ${p}` : "";
  });

  // Each step lifts away in a breath of blur; the next settles up into place.
  const leave = (_: Element) => ({ duration: 360, easing: cubicIn, css: (t: number) => `opacity: ${t}; transform: translateY(${(t - 1) * 16}px); filter: blur(${(1 - t) * 5}px);` });
  const enter = (_: Element) => ({ duration: 900, delay: 240, easing: cubicOut, css: (t: number) => `opacity: ${t}; transform: translateY(${(1 - t) * 22}px);` });

  function clack(e: Event) {
    unlock();
    if ((e as InputEvent).inputType?.startsWith("insert")) sfx.clack();
  }
  function pick(rows: number[]) {
    pickRows = rows;
    files.multiple = rows.length > 1;
    files.value = "";
    files.click();
  }
  async function download() {
    saving = true;
    try {
      await booth.render(booth.format);
      const cv = booth.canvases[booth.format]!;
      const name = formats.find((f) => f.id === booth.format)!.name.toLowerCase();
      await save(await toFile(cv, `North Pole Post ${booth.id} ${name}.jpg`, dpi[booth.format]));
    } finally {
      saving = false;
    }
  }

  const who = $derived(booth.aName || "Someone");
  // Phones hand the print to the share sheet (straight to a story or a chat); desktops download it.
  const touch = matchMedia("(pointer: coarse)").matches;
</script>

<input bind:this={files} type="file" accept="image/*" hidden onchange={() => files.files && booth.usePhotos(files.files, pickRows)} />

<div class="pad" bind:this={pad}>
  {#key sheet}
    <article class="sheet" in:enter out:leave>
      {#if booth.phase !== "missing" && booth.phase !== "boot"}<ol class="steps" aria-label="Progress">
        {#each steps as s, i (s)}
          <li class:done={i < step} class:now={i === step} aria-current={i === step ? "step" : undefined}><span class="box"></span>{s}</li>
        {/each}
      </ol>{/if}

      {#if booth.phase === "boot"}
        <Headline size="md" lines={["Sorting", "the post."]} />
        <p class="body" role="status">Finding your dispatch and developing the prints.</p>
      {:else if booth.phase === "arrival" && !booth.opened}
        <Headline lines={["A dispatch", "for you."]} />
        <p class="body">{who}{booth.aCity ? ` in ${booth.aCity}` : ""} posted you half a photo strip. Their four frames are inside. The other four are yours to take.</p>
        {#if booth.note}<blockquote>“{booth.note}”</blockquote>{/if}
        <p class="carol">It plays to <em>{booth.tier.songTitle}</em>, {booth.tier.arrangement.toLowerCase()}.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.breakSeal()}>Break the seal</button>
        </div>
      {:else if booth.phase === "arrival"}
        <Headline lines={["Their half", "is waiting."]} />
        <p class="body">You’ll see each of {who}’s frames beside your camera. Line up across the seam: finish the heart, clink the mug. The carol counts you in.</p>
        <div class="form">
          <label><span>Your name</span><input bind:value={booth.bName} oninput={clack} maxlength="40" placeholder="Sam" autocomplete="given-name" /></label>
          <label><span>In</span><input bind:value={booth.bCity} oninput={clack} maxlength="40" placeholder="Toronto" /></label>
        </div>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.start()}>Step into the booth</button>
        </div>
      {:else if booth.phase === "booth"}
        {#if booth.camError}
          <Headline size="md" lines={["The lens", "is shut."]} />
          <p class="body">{cameraMessages[booth.camError]}</p>
          <div class="actions">
            {#if booth.camError !== "inapp"}<button class="btn" onclick={() => booth.start()}>Try the camera again</button>{/if}
            <button class="btn quiet" onclick={() => pick([0, 1, 2, 3])}>Use four photos instead</button>
            <button class="link" onclick={() => booth.abort()}>Back</button>
          </div>
        {:else}
          <Headline size="md" lines={["Opening", "the lens."]} />
          <p class="body">Allow camera access when your browser asks. Frames are developed here, on your device.</p>
          <p class="wait"><i></i><i></i><i></i></p>
        {/if}
      {:else if booth.phase === "review" && booth.role === "a"}
        <Headline size="md" lines={["Your half,", "developed."]} />
        <p class="body">Tap any frame to retake it. Then address the envelope.</p>
        <div class="form">
          <label><span>From</span><input bind:value={booth.aName} oninput={clack} maxlength="40" placeholder="your name" autocomplete="given-name" /></label>
          <label><span>In</span><input bind:value={booth.aCity} oninput={clack} maxlength="40" placeholder="London" /></label>
          <label class="wide"><span>To</span><input bind:value={booth.toName} oninput={clack} maxlength="40" placeholder="their name" /></label>
          <label class="wide"><span>P.S.</span><input bind:value={booth.note} oninput={clack} maxlength="140" placeholder="Wish you were here for this one." /></label>
        </div>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.seal()} disabled={booth.busy}>{booth.id ? "Reseal and post" : "Seal and post"}</button>
          <button class="link" onclick={() => booth.start()}>Retake all four</button>
        </div>
      {:else if booth.phase === "review"}
        <Headline size="md" lines={["Both halves,", "one strip."]} />
        <p class="body">Happy with your four? Tap a frame to retake it, or bring down the postmark and it’s printed for you both.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.stamp()} disabled={booth.busy}>Postmark it</button>
          <button class="link" onclick={() => booth.start()}>Retake all four</button>
        </div>
      {:else if booth.phase === "sealing"}
        <Headline size="md" lines={["Sealing", "your half."]} />
        <p class="body">Wax, stamp, postmark.</p>
        <p class="wait"><i></i><i></i><i></i></p>
      {:else if booth.phase === "sent" && booth.presence === "complete"}
        <p class="slip">Dispatch {booth.id}</p>
        <Headline size="md" lines={["Their half", "just arrived."]} />
        <p class="body">{booth.bName || "Your person"}{booth.bCity ? ` in ${booth.bCity}` : ""} finished the strip.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.boot()}>Collect your print</button>
        </div>
      {:else if booth.phase === "sent"}
        <p class="slip">Dispatch {booth.id}</p>
        <Headline size="md" lines={["Posted.", "Send the link."]} />
        <p class="body">{booth.toName || "Your person"} opens it, poses beside your four frames, and the strip prints for you both.</p>
        <label class="linkfield"><span class="sr">Dispatch link</span><input readonly value={booth.link} onfocus={(e) => e.currentTarget.select()} /></label>
        <div class="actions row">
          <button class="btn" use:magnetic onclick={() => booth.share()}>{booth.copied ? "Link copied" : "Send the link"}</button>
          {#if booth.presence === "sent"}<button class="link" onclick={() => booth.retakeAfterSend()}>Retake</button>{/if}
        </div>
        <p class="status" class:live={booth.presence === "in_booth"}><i></i>{booth.presence === "in_booth" ? "They’re in the booth right now." : "Waiting for their half. This page updates by itself."}</p>
      {:else if booth.phase === "stamping"}
        <Headline size="md" lines={["Postmarked."]} />
        <p class="body">Both halves, one strip.</p>
      {:else if booth.phase === "printing"}
        <Headline size="md" lines={["Printing", "your strip."]} />
        <p class="body">Tap the print to skip ahead.</p>
      {:else if booth.phase === "done"}
        <Headline size="md" lines={["Together,", "in print."]} />
        <p class="body">{route ? route + ". " : ""}Pick a frame and a keepsake to save.</p>
        <div class="frames" role="radiogroup" aria-label="Frame colour" use:radios>
          {#each Object.entries(FRAMES) as [id, fr] (id)}
            <button class="swatch" role="radio" aria-checked={booth.frame === id} aria-label={fr.name} title={fr.name} style="--c:{fr.paper}" onclick={() => booth.chooseFrame(id as FrameId)}></button>
          {/each}
          <span class="frame-name" aria-hidden="true">{FRAMES[booth.frame].name} frame</span>
        </div>
        <div class="formats" role="radiogroup" aria-label="Keepsake" use:radios>
          {#each formats as f (f.id)}
            <button class="format" role="radio" aria-checked={booth.format === f.id} onclick={() => booth.choose(f.id)}>
              <span class="thumb">{#if booth.prints[f.id]}<img src={booth.prints[f.id]} alt="" />{/if}</span>
              <span><strong>{f.name}</strong><small>{f.dims}</small></span>
            </button>
          {/each}
        </div>
        <div class="actions">
          <button class="btn" use:magnetic onclick={download} disabled={saving}>{saving ? "Preparing" : `${touch ? "Share" : "Save"} the ${formats.find((f) => f.id === booth.format)!.name.toLowerCase()}`}</button>
          {#if booth.role === "b"}
            <!-- The sender may have closed their tab: hand the news back to them. -->
            <button class="link" onclick={() => booth.share()}>{booth.copied ? "Link copied" : `Tell ${booth.aName || "them"} it’s printed`}</button>
            <button class="link" onclick={() => booth.newDispatch()}>Post one of your own</button>
          {:else}
            <button class="link" onclick={() => booth.newDispatch()}>Start a new dispatch</button>
          {/if}
        </div>
      {:else if booth.phase === "missing"}
        <Headline size="md" lines={["Return", "to sender."]} />
        <p class="body">{booth.message}</p>
        <div class="actions"><button class="btn" onclick={() => booth.newDispatch()}>Start a new dispatch</button></div>
      {/if}

      {#if booth.message && booth.phase !== "missing"}
        <p class="error" role="alert" transition:fade>{booth.message}</p>
      {/if}
    </article>
  {/key}
</div>

<style>
  .pad {
    display: grid;
    width: 100%;
    max-width: 420px;
  }
  .sheet {
    grid-area: 1 / 1;
    align-self: center;
  }
  .sheet :focus-visible {
    outline-color: var(--accent);
  }

  /* Progress: four words in small capitals, the current one underlined in foil. */
  .steps {
    display: flex;
    gap: 22px;
    margin: 0;
    padding: 0;
    list-style: none;
    font: 600 10.5px/1 var(--sans);
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: #f1e9dc4d;
  }
  .steps li {
    position: relative;
    padding-bottom: 9px;
  }
  .steps .done {
    color: var(--brass);
  }
  .steps .now {
    color: var(--fg);
  }
  .steps .now::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0.22em;
    bottom: 0;
    height: 1px;
    background: var(--foil);
    animation: draw 0.9s 0.3s var(--ease-out) both;
  }
  @keyframes draw {
    from {
      transform: scaleX(0);
      transform-origin: 0 0;
    }
  }
  .box {
    display: none;
  }

  .body {
    margin: 0;
    max-width: 36ch;
    font: 400 16px/1.6 var(--sans);
    color: var(--fg-dim);
  }
  .slip {
    margin: 30px 0 -8px;
    color: var(--brass);
  }
  .carol {
    margin: 14px 0 0;
    font: 400 18px/1.4 var(--serif);
    color: var(--fg-dim);
  }
  .carol em {
    font-style: normal;
    color: var(--fg);
  }
  blockquote {
    margin: 26px 0 0;
    font: 300 clamp(26px, 2.4vw, 34px) / 1.12 var(--serif);
    letter-spacing: -0.01em;
    color: var(--fg);
    text-wrap: balance;
  }

  /* Fields are ruled lines: a small capital label, then the words set large. */
  .form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 22px;
    margin-top: 26px;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .form label {
    display: grid;
    gap: 2px;
    border-bottom: 1px solid var(--rule);
    transition: border-color 0.4s;
  }
  .form label:focus-within {
    border-image: var(--foil) 1;
  }
  .form span {
    font: 600 10px/1 var(--sans);
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--brass);
  }
  input {
    width: 100%;
    min-width: 0;
    padding: 6px 0 8px;
    border: 0;
    background: transparent;
    font: 400 24px/1.1 var(--serif);
    color: var(--fg);
    caret-color: var(--brass-2);
    outline: none;
  }
  input::placeholder {
    color: #f1e9dc38;
  }
  .linkfield {
    display: block;
    margin-top: 24px;
    padding: 6px 16px;
    border: 1px solid var(--rule);
  }
  .linkfield input {
    font: 400 15px var(--sans);
    letter-spacing: 0.02em;
    text-overflow: ellipsis;
    color: var(--fg-dim);
  }

  .actions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    margin-top: 30px;
  }
  .actions.row {
    flex-direction: row;
    align-items: center;
    gap: 24px;
    margin-top: 18px;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 24px 0 0;
    font: 400 13px var(--sans);
    color: var(--fg-dim);
  }
  .status i {
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--brass);
    box-shadow: 0 0 10px var(--brass);
    animation: pulse 2s ease-in-out infinite;
  }
  .status.live i {
    background: #6fd08a;
    box-shadow: 0 0 10px #6fd08a;
  }
  .wait {
    display: flex;
    gap: 7px;
    margin: 24px 0 0;
  }
  .wait i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--brass-2);
    animation: pulse 1.2s ease-in-out infinite;
  }
  .wait i:nth-child(2) {
    animation-delay: 0.2s;
  }
  .wait i:nth-child(3) {
    animation-delay: 0.4s;
  }
  @keyframes pulse {
    50% {
      opacity: 0.25;
      scale: 0.7;
    }
  }

  /* Choosing the frame and the keepsake. */
  .frames {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 26px;
  }
  .swatch {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--c);
    box-shadow:
      inset 0 0 0 1px #ffffff26,
      0 0 0 3px transparent,
      0 0 0 4px transparent;
    transition:
      box-shadow 0.3s,
      scale 0.3s var(--ease-spring);
  }
  .swatch[aria-checked="true"] {
    box-shadow:
      inset 0 0 0 1px #ffffff26,
      0 0 0 4px var(--felt-1),
      0 0 0 5px var(--brass-2);
  }
  .swatch:hover {
    scale: 1.1;
  }
  .frame-name {
    margin-left: 8px;
    font: 600 10.5px var(--sans);
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--brass);
  }
  .formats {
    display: grid;
    margin-top: 22px;
    border-top: 1px solid var(--rule);
  }
  .format {
    display: grid;
    grid-template-columns: 40px 1fr;
    gap: 16px;
    align-items: center;
    padding: 12px 0;
    border: 0;
    border-bottom: 1px solid var(--rule);
    background: transparent;
    color: var(--fg-dim);
    text-align: left;
    transition: color 0.3s;
  }
  .format:hover,
  .format[aria-checked="true"] {
    color: var(--fg);
  }
  .format[aria-checked="true"] strong::after {
    content: "  ✦";
    color: var(--brass-2);
    font-size: 0.6em;
    vertical-align: 0.3em;
  }
  .thumb {
    display: grid;
    place-items: center;
    height: 48px;
    overflow: hidden;
  }
  .thumb img {
    max-width: 100%;
    max-height: 100%;
    box-shadow: 0 4px 10px #0008;
  }
  .format strong {
    display: block;
    font: 400 22px/1.1 var(--serif);
  }
  .format small {
    font: 400 12.5px var(--sans);
    opacity: 0.75;
  }
  .error {
    margin: 18px 0 0;
    font: 400 14px var(--sans);
    color: #ff9c8a;
  }

  @media (max-width: 979px) {
    .pad {
      max-width: 540px;
      margin-inline: auto;
    }
    .steps {
      gap: 16px;
    }
  }
</style>
