<script lang="ts">
  import { onMount } from "svelte";
  import { fade, scale } from "svelte/transition";
  import { api, ApiError, dispatches } from "./lib/api";
  import { isMuted, setMuted, unlock } from "./lib/audio";
  import { booth } from "./lib/store.svelte";
  import { tierById } from "./lib/tiers";
  import { tilt } from "./lib/actions";
  import type { Format } from "./lib/store.svelte";
  import Envelope from "./components/Envelope.svelte";
  import Intro from "./components/Intro.svelte";
  import BoothScene from "./components/BoothScene.svelte";
  import Cover from "./components/Cover.svelte";
  import Docket from "./components/Docket.svelte";
  import Motes from "./components/Motes.svelte";
  import Leaf from "./components/Leaf.svelte";
  import Cursor from "./components/Cursor.svelte";
  import PrintSlot from "./components/PrintSlot.svelte";
  import Strip from "./components/Strip.svelte";

  let muted = $state(isMuted());
  let envGone = $state(false);
  let help: HTMLDialogElement, mail: HTMLDialogElement;
  const word = "North Pole Post";

  // Where each of this device's dispatches has got to, fetched when the list is opened.
  let status = $state<Record<string, { text: string; live?: boolean; done?: boolean }>>({});
  function showMail() {
    mail.showModal();
    for (const d of dispatches.all().slice(0, 12)) {
      const them = d.toName || "them";
      api.get(d.id).then(
        (r) => (status[d.id] =
          r.status === "complete" ? { text: `Printed with ${r.bName || them}`, done: true }
          : r.status === "in_booth" ? { text: `${them} is in the booth`, live: true }
          : { text: `Waiting for ${them}` }),
        (e) => (status[d.id] = { text: e instanceof ApiError && (e.status === 410 || e.status === 404) ? "Expired" : "" }),
      );
    }
  }

  let intro = $state(false);
  // Re-read after posting, so the dispatches link appears as soon as there is one.
  const sentCount = $derived((void booth.id, dispatches.all().length));
  try {
    intro = !sessionStorage.getItem("npp:intro") && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {}

  onMount(() => {
    booth.boot();
    const openMail = () => showMail();
    addEventListener("npp:mail", openMail);
    // The lamp pool trails the cursor across the desk, eased so it feels like a hand-held light.
    if (!matchMedia("(pointer: fine)").matches) return () => removeEventListener("npp:mail", openMail);
    let tx = 0.5, ty = 0.35, x = tx, y = ty, raf = 0;
    const root = document.documentElement.style;
    const step = () => {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      root.setProperty("--lx", x.toFixed(4));
      root.setProperty("--ly", y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.0005 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX / innerWidth;
      ty = e.clientY / innerHeight;
      if (!raf) raf = requestAnimationFrame(step);
    };
    addEventListener("pointermove", move);
    return () => (removeEventListener("pointermove", move), removeEventListener("npp:mail", openMail), cancelAnimationFrame(raf));
  });

  // The keepsakes lie fanned on the desk: the chosen one in front, the others tucked behind it.
  const fanOrder: Format[] = ["wallet", "strip", "story"];
  const fan = $derived(fanOrder.filter((f) => booth.prints[f]));
  function fanPose(f: Format) {
    const d = fanOrder.indexOf(f) - fanOrder.indexOf(booth.format);
    if (f === booth.format) return "";
    return `translateX(${d * 24}%) translateY(${Math.abs(d) * 3}%) rotate(${d * 7}deg) scale(0.8)`;
  }

  $effect(() => {
    document.documentElement.toggleAttribute("data-lamp", booth.lamp);
  });

  // Each step starts at the top of the counter, so on phones the object you act on is in view.
  $effect(() => {
    void booth.phase;
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  });

  const announce = $derived(
    booth.count ? String(booth.count)
    : booth.prompt ? booth.tier.prompts[booth.prompt.row][booth.role === "a" ? 0 : 1]
    : "",
  );

  const stage = $derived(
    booth.phase === "arrival" && !envGone ? "envelope-open"
    : booth.phase === "sealing" ? "envelope-seal"
    : booth.phase === "sent" ? "envelope-sealed"
    : booth.phase === "printing" ? "print"
    : booth.phase === "done" ? "final"
    : booth.phase === "boot" ? "boot"
    : "strip",
  );

  function toggleSound() {
    muted = !muted;
    setMuted(muted);
    if (!muted) unlock();
  }
</script>

<div class="desk" aria-hidden="true"><div class="sun"></div><div class="pool"></div></div>
<Motes />
<div class="curtain left" class:drawn={booth.lamp} aria-hidden="true"></div>
<div class="curtain right" class:drawn={booth.lamp} aria-hidden="true"></div>
{#if booth.lamp && booth.count}
  {#key booth.count}<b class="beat" aria-hidden="true">{booth.count}</b>{/key}
{/if}
{#key booth.flash.key}
  {#if booth.flash.key}<div class="flashbulb" aria-hidden="true"></div>{/if}
{/key}
<div class="grain" aria-hidden="true"></div>
{#if booth.phase === "done"}<Leaf />{/if}
<Cursor />
{#if intro}<Intro ondone={() => (intro = false)} />{/if}

<header class="top">
  <button class="brand" onclick={() => booth.phase !== "booth" && booth.newDispatch()} aria-label="North Pole Post, start a new dispatch">
    <img class="horn perf" src="/stamps/plate-3.jpg" alt="" />
    <span class="word" aria-hidden="true">
      {#each word as ch, i (i)}<span style:animation-delay="{200 + i * 28}ms">{ch === " " ? " " : ch}</span>{/each}
    </span>
  </button>
  <nav>
    <button class="link help" onclick={() => help.showModal()}>How it works</button>
    {#if sentCount}<button class="link" onclick={showMail} aria-label="My dispatches"><span class="long">My dispatches</span><span class="short">Sent</span></button>{/if}
    <button class="link sound" onclick={toggleSound} aria-pressed={!muted}>
      <span class="bars" class:off={muted} aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span class="sound-label">Sound {muted ? "off" : "on"}</span>
    </button>
  </nav>
</header>

{#if booth.phase === "landing"}<Cover />{:else}
<main class="counter" data-phase={booth.phase} class:lit={booth.lamp} inert={booth.lamp}>
  <section class="docket" aria-label="Your dispatch"><Docket /></section>

  <section class="stage" aria-label="Photo strip">
    {#if stage === "strip"}
      <div class="slot-in" in:scale={{ start: 0.96, duration: 700 }}><Strip /></div>
    {:else if stage === "envelope-open"}
      <Envelope mode="open" opening={booth.opened} onopened={() => (envGone = true)} />
    {:else if stage === "envelope-seal" || stage === "envelope-sealed"}
      <Envelope mode={stage === "envelope-seal" ? "seal" : "sealed"} />
    {:else if stage === "print" && booth.prints.strip}
      <PrintSlot src={booth.prints.strip} onprinted={() => booth.printed()} />
    {:else if stage === "final"}
      <div class="final">
        {#each fan as f (f)}
          {@const front = f === booth.format}
          <button class="keep" class:front style:transform={fanPose(f)} style:z-index={front ? 3 : 1} onclick={() => booth.choose(f)} disabled={front} tabindex="-1" aria-hidden={!front}>
            <span class="lift" use:tilt={9}>
              <img in:scale={{ start: 0.9, duration: 700, opacity: 0 }} src={booth.prints[f]} alt={front ? `Your finished ${f}` : ""} />
              <span class="holo" aria-hidden="true"></span>
            </span>
          </button>
        {/each}
      </div>
    {:else if stage === "boot"}
      <p class="booting" in:fade>Opening your post…</p>
    {/if}
  </section>

</main>
{/if}
{#if booth.lamp}<BoothScene />{/if}

<div class="sr" role="status" aria-live="assertive">{announce}</div>

<dialog bind:this={help} onclick={(e) => e.target === help && help.close()}>
  <div class="sheet">
    <h2>Two cities, one strip.</h2>
    <ol>
      <li><strong>Pose.</strong> Choose who it’s for and open the booth. A carol counts you into four frames.</li>
      <li><strong>Address and post.</strong> Add names and a postscript, seal it, and send the link to your person.</li>
      <li><strong>They pose beside you.</strong> Each of your frames sits next to their camera, so they can match you across the seam.</li>
      <li><strong>Print.</strong> The strip is postmarked and prints for you both, as a photo strip, wallet print or story card.</li>
    </ol>
    <p class="fine">No accounts. Dispatches and photos are deleted automatically after 30 days.</p>
    <button class="btn" onclick={() => help.close()}>Understood</button>
  </div>
</dialog>

<dialog bind:this={mail} onclick={(e) => e.target === mail && mail.close()}>
  <div class="sheet">
    <h2>My dispatches</h2>
    <ul class="mail">
      {#each dispatches.all() as d (d.id)}
        <li>
          <a href="/?id={d.id}">
            <img class="perf" src="/stamps/plate-{tierById(d.tier).plate}.jpg" alt="" />
            <span><strong>To {d.toName || "someone dear"}</strong><small>{tierById(d.tier).name}, posted {new Date(d.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>{#if status[d.id]?.text}<em class="st" class:live={status[d.id].live} class:done={status[d.id].done}>{status[d.id].text}</em>{/if}</span>
          </a>
        </li>
      {/each}
    </ul>
    <button class="link close" onclick={() => mail.close()}>Close</button>
  </div>
</dialog>

<style>
  .top {
    position: relative;
    z-index: 35;
    transition: padding 1.1s var(--ease-io);
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 84px;
    padding: 0 clamp(20px, 4vw, 64px);
  }
:global(html[data-lamp]) .top {
    padding-inline: calc(min(9vw, 140px) + 24px);
  }
  .top,
  nav {
    white-space: nowrap;
  }
  .short {
    display: none;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0;
    border: 0;
    background: none;
  }
  .horn {
    width: 34px;
    --hole: 4px;
    rotate: -7deg;
    filter: drop-shadow(0 3px 4px #0007);
    animation: stamp-in 0.8s 0.1s var(--ease-spring) both;
  }
  @keyframes stamp-in {
    from {
      scale: 1.6;
      rotate: -30deg;
      opacity: 0;
    }
  }
  .word {
    font: 400 28px var(--serif);
    letter-spacing: 0.01em;
    color: var(--fg);
    transition: color 1.2s var(--ease-io);
  }
  .word span {
    display: inline-block;
    animation: letter 0.9s var(--ease-out) both;
  }
  @keyframes letter {
    from {
      opacity: 0;
      transform: translateY(60%) rotate(8deg);
      filter: blur(4px);
    }
  }
  nav {
    display: flex;
    align-items: center;
    gap: 26px;
    animation: letter 1s 0.6s var(--ease-out) both;
  }
  .sound {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
  }
  .bars i {
    width: 2px;
    height: 100%;
    background: currentColor;
    animation: eq 1s ease-in-out infinite;
  }
  .bars i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .bars i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .bars i:nth-child(4) {
    animation-delay: -0.15s;
  }
  .bars.off i {
    animation: none;
    height: 2px;
  }
  @keyframes eq {
    50% {
      height: 30%;
    }
  }

  /* The counter: the docket pad on the left, one object on the stage. */
  .counter {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 420px) auto;
    justify-content: center;
    align-items: center;
    gap: clamp(40px, 7vw, 120px);
    max-width: 1280px;
    min-height: calc(100svh - 84px);
    margin: 0 auto;
    padding: 8px clamp(24px, 5vw, 80px) 56px;
    transition:
      opacity 0.6s var(--ease-io),
      scale 0.9s var(--ease-io),
      filter 0.6s;
  }
  .counter.lit {
    opacity: 0;
    scale: 0.94;
    filter: blur(6px);
  }
  .docket {
    position: relative;
    z-index: 2;
    display: grid;
    justify-items: end;
  }
  .stage {
    position: relative;
    display: grid;
    place-items: center;
    min-width: var(--sw);
    min-height: calc(var(--sw) * 1.5);
  }
  .booting {
    font: 400 20px var(--serif);
    color: var(--fg-dim);
  }
  .final {
    display: grid;
    place-items: center;
  }
  .keep {
    grid-area: 1 / 1;
    padding: 0;
    border: 0;
    background: none;
    transition:
      transform 0.9s var(--ease-out),
      filter 0.9s;
    filter: brightness(0.62) saturate(0.8);
  }
  .keep.front {
    filter: none;
    cursor: default;
  }
  .keep:not(.front):hover {
    filter: brightness(0.8);
  }
  .lift {
    position: relative;
    display: block;
    transform: perspective(1200px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) rotate(-1.2deg);
    transition: transform 0.5s var(--ease-out);
    animation: to-hand 1.4s var(--ease-out) both;
  }
  @keyframes to-hand {
    from {
      transform: perspective(1200px) translateY(30px) rotateX(28deg) scale(0.92);
    }
  }
  .keep img {
    display: block;
    max-width: calc(var(--sw) * 1.05);
    max-height: calc(100svh - 190px);
    box-shadow: 0 30px 60px -20px #000c, 0 4px 8px #0006;
  }
  /* Foil sheen: a thin iridescent band that slides with the tilt. */
  .holo {
    position: absolute;
    inset: 0;
    pointer-events: none;
    mix-blend-mode: soft-light;
    opacity: 0;
    background: linear-gradient(115deg, transparent 30%, #ffd9a8 42%, #b8f0ff 50%, #ffc6e8 58%, transparent 70%) calc(var(--mx, 50%) * 1.4 - 20%) 0 / 250% 100%;
    transition: opacity 0.5s;
  }
  @media (hover: hover) {
    .front .lift:hover .holo {
      opacity: 0.9;
    }
  }

  /* Velvet drapes sweep in from the frame edges while the booth is lit. */
  .curtain {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: 30;
    width: min(9vw, 140px);
    pointer-events: none;
    background:
      linear-gradient(to bottom, #0006, transparent 18%, transparent 85%, #0007),
      repeating-linear-gradient(90deg, #5a0f12 0, #8e1f24 12px, #b3383a 20px, #7a1619 30px, #4a0b0e 38px);
    box-shadow: 0 0 50px 10px #0007;
    transition: transform 1.1s var(--ease-io);
  }
  .curtain.left {
    left: 0;
    transform: translateX(-110%);
    border-bottom-right-radius: 40% 12%;
  }
  .curtain.right {
    right: 0;
    transform: translateX(110%);
    border-bottom-left-radius: 40% 12%;
  }
  .curtain.drawn {
    transform: none;
  }
  /* The count, enormous and faint behind the strip, so the beat is felt across the room. */
  .beat {
    position: fixed;
    left: 50%;
    top: 54%;
    z-index: 0;
    translate: -50% -50%;
    font: 300 min(78vh, 60vw) / 1 var(--serif);
    color: var(--crimson);
    opacity: 0;
    pointer-events: none;
    animation: beat 1s var(--ease-out) both;
  }
  @keyframes beat {
    from {
      opacity: 0.22;
      scale: 1.12;
    }
    to {
      opacity: 0;
      scale: 0.94;
    }
  }
  /* The flashbulb fills the whole room for an instant. */
  .flashbulb {
    position: fixed;
    inset: 0;
    z-index: 45;
    pointer-events: none;
    background: radial-gradient(circle at 50% 45%, #fff, #fffaf0 60%, #f6e9cf);
    animation: bulb 0.9s cubic-bezier(0.1, 0.7, 0.3, 1) both;
  }
  @keyframes bulb {
    from {
      opacity: 0.92;
    }
    to {
      opacity: 0;
    }
  }
  .booting {
    font: 400 20px var(--serif);
    color: var(--fg-dim);
  }

  dialog {
    width: min(500px, calc(100vw - 32px));
    padding: 0;
    border: 0;
    border-radius: 2px;
    background: radial-gradient(120% 80% at 50% 0%, #4a0a10, #1f0306 80%);
    color: var(--fg);
    box-shadow:
      inset 0 0 0 1px #c9a15a59,
      inset 0 0 0 7px #1f0306,
      inset 0 0 0 8px #c9a15a2e,
      0 40px 80px -20px #000;
  }
  dialog[open] {
    animation: sheet 0.6s var(--ease-out);
  }
  @keyframes sheet {
    from {
      opacity: 0;
      transform: translateY(24px) rotate(-1deg);
    }
  }
  dialog::backdrop {
    background: #0d0102cc;
    backdrop-filter: blur(8px);
  }
  .sheet {
    padding: 44px 40px 36px;
  }
  .sheet h2 {
    margin: 0 0 22px;
    font: 300 46px/1 var(--serif);
    letter-spacing: -0.02em;
  }
  .sheet ol {
    padding-left: 22px;
    margin: 0 0 18px;
    display: grid;
    gap: 10px;
    line-height: 1.5;
  }
  .fine {
    font: 400 13px var(--sans);
    color: var(--fg-dim);
    margin: 0 0 22px;
  }
  .mail {
    list-style: none;
    padding: 0;
    margin: 0 0 22px;
    display: grid;
    gap: 8px;
  }
  .mail a {
    display: grid;
    grid-template-columns: 36px 1fr;
    gap: 14px;
    align-items: center;
    padding: 10px;
    border-radius: 8px;
    color: inherit;
    text-decoration: none;
  }
  .mail a:hover {
    background: #f1e9dc0d;
  }
  .mail img {
    width: 100%;
    --hole: 4px;
  }
  .mail strong {
    display: block;
    font: 600 16px var(--sans);
  }

  .st {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-top: 3px;
    font: 400 15px var(--serif);
    color: var(--fg-dim);
  }
  .st::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--brass);
  }
  .st.live::before {
    background: #3f9a52;
    animation: st-pulse 1.4s ease-in-out infinite;
  }
  @keyframes st-pulse {
    50% {
      opacity: 0.3;
    }
  }
  .st.done {
    color: var(--brass-2);
  }
  .st.done::before {
    background: var(--brass-2);
  }
  .mail small {
    font: 400 12px var(--sans);
    color: var(--fg-dim);
  }

  /* ── Phones and narrow windows: strip first, then the words, actions within thumb reach. ── */
  @media (max-width: 979px) {
    :global(:root) {
      --sw: min(calc(100vw - 40px), 400px);
    }
    .top,
    :global(html[data-lamp]) .top {
      height: 68px;
      padding-inline: 30px;
    }
    .word {
      font-size: 21px;
    }
    nav {
      gap: 14px;
    }
    nav .help {
      display: none;
    }
      .counter {
      grid-template-columns: 1fr;
      gap: 34px;
      padding: 12px 16px 48px;
      align-items: start;
    }
    .docket {
      justify-items: stretch;
    }
    .stage {
      min-width: 0;
      min-height: 0;
    }
    /* Words first where the words are the point; the object first where you act on it. */
    .counter[data-phase="review"] .stage,
    .counter[data-phase="arrival"] .stage,
    .counter[data-phase="sealing"] .stage,
    .counter[data-phase="stamping"] .stage,
    .counter[data-phase="printing"] .stage,
    .counter[data-phase="done"] .stage {
      order: -1;
    }
    .keep img {
      max-width: 100%;
      max-height: 62svh;
    }
    .curtain {
      width: 14px;
    }
  }
  @media (max-width: 480px) {
    .word {
      font-size: 19px;
    }
    .brand {
      gap: 10px;
    }
    .horn {
      width: 28px;
    }
    .sound-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .sound {
      padding: 10px 4px;
    }
    .long {
      display: none;
    }
    .short {
      display: inline;
    }
  }
</style>
