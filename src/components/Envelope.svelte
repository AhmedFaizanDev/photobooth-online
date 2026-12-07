<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { sfx } from "../lib/audio";
  import { fontsReady, postmark, wax } from "../lib/paint";
  import { booth } from "../lib/store.svelte";

  /** seal: letter goes in and is sealed. sealed: at rest. open: sealed, then opens when `opening` flips. */
  let { mode, opening = false, onopened }: { mode: "seal" | "sealed" | "open"; opening?: boolean; onopened?: () => void } = $props();

  let env: HTMLElement, letter: HTMLElement, flap: HTMLElement, seal: HTMLElement, stampEl: HTMLElement, pmEl: HTMLElement;
  let sealCanvas: HTMLCanvasElement, sealCanvas2: HTMLCanvasElement, pmCanvas: HTMLCanvasElement;
  const initial = untrack(() => mode); // the seal sequence runs once, even after the parent flips mode to "sealed"
  let flapFront = $state(initial !== "seal");
  const thumbs = $derived(booth.left);
  const today = new Date(booth.room?.createdAt ?? Date.now()); // the day it was posted, not the day it is opened
  const day = today.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase();

  // Elements vanish if the envelope unmounts mid-sequence; skip quietly rather than throw.
  const anim = (el: Element | undefined, kf: Keyframe[], o: KeyframeAnimationOptions) =>
    el?.isConnected ? el.animate(kf, { fill: "both", ...o }).finished.catch(() => {}) : Promise.resolve();
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function paintMarks() {
    await fontsReady();
    for (const cv of [sealCanvas, sealCanvas2]) {
      const s = cv.clientWidth * devicePixelRatio;
      cv.width = cv.height = s;
      wax(cv.getContext("2d")!, s / 2, s / 2, s * 0.44, booth.tier.ink);
    }
    const h = pmCanvas.clientHeight * devicePixelRatio;
    const art = postmark(h / 2.4, { top: booth.aCity.trim().toLocaleUpperCase() || "NORTH POLE POST", bottom: "DISPATCHED", day, year: String(today.getFullYear()) }, undefined, false);
    pmCanvas.width = art.width;
    pmCanvas.height = art.height;
    pmCanvas.getContext("2d")!.drawImage(art, 0, 0);
  }

  async function sealSequence() {
    const ease = "cubic-bezier(.16,1,.3,1)";
    [seal, stampEl, pmEl].forEach((e) => (e.style.opacity = "0"));
    flap.style.transform = "rotateX(180deg)";
    letter.style.transform = "translateY(-82%)";
    await anim(env, [{ transform: "translateY(60px) rotate(-3deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 700, easing: ease });
    sfx.slide(undefined, 0.9);
    await anim(letter, [{ transform: "translateY(-82%)" }, { transform: "translateY(0%)" }], { duration: 950, easing: "cubic-bezier(.65,0,.35,1)" });
    sfx.slide(undefined, 0.4);
    const closing = anim(flap, [{ transform: "rotateX(180deg)" }, { transform: "rotateX(0deg)" }], { duration: 650, easing: "cubic-bezier(.5,0,.2,1)" });
    await wait(325);
    flapFront = true;
    await closing;
    seal.style.opacity = "";
    sfx.thud(undefined, 0.8);
    anim(env, [{ transform: "translateY(0)" }, { transform: "translateY(3px)" }, { transform: "none" }], { duration: 260 });
    await anim(seal, [{ transform: "scale(1.9)", opacity: 0, filter: "blur(4px)" }, { transform: "scale(.94)", opacity: 1, filter: "none", offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], { duration: 380, easing: ease });
    await wait(180);
    stampEl.style.opacity = "";
    sfx.thud(undefined, 0.5);
    await anim(stampEl, [{ transform: "rotate(-24deg) scale(1.6)", opacity: 0 }, { transform: "rotate(5deg) scale(1)", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
    await wait(150);
    pmEl.style.opacity = "";
    sfx.thud(undefined, 0.7);
    await anim(pmEl, [{ transform: "scale(1.25)", opacity: 0 }, { transform: "scale(1)", opacity: 0.9 }], { duration: 300, easing: ease });
  }

  async function openSequence() {
    sfx.crack();
    await Promise.all([
      anim(sealCanvas, [{ transform: "none" }, { transform: "translate(-30%, 60%) rotate(-40deg)", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.5,0,.75,0)" }),
      anim(sealCanvas2, [{ transform: "none" }, { transform: "translate(30%, 70%) rotate(35deg)", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.5,0,.75,0)" }),
    ]);
    sfx.slide(undefined, 0.4);
    const opening = anim(flap, [{ transform: "rotateX(0deg)" }, { transform: "rotateX(180deg)" }], { duration: 700, easing: "cubic-bezier(.5,0,.2,1)" });
    await wait(350);
    flapFront = false;
    await opening;
    sfx.slide(undefined, 1);
    await anim(letter, [{ transform: "translateY(0%)" }, { transform: "translateY(-70%)" }], { duration: 1000, easing: "cubic-bezier(.65,0,.35,1)" });
    await anim(env, [{ transform: "none", opacity: 1 }, { transform: "translateY(30px) scale(.96)", opacity: 0 }], { duration: 450, easing: "ease-in" });
    onopened?.();
  }

  onMount(() => {
    paintMarks().then(() => {
      if (initial === "seal") sealSequence();
    });
  });

  let started = false;
  $effect(() => {
    if (opening && !started) {
      started = true;
      openSequence();
    }
  });
</script>

<div class="env" class:rest={mode === "sealed"} class:arrive={initial === "sealed"} bind:this={env} style:--ink={booth.tier.ink}>
  <div class="back"></div>
  <div class="letter" bind:this={letter}>
    {#each thumbs as src, i (i)}
      <span class="thumb">{#if src}<img {src} alt="" />{/if}</span>
    {/each}
  </div>
  <div class="pocket">
    <div class="address">
      <span class="tag">To</span>
      <span class="name">{(booth.role === "b" ? booth.bName : booth.toName) || "Someone dear"}</span>
      <span class="from">from {booth.aName || "a friend"}{booth.aCity ? ", " + booth.aCity : ""}</span>
    </div>
    <span class="airmail">Par avion · Air mail</span>
  </div>
  <div class="flap" class:front={flapFront} bind:this={flap}></div>
  <div class="stamp" bind:this={stampEl}><img class="perf" src="/stamps/plate-{booth.tier.plate}.jpg" alt="" /></div>
  <div class="pm" bind:this={pmEl}><canvas bind:this={pmCanvas}></canvas></div>
  <button class="seal" bind:this={seal} disabled={mode !== "open" || opening} onclick={() => booth.breakSeal()} aria-label="Break the seal">
    <canvas class="half l" bind:this={sealCanvas}></canvas>
    <canvas class="half r" bind:this={sealCanvas2}></canvas>
  </button>
</div>

<style>
  .env {
    --ew: min(calc(var(--sw) * 1.02), 400px);
    position: relative;
    width: var(--ew);
    aspect-ratio: 0.68;
    perspective: 1600px;
    filter: drop-shadow(0 30px 40px #000a) drop-shadow(0 4px 6px #0006);
  }
  .rest {
    transition: transform 0.6s var(--ease-out);
  }
  .arrive {
    animation: settle 1s var(--ease-out) both;
  }
  .rest:hover {
    transform: translateY(-6px) rotate(-1deg);
  }
  @keyframes settle {
    from {
      transform: translateY(20px) rotate(2deg);
      opacity: 0;
    }
  }
  .back,
  .pocket,
  .flap {
    position: absolute;
    inset: 0;
    border-radius: 3px;
    background-color: var(--kraft);
    background-image:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='k'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.6' numOctaves='4'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .12 0 0 0 .35 0'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23k)'/%3E%3C/svg%3E");
  }
  .back {
    background-color: #b4976a;
  }
  .letter {
    position: absolute;
    z-index: 1;
    left: 17%;
    right: 17%;
    top: 7%;
    bottom: 5%;
    display: grid;
    gap: 3%;
    padding: 6%;
    align-content: start;
    background: linear-gradient(170deg, #f7f1e6, #ebe1cf);
    box-shadow: 0 2px 6px #0004;
  }
  .thumb {
    display: block;
    aspect-ratio: 4 / 3;
    background: #222;
    overflow: hidden;
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .pocket {
    z-index: 2;
    clip-path: polygon(0 0, 50% 56%, 100% 0, 100% 100%, 0 100%);
    background-color: #cdb287;
    box-shadow: inset 0 -30px 60px -30px #6b4e2580;
  }
  .pocket::before {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to bottom right, transparent 49.7%, #0000001c 50%, transparent 50.3%) 0 0 / 50% 56% no-repeat,
      linear-gradient(to bottom left, transparent 49.7%, #0000001c 50%, transparent 50.3%) 100% 0 / 50% 56% no-repeat;
  }
  .pocket::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 9px;
    background: repeating-linear-gradient(-45deg, var(--crimson) 0 12px, #f1e6d2 12px 18px, var(--pine) 18px 30px, #f1e6d2 30px 36px);
  }
  .address {
    position: absolute;
    left: 10%;
    right: 46%;
    bottom: 13%;
    display: grid;
    gap: 2px;
    color: var(--ink);
  }
  .tag {
    font: 500 calc(var(--ew) * 0.03) var(--cond);
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: var(--crimson);
  }
  .name {
    font: 400 calc(var(--ew) * 0.062) / 1.1 var(--serif);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border-bottom: 1px solid #1c1a1740;
    padding-bottom: 4px;
  }
  .from {
    font: 400 calc(var(--ew) * 0.032) var(--mono);
    color: #3f3a32;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .airmail {
    position: absolute;
    left: 10%;
    bottom: 5.5%;
    font: 500 calc(var(--ew) * 0.026) var(--cond);
    letter-spacing: 0.3em;
    text-transform: uppercase;
    color: #26405f;
  }
  .flap {
    z-index: 0;
    height: 58%;
    clip-path: polygon(0 0, 100% 0, 50% 100%);
    transform-origin: 50% 0;
    background-color: #c3a678;
    box-shadow: inset 0 40px 50px -40px #ffffff30;
    backface-visibility: visible;
  }
  .flap.front {
    z-index: 3;
  }
  .stamp {
    position: absolute;
    z-index: 4;
    right: 8%;
    bottom: 10%;
    width: 21%;
    rotate: 5deg;
  }
  .stamp img {
    display: block;
    width: 100%;
    --hole: 6px;
    filter: drop-shadow(0 1px 1px #0005);
  }
  .pm {
    position: absolute;
    z-index: 5;
    right: 17%;
    bottom: 13%;
    height: 21%;
    aspect-ratio: 1;
    rotate: -12deg;
    pointer-events: none;
    mix-blend-mode: multiply;
  }
  .pm canvas {
    width: 100%;
    height: 100%;
  }
  .seal {
    position: absolute;
    z-index: 6;
    left: 50%;
    top: 56%;
    width: 24%;
    aspect-ratio: 1;
    translate: -50% -50%;
    padding: 0;
    border: 0;
    background: none;
    border-radius: 50%;
    filter: drop-shadow(0 3px 3px #0007);
  }
  .seal:not(:disabled) {
    cursor: pointer;
    animation: beckon 2.4s 1s ease-in-out infinite;
  }
  .seal:not(:disabled):hover {
    animation-play-state: paused;
    scale: 1.06;
  }
  @keyframes beckon {
    0%,
    100% {
      scale: 1;
    }
    50% {
      scale: 1.07;
      filter: drop-shadow(0 3px 3px #0007) drop-shadow(0 0 18px #e3c88e88);
    }
  }
  .half {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .half.l {
    clip-path: polygon(0 0, 54% 0, 44% 40%, 56% 62%, 46% 100%, 0 100%);
  }
  .half.r {
    clip-path: polygon(54% 0, 100% 0, 100% 100%, 46% 100%, 56% 62%, 44% 40%);
  }
  /* An unbroken seal asks to be pressed. */
  .seal:enabled::after {
    content: "";
    position: absolute;
    inset: -14%;
    border-radius: 50%;
    border: 2px solid #f3ecdf99;
    animation: invite 2.2s var(--ease-out) infinite;
    pointer-events: none;
  }
  @keyframes invite {
    from {
      scale: 0.8;
      opacity: 0.9;
    }
    to {
      scale: 1.5;
      opacity: 0;
    }
  }
</style>
