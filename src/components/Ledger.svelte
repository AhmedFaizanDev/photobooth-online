<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import { magnetic } from "../lib/actions";
  import { cameraMessages } from "../lib/camera";
  import { save, toFile } from "../lib/exports";
  import { booth, type Format } from "../lib/store.svelte";
  import Headline from "./Headline.svelte";

  let files: HTMLInputElement;
  let pickRows = [0, 1, 2, 3];
  let saving = $state(false);

  const labels: Record<Format, string> = { strip: "photo strip", wallet: "wallet print", story: "story card" };
  const dpi: Record<Format, number> = { strip: 600, wallet: 600, story: 72 };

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
      await save(await toFile(cv, `North Pole Post ${booth.id} ${labels[booth.format]}.jpg`, dpi[booth.format]));
    } finally {
      saving = false;
    }
  }

  // Where the post might be going: the destination types itself, holds, and is replaced.
  const dests = ["Seoul", "Lagos", "Toronto", "Lisbon", "Melbourne", "Reykjavík", "Buenos Aires", "Nairobi", "Osaka", "Edinburgh"];
  let dest = $state(0);
  $effect(() => {
    if (booth.phase !== "landing") return;
    const t = setInterval(() => (dest = (dest + 1) % dests.length), 2600);
    return () => clearInterval(t);
  });

  const who = $derived(booth.aName || "Someone");
  const shotNo = $derived(booth.row === null ? 1 : booth.row + 1);
</script>

<input bind:this={files} type="file" accept="image/*" hidden onchange={() => files.files && booth.usePhotos(files.files, pickRows)} />

{#key booth.phase + (booth.opened ? "o" : "") + booth.presence}
  <div class="ledger-in" in:fly={{ y: 14, duration: 700, delay: 120 }} out:fade={{ duration: 160 }}>
    {#if booth.phase === "landing"}
      <Headline lines={["Two cities.", "One strip.", "Sealed by Christmas."]} />
      <p class="route" aria-label="From {booth.aCity || 'your city'} to anywhere">
        <span>{booth.aCity || "Here"}</span>
        <svg viewBox="0 0 120 20" aria-hidden="true"><path d="M2 14 C 30 -2, 80 -2, 118 12" /><circle cx="118" cy="12" r="2.4" /></svg>
        <span class="dest">{#key dest}<span class="type" style:--n={dests[dest].length}>{dests[dest]}</span>{/key}</span>
      </p>
      <p class="body">Take four frames to the beat of a carol, seal your half, and post it to someone far away. They pose beside you, frame by frame, and the strip prints for you both.</p>
      <div class="actions">
        <button class="btn" use:magnetic onclick={() => booth.start()}>Open the booth</button>
        <p class="aside">No accounts. Nothing leaves your device until you seal it.</p>
      </div>
    {:else if booth.phase === "arrival" && !booth.opened}
      <Headline lines={["A dispatch", "has arrived", "for you."]} />
      <p class="body">{who}{booth.aCity ? " in " + booth.aCity : ""} left four poses on one side of this strip. The other side is yours.</p>
      <div class="actions">
        <button class="btn" use:magnetic onclick={() => booth.breakSeal()}>Break the seal</button>
      </div>
    {:else if booth.phase === "arrival"}
      <Headline lines={["Their half", "is waiting."]} />
      <p class="body">Line your poses up across the seam. Close their heart, clink their mug. The carol counts you in.</p>
      <div class="fields">
        <label><span>Your name</span><input bind:value={booth.bName} maxlength="40" placeholder="Sam" autocomplete="given-name" /></label>
        <label><span>Your city</span><input bind:value={booth.bCity} maxlength="40" placeholder="Toronto" /></label>
      </div>
      <div class="actions">
        <button class="btn" use:magnetic onclick={() => booth.start()}>Step into the booth</button>
      </div>
    {:else if booth.phase === "booth"}
      {#if booth.camStatus === "live"}<p class="slip">Frame {shotNo} of 4</p>{/if}
      {#if booth.camError}
        <Headline size="md" lines={["The lens", "is shut."]} />
        <p class="body">{cameraMessages[booth.camError]}</p>
        <div class="actions">
          {#if booth.camError !== "inapp"}<button class="btn" onclick={() => booth.start()}>Try again</button>{/if}
          <button class="btn quiet" onclick={() => pick([0, 1, 2, 3])}>Use four photos instead</button>
          <button class="link" onclick={() => booth.abort()}>Back</button>
        </div>
      {:else if booth.camStatus === "asking"}
        <Headline size="md" lines={["Opening", "the lens."]} />
        <p class="body">Allow camera access. Your frames are developed right here on your device.</p>
      {:else}
        <Headline size="md" lines={["Hold the pose.", "On the beat."]} />
        <p class="body dim-on-shoot">The shutter falls on the downbeat after three.</p>
        <div class="actions"><button class="link" onclick={() => booth.abort()}>Stop</button></div>
      {/if}
    {:else if booth.phase === "review"}
      {#if booth.role === "a"}
        <Headline lines={["Your half", "is developed."]} />
        <p class="body">Tap any frame to retake it. When you love all four, seal the envelope.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.seal()} disabled={booth.busy}>{booth.id ? "Reseal & send" : "Seal & send"}</button>
          <button class="link" onclick={() => booth.start()}>Retake all four</button>
        </div>
      {:else}
        <Headline lines={["Both halves.", "One strip."]} />
        <p class="body">Happy with your four? Bring down the stamp and it’s posted for you both.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.stamp()} disabled={booth.busy}>Stamp it</button>
          <button class="link" onclick={() => booth.start()}>Retake all four</button>
        </div>
      {/if}
    {:else if booth.phase === "sealing"}
      <Headline lines={["Sealing", "your half…"]} />
      <p class="body">Wax, stamp, postmark.</p>
    {:else if booth.phase === "sent"}
      <p class="slip">Dispatch {booth.id}</p>
      {#if booth.presence === "complete"}
        <Headline lines={["Their half", "just arrived."]} />
        <p class="body">{booth.bName || "Your person"}{booth.bCity ? " in " + booth.bCity : ""} finished the strip. It’s ready at the delivery slot.</p>
        <div class="actions">
          <button class="btn" use:magnetic onclick={() => booth.boot()}>Collect your print</button>
        </div>
      {:else}
        <Headline lines={["Your half is", "stamped and ready."]} />
        <p class="body">Send this link to {booth.toName || "your person"}. They’ll pose beside you, frame by frame.</p>
        <div class="tag">
          <span class="tag-label">Dispatch link</span>
          <input readonly value={booth.link} onfocus={(e) => e.currentTarget.select()} aria-label="Dispatch link" />
        </div>
        <div class="actions row">
          <button class="btn" use:magnetic onclick={() => booth.share()}>{booth.copied ? "Copied ✓" : "Send the link"}</button>
          {#if booth.presence === "sent"}<button class="link" onclick={() => booth.retakeAfterSend()}>Retake</button>{/if}
        </div>
        <p class="status"><i class:live={booth.presence === "in_booth"}></i>{booth.presence === "in_booth" ? "They’re in the booth right now…" : "Waiting for their half"}</p>
      {/if}
    {:else if booth.phase === "stamping"}
      <Headline lines={["Postmarked.", "Both halves, one strip."]} />
    {:else if booth.phase === "printing"}
      <Headline lines={["Printing", "your strip…"]} />
      <p class="body">Tap the print to skip ahead.</p>
    {:else if booth.phase === "done"}
      <Headline lines={["Together,", "in print."]} />
      <p class="body">{booth.keepsake?.aCity || "Here"} to {booth.keepsake?.bCity || "there"}. Print it, frame it, or slip the wallet card behind your phone case.</p>
      <div class="actions">
        <button class="btn" use:magnetic onclick={download} disabled={saving}>{saving ? "Preparing…" : `Save ${labels[booth.format]}`}</button>
        <button class="link" onclick={() => booth.newDispatch()}>Start a new dispatch</button>
      </div>
    {:else if booth.phase === "missing"}
      <Headline lines={["Return", "to sender."]} />
      <p class="body">{booth.message}</p>
      <div class="actions"><button class="btn" onclick={() => booth.newDispatch()}>Start a new dispatch</button></div>
    {/if}

    {#if booth.message && booth.phase !== "missing"}
      <p class="error" role="alert" transition:fade>{booth.message}</p>
    {/if}
  </div>
{/key}

<style>
  .ledger-in {
    max-width: 400px;
  }
  .slip {
    margin-bottom: -6px;
  }
  .route {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: -4px 0 22px;
    font: 400 15px var(--mono);
    color: var(--fg-dim);
  }
  .route svg {
    width: 64px;
    height: 14px;
    overflow: visible;
  }
  .route path {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.2;
    stroke-dasharray: 3 4;
    animation: route 1.2s linear infinite;
  }
  .route circle {
    fill: var(--accent);
  }
  @keyframes route {
    to {
      stroke-dashoffset: -14;
    }
  }
  .dest {
    color: var(--fg);
    min-width: 12ch;
  }
  .type {
    display: inline-block;
    overflow: hidden;
    white-space: nowrap;
    vertical-align: bottom;
    border-right: 2px solid var(--accent);
    padding-right: 2px;
    animation:
      type calc(var(--n) * 55ms) steps(var(--n)) both,
      caret 0.8s steps(1) infinite;
  }
  @keyframes type {
    from {
      width: 0;
    }
    to {
      width: calc(var(--n) * 1ch + 2px);
    }
  }
  @keyframes caret {
    50% {
      border-color: transparent;
    }
  }
  .body {
    margin: 0;
    max-width: 34ch;
    font-size: 16px;
    line-height: 1.65;
    color: var(--fg-dim);
    transition: color 1.2s var(--ease-io);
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
    gap: 22px;
    margin-top: 18px;
  }
  .aside {
    margin: 0;
    font: italic 400 14px var(--serif);
    color: var(--fg-dim);
  }
  .fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-top: 24px;
  }
  label span,
  .tag-label {
    display: block;
    font: italic 400 14px var(--serif);
    color: var(--fg-dim);
  }
  input {
    width: 100%;
    margin-top: 6px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid color-mix(in srgb, var(--fg) 30%, transparent);
    background: transparent;
    font: 400 17px var(--mono);
    outline: none;
    transition: border-color 0.3s;
  }
  input:focus {
    border-color: var(--accent);
  }
  .tag {
    position: relative;
    margin-top: 24px;
    padding: 14px 18px 12px 30px;
    background: var(--cream);
    color: var(--ink);
    border-radius: 3px 14px 14px 3px;
    box-shadow: 0 12px 24px -12px #000c;
    rotate: -0.8deg;
    animation: tag 0.9s 0.3s var(--ease-spring) both;
  }
  .tag::before {
    content: "";
    position: absolute;
    left: 10px;
    top: 50%;
    width: 9px;
    height: 9px;
    translate: 0 -50%;
    border-radius: 50%;
    background: var(--felt-1);
    box-shadow: inset 0 0 0 2px var(--brass);
  }
  .tag .tag-label {
    color: var(--crimson);
  }
  .tag input {
    margin: 2px 0 0;
    padding: 2px 0;
    border: 0;
    font-size: 15px;
    color: var(--ink);
    text-overflow: ellipsis;
  }
  @keyframes tag {
    from {
      opacity: 0;
      transform: translateX(-20px) rotate(-6deg);
    }
  }
  .status {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 26px 0 0;
    font: 400 13px var(--mono);
    color: var(--fg-dim);
  }
  .status i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--brass);
    animation: pulse 2s ease-in-out infinite;
  }
  .status i.live {
    background: #7fd18b;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
      scale: 0.7;
    }
  }
  .error {
    margin: 18px 0 0;
    font: 400 14px var(--mono);
    color: #f0a39b;
  }
  :global(html[data-lamp]) .error {
    color: var(--crimson);
  }
  @media (max-width: 979px) {
    .ledger-in {
      max-width: none;
    }
    .actions {
      margin-top: 20px;
    }
  }
</style>
