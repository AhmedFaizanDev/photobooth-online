<script lang="ts">
  /**
   * The front page, set like a magazine cover: your city and a far one, enormous,
   * with the strip standing between them. The far city keeps changing, with its clock.
   */
  import { cubicIn, cubicOut } from "svelte/easing";
  import { fly } from "svelte/transition";
  import { magnetic, radios, tilt } from "../lib/actions";
  import { preview, sfx, unlock } from "../lib/audio";
  import { dispatches } from "../lib/api";
  import { clock, runClock } from "../lib/clock.svelte";
  import { SONGS } from "../lib/songs";
  import { booth } from "../lib/store.svelte";
  import { TIERS } from "../lib/tiers";
  import Strip from "./Strip.svelte";

  $effect(() => runClock(4200));

  const here = $derived(booth.aCity || clock.hereCity);
  const there = $derived(clock.there);
  const km = $derived(clock.km(there[2], there[3]));
  let field: HTMLInputElement;
  const sky = $derived([clock.sky(clock.here), clock.sky(there[1])]);
  // Size each name by its longest word so "Reykjavík" and "Lagos" both fill the column.
  const longest = (s: string) => Math.max(5, ...s.split(" ").map((w) => w.length));
  const outstanding = dispatches.all().length;

  function choose(id: (typeof TIERS)[number]["id"]) {
    unlock();
    sfx.thud(undefined, 0.45);
    preview(SONGS[TIERS.find((t) => t.id === id)!.song]);
    booth.tierId = id;
  }
  const rollIn = (_: Element) => ({ duration: 1100, easing: cubicOut, css: (t: number) => `transform: translateY(${(1 - t) * 104}%); opacity: ${t}` });
  const rollOut = (_: Element) => ({ duration: 600, easing: cubicIn, css: (t: number) => `transform: translateY(${(t - 1) * 70}%); opacity: ${t}` });
</script>

<main class="cover" inert={booth.lamp} class:lit={booth.lamp}>
  <div class="city here" style:--glow={sky[0].color}>
    <p class="when"><i style:background={sky[0].color}></i>Here <time>{clock.time(clock.here)}</time><button class="fix" onclick={() => field.select()}>Not here?</button></p>
    <h2 class="name" style:--n={longest(here)}>
      <!-- Your city, set enormous and typed straight into: it goes on the strip and the postmark. -->
      <input class="in" bind:this={field} bind:value={booth.aCity} placeholder={clock.hereCity} size={Math.max(3, here.length)} maxlength="24" spellcheck="false" autocomplete="address-level2" aria-label="Your city" onchange={() => booth.keepCity(booth.aCity)} onkeydown={(e) => e.key === "Enter" && field.blur()} />
    </h2>
  </div>

  <!-- The post's flight path, arcing over the strip from your city to theirs. -->
  <svg class="route" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="gilt" x1="0" x2="1">
        <stop offset="0" stop-color="#c9a15a" stop-opacity="0" /><stop offset=".25" stop-color="#ecd39a" /><stop offset=".75" stop-color="#c9a15a" /><stop offset="1" stop-color="#c9a15a" stop-opacity="0" />
      </linearGradient>
      <radialGradient id="spark"><stop offset="0" stop-color="#fff6dd" /><stop offset=".35" stop-color="#ecd39a" /><stop offset="1" stop-color="#ecd39a" stop-opacity="0" /></radialGradient>
    </defs>
    <path id="flight" d="M 330 262 C 430 -70, 1030 -90, 1080 548" fill="none" stroke="url(#gilt)" stroke-width="1.2" stroke-dasharray="2 7" />
    <circle r="9" fill="url(#spark)"><animateMotion dur="7s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"><mpath href="#flight" /></animateMotion></circle>
  </svg>

  <div class="stand"><Strip /></div>

  <div class="seal" aria-hidden="true">
    <svg viewBox="0 0 200 200">
      <path id="ring" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" fill="none" />
      <text><textPath href="#ring" textLength="488">NORTH POLE POST ✦ A PHOTO BOOTH BY POST ✦ TWO CITIES, ONE STRIP ✦</textPath></text>
    </svg>
    <b>NP</b>
  </div>

  <div class="city there" aria-live="off" style:--glow={sky[1].color}>
    <p class="when"><i style:background={sky[1].color}></i>There {#key there[0]}<time in:fly={{ y: 6, duration: 500 }}>{clock.time(there[1])}</time>{/key}</p>
    <h2 class="name roll" style:--n={longest(there[0])}>
      {#key there[0]}<span class="foil" in:rollIn out:rollOut>{#each there[0] as ch, i (i)}<span class="ch" style:--i={i} style:animation-delay="{i * 45}ms">{ch}</span>{/each}</span>{/key}
    </h2>
    {#key there[0]}<p class="apart" in:fly={{ y: 8, duration: 700, delay: 250 }}>{clock.gap(there[1])}{#if km}<span>·</span>{km.toLocaleString("en-GB")} km from {here}{/if}</p>{/key}
  </div>

  <section class="pitch">
    <p class="kicker">A photo booth, by post</p>
    <h1>Pose here. They pose there. It prints for you both.</h1>
    <p class="body">Take four frames to a carol and post the strip half-finished. Your person fills in the other half, from wherever they are.</p>
    <div class="tiers" role="radiogroup" aria-label="Who is it for?" use:radios>
      {#each TIERS as t (t.id)}
        <button class="tier" role="radio" aria-checked={booth.tierId === t.id} onclick={() => choose(t.id)} onpointerenter={() => sfx.tick()}>
          <span class="art" use:tilt={12}><img class="perf" src="/stamps/plate-{t.plate}.jpg" alt="" /></span>
          <span class="tname">{t.name}</span>
        </button>
      {/each}
    </div>
    {#key booth.tierId}<p class="carol" in:fly={{ y: 4, duration: 400 }}>{booth.tier.line} Set to {booth.tier.songTitle}.</p>{/key}
  </section>

  <div class="act">
    <button class="btn" use:magnetic onclick={() => booth.start()}>Open the booth</button>
    <p class="aside">No sign-up. Photos stay on this device.</p>
    {#if outstanding}
      <button class="pending" onclick={() => dispatchEvent(new Event("npp:mail"))}>
        {outstanding === 1 ? "One dispatch is" : `${outstanding} dispatches are`} out with the post. <u>Check on {outstanding === 1 ? "it" : "them"}</u>
      </button>
    {/if}
  </div>
</main>

<style>
  .cover {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--sw) minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    grid-template-areas:
      "here  stand seal"
      "pitch stand there"
      "act   stand there";
    column-gap: clamp(28px, 3.4vw, 56px);
    max-width: 1680px;
    min-height: calc(100svh - 84px);
    margin: 0 auto;
    padding: 0 clamp(24px, 4vw, 64px) 40px;
    transition:
      opacity 0.6s var(--ease-io),
      scale 0.9s var(--ease-io),
      filter 0.6s;
  }
  .cover.lit {
    opacity: 0;
    scale: 0.94;
    filter: blur(6px);
  }
  .stand {
    grid-area: stand;
    z-index: 2;
    align-self: center;
    rotate: -1.4deg;
    animation: stand 1.6s 0.15s var(--ease-out) both;
  }
  @keyframes stand {
    from {
      opacity: 0;
      transform: translateY(60px) rotate(4deg);
    }
  }

  /* A gilt seal in the empty corner, turning slowly like a record label. */
  .seal {
    grid-area: seal;
    justify-self: end;
    align-self: start;
    display: grid;
    place-items: center;
    width: 132px;
    margin-top: 2vh;
    color: var(--brass);
    animation: fade-up 1.2s 1.2s var(--ease-out) both;
  }
  .seal > * {
    grid-area: 1 / 1;
  }
  .seal svg {
    width: 100%;
    overflow: visible;
    animation: spin 60s linear infinite;
  }
  .seal text {
    font: 600 11.5px var(--sans);
    letter-spacing: 0.2em;
    fill: currentColor;
  }
  .seal b {
    display: grid;
    place-items: center;
    width: 76px;
    aspect-ratio: 1;
    border-radius: 50%;
    border: 1px solid #c9a15a66;
    font: 400 30px/1 var(--serif);
    letter-spacing: 0.02em;
    background: var(--foil);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }

  /* ── The two cities ── */
  .city {
    position: relative;
    container-type: inline-size;
    z-index: 1;
  }
  /* Each name sits in the light of its own sky: dawn rose, noon cream, night blue. */
  .city::before {
    content: "";
    position: absolute;
    inset: -30% -20%;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(closest-side, color-mix(in srgb, var(--glow) 26%, transparent), transparent);
    filter: blur(20px);
    transition: background 1.5s;
  }
  .here {
    grid-area: here;
    align-self: start;
    text-align: right;
    margin-right: -22px;
    padding-top: 2vh;
  }
  .there {
    grid-area: there;
    align-self: center;
    margin-left: -22px;
    padding-top: 18vh;
  }
  .name {
    margin: 0;
    font: 300 min(200px, calc(100cqi / (var(--n) * 0.43))) / 0.84 var(--serif);
    letter-spacing: -0.035em;
    color: var(--fg);
    text-wrap: balance;
  }
  .here .in {
    display: inline-block;
    max-width: 100%;
    padding: 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: none;
    font: inherit;
    letter-spacing: inherit;
    color: inherit;
    text-align: inherit;
    field-sizing: content;
    outline: none;
    caret-color: var(--brass-2);
    transition: border-color 0.4s;
    animation: rise-in 1.5s 0.3s var(--ease-out) both;
  }
  .here .in:hover,
  .here .in:focus {
    border-bottom-color: #c9a15a66;
  }
  .here .in::placeholder {
    color: var(--fg);
    opacity: 1;
  }
  .fix {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    letter-spacing: inherit;
    color: #f1e9dc66;
    text-decoration: underline;
    text-underline-offset: 3px;
    transition: color 0.3s;
  }
  .fix:hover {
    color: var(--brass-2);
  }
  .apart {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin: 16px 0 0;
    font: 400 19px/1.3 var(--serif);
    color: var(--fg-dim);
  }
  .apart span {
    color: var(--brass);
  }
  .route {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    pointer-events: none;
    overflow: visible;
    animation: fade-up 2s 1.4s var(--ease-out) both;
  }
  @keyframes rise-in {
    from {
      opacity: 0;
      transform: translateX(-6%);
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 -10% 0 0);
    }
  }
  .roll {
    display: grid;
    overflow: hidden;
    padding: 0.06em 0 0.14em;
    margin: -0.06em 0 -0.14em;
  }
  .roll > * {
    grid-area: 1 / 1;
  }
  /* Each letter of the far city tumbles in a beat after the one before, like a departures board. */
  .ch {
    display: inline-block;
    white-space: pre;
    animation: flap 0.9s var(--ease-out) both;
  }
  @keyframes flap {
    from {
      transform: translateY(60%) rotateX(-80deg);
      opacity: 0;
    }
  }
  /* Foil is laid letter by letter (each letter turns on its own), the sheen offset along the word. */
  .foil .ch {
    background: var(--foil);
    background-size: 400% 100%;
    background-position: calc(var(--i) * 12%) 0;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .when {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin: 0 0 14px;
    font: 600 11px/1 var(--sans);
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: var(--brass);
    animation: fade-up 1s 0.8s var(--ease-out) both;
  }
  .here .when {
    justify-content: flex-end;
  }
  .when i {
    align-self: center;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    box-shadow:
      0 0 0 1px #f1e9dc40,
      0 0 12px currentColor;
  }
  .when time {
    font: 400 21px/1 var(--serif);
    letter-spacing: 0;
    text-transform: none;
    color: var(--fg);
  }
  @keyframes fade-up {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }

  /* ── The pitch, set small against the big type ── */
  .pitch {
    grid-area: pitch;
    align-self: end;
    max-width: 400px;
    animation: fade-up 1.1s 0.9s var(--ease-out) both;
  }
  .kicker {
    margin: 0 0 14px;
    font: 600 11px/1 var(--sans);
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: var(--brass);
  }
  h1 {
    margin: 0 0 14px;
    font: 400 clamp(26px, 2.3vw, 36px) / 1.08 var(--serif);
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  .body {
    margin: 0 0 22px;
    font: 400 15px/1.55 var(--sans);
    color: var(--fg-dim);
    max-width: 38ch;
  }
  .tiers {
    display: flex;
    gap: 18px;
  }
  .tier {
    display: grid;
    justify-items: center;
    gap: 9px;
    width: 84px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--fg-dim);
    transition: color 0.3s;
  }
  .art {
    display: block;
    width: 56px;
    transition:
      translate 0.5s var(--ease-spring),
      filter 0.4s;
    filter: saturate(0.55) brightness(0.72);
  }
  .art img {
    display: block;
    width: 100%;
    --hole: 5px;
  }
  .tier:hover .art {
    filter: saturate(0.85) brightness(0.9);
  }
  .tier[aria-checked="true"] {
    color: var(--fg);
  }
  .tier[aria-checked="true"] .art {
    translate: 0 -6px;
    filter: drop-shadow(0 10px 14px #0009);
  }
  .tname {
    position: relative;
    font: 500 10.5px/1.25 var(--sans);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    text-align: center;
  }
  .tier[aria-checked="true"] .tname::after {
    content: "";
    position: absolute;
    left: 20%;
    right: 20%;
    bottom: -7px;
    height: 1px;
    background: var(--foil);
  }
  .carol {
    margin: 22px 0 0;
    font: 400 17px/1.35 var(--serif);
    color: var(--fg-dim);
    min-height: 2.7em;
  }

  .act {
    grid-area: act;
    padding-top: 26px;
    animation: fade-up 1.1s 1.05s var(--ease-out) both;
  }
  .aside {
    margin: 14px 0 0;
    font: 400 12px/1.4 var(--sans);
    color: var(--fg-dim);
    opacity: 0.8;
  }
  .pending {
    margin-top: 12px;
    padding: 0;
    border: 0;
    background: none;
    font: 400 13px/1.4 var(--sans);
    color: var(--fg-dim);
    text-align: left;
  }
  .pending u {
    color: var(--accent);
    text-underline-offset: 3px;
  }

  /* ── Phones: the two cities and the strip fill the first screen; the button stays in reach. ── */
  @media (max-width: 979px) {
    .cover {
      grid-template-columns: 1fr;
      grid-template-rows: none;
      grid-template-areas: "here" "stand" "there" "pitch" "act";
      padding: 0 20px 20px;
      min-height: 0;
    }
    .here,
    .there {
      margin: 0;
      padding: 0;
      text-align: left;
      position: relative;
      z-index: 3;
    }
    .here {
      margin-bottom: -2px;
    }
    .there {
      margin-top: -6px;
    }
    .seal,
    .route {
      display: none;
    }
    .apart {
      justify-content: flex-end;
      margin-top: 2px;
      font-size: 14px;
    }
    .there {
      flex-wrap: wrap;
    }
    .there .apart {
      flex-basis: 100%;
    }
    .there {
      margin-top: -0.2em;
      text-align: right;
      justify-self: end;
      width: 100%;
    }
    /* The clock sits beside the name, not above it, to keep the first screen for the strip. */
    .city {
      display: flex;
      align-items: flex-end;
      gap: 14px;
    }
    .there {
      justify-content: flex-end;
    }
    .city .when {
      flex: none;
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
      margin: 0 0 0.9em;
    }
    .here .when {
      order: 2;
    }
    .there .when {
      align-items: flex-end;
    }
    .name {
      font-size: min(96px, calc(100cqi / (var(--n) * 0.46)));
    }
    .here .name {
      margin-bottom: 0;
    }
    .stand {
      --sw: min(calc(100vw - 110px), calc((100svh - 380px) / 1.5));
      justify-self: center;
      margin: 4px 0;
    }
    .pitch {
      margin-top: 36px;
      max-width: none;
    }
    .act {
      position: sticky;
      bottom: 0;
      z-index: 5;
      margin: 0 -20px;
      padding: 16px 20px calc(14px + env(safe-area-inset-bottom));
      background: linear-gradient(transparent, #1a0205e6 30%);
    }
    .act .btn {
      width: 100%;
    }
    .aside {
      text-align: center;
    }
  }
</style>
