<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import { tilt } from "../lib/actions";
  import { preview, sfx, unlock } from "../lib/audio";
  import { SONGS } from "../lib/songs";
  import { booth, type Format } from "../lib/store.svelte";
  import { TIERS } from "../lib/tiers";
  import Typewriter from "./Typewriter.svelte";

  const formats: { id: Format; name: string; dims: string }[] = [
    { id: "strip", name: "Photo strip", dims: "4 by 6 inches, 600 dpi" },
    { id: "wallet", name: "Wallet print", dims: "Fits behind a phone case" },
    { id: "story", name: "Story card", dims: "Portrait, for sharing" },
  ];
  // Where each stamp lies on the desk: dropped loosely, never in a row.
  const lie = [
    { r: -7, x: 0, y: 6 },
    { r: 5, x: 8, y: -4 },
    { r: -2, x: -4, y: 10 },
  ];

  function choose(id: (typeof TIERS)[number]["id"]) {
    unlock();
    const t = TIERS.find((t) => t.id === id)!;
    sfx.thud(undefined, 0.45);
    preview(SONGS[t.song]);
    booth.tierId = id;
  }

  // Typing on the tag sounds like typing on a tag.
  function clack(e: Event) {
    unlock();
    if ((e as InputEvent).inputType?.startsWith("insert")) sfx.clack();
  }

  const view = $derived(
    booth.phase === "landing" ? "tiers"
    : booth.phase === "booth" && booth.camStatus === "live" ? "prompt"
    : booth.phase === "done" || booth.phase === "printing" ? "formats"
    : "card",
  );
</script>

{#key view}
  <div class="tele" class:caption={view === "prompt"} in:fly={{ y: 14, duration: 700, delay: 200 }} out:fade={{ duration: 150 }}>
    {#if view === "tiers"}
      <h2 class="ask">Who is it for?</h2>
      <div class="tiers" role="radiogroup" aria-label="Who the dispatch is for">
        {#each TIERS as t, i (t.id)}
          <button
            class="tier"
            role="radio"
            aria-checked={booth.tierId === t.id}
            style:--r="{lie[i].r}deg"
            style:--x="{lie[i].x}px"
            style:--y="{lie[i].y}px"
            style:--ink={t.ink}
            style:animation-delay="{450 + i * 140}ms"
            onclick={() => choose(t.id)}
            onpointerenter={() => sfx.tick()}
          >
            <span class="art" use:tilt={12}><img class="perf" src="/stamps/plate-{t.plate}.jpg" alt="" /></span>
            <strong>{t.name}</strong>
          </button>
        {/each}
      </div>
      {#key booth.tierId}<p class="carol" in:fly={{ y: 6, duration: 500 }}>{booth.tier.line} Set to <em>{booth.tier.songTitle}</em>.</p>{/key}

      <div class="tag">
        <span class="eyelet" aria-hidden="true"></span>
        <label><span>From</span><input bind:value={booth.aName} oninput={clack} maxlength="40" placeholder="your name" autocomplete="given-name" /></label>
        <label><span>In</span><input bind:value={booth.aCity} oninput={clack} maxlength="40" placeholder="London" /></label>
        <label class="wide"><span>To</span><input bind:value={booth.toName} oninput={clack} maxlength="40" placeholder="their name" /></label>
        <label class="wide"><span>P.S.</span><input bind:value={booth.note} oninput={clack} maxlength="140" placeholder="Wish you were here for this one." /></label>
      </div>
    {:else if view === "prompt"}
      {#if booth.prompt}
        {@const row = booth.prompt.row}
        {#key row}
          <p class="lyric" in:fly={{ y: 8, duration: 600 }}>{booth.tier.lyrics[row]}</p>
          {#if booth.role === "b"}<p class="theirs" in:fade>{booth.aName || "They"} {booth.tier.prompts[row][0].replace(/^./, (c) => c.toLowerCase())}</p>{/if}
          <p class="prompt"><Typewriter text={booth.tier.prompts[row][booth.role === "a" ? 0 : 1]} at={booth.prompt.at} /></p>
        {/key}
      {:else}
        <p class="prompt">Find your light…</p>
      {/if}
      <div class="perfs" aria-hidden="true">
        {#each [0, 1, 2, 3] as i (i)}
          <span class:on={booth.row === null ? !!booth.mine[i] : i < booth.row} class:now={booth.row === i}></span>
        {/each}
      </div>
      <p class="lens">Eyes on the lens, not the screen.</p>
      <button class="link stop" onclick={() => booth.abort()}>Stop</button>
    {:else if view === "formats"}
      <h2 class="ask">Your keepsakes</h2>
      <div class="formats" role="radiogroup" aria-label="Keepsake format">
        {#each formats as f, i (f.id)}
          <button class="format" role="radio" aria-checked={booth.format === f.id} disabled={booth.phase !== "done"} style:animation-delay="{i * 90}ms" onclick={() => booth.choose(f.id)}>
            <span class="thumb">{#if booth.prints[f.id]}<img src={booth.prints[f.id]} alt="" />{/if}</span>
            <span class="txt"><strong>{f.name}</strong><small>{f.dims}</small></span>
          </button>
        {/each}
      </div>
    {:else if booth.phase !== "boot"}
      <div class="card">
        <img class="perf" src="/stamps/plate-{booth.tier.plate}.jpg" alt="" />
        <div>
          <strong>{booth.tier.songTitle}</strong>
          <small>{booth.tier.arrangement}</small>
        </div>
      </div>
      {#if booth.note}<blockquote>“{booth.note}”<cite>{booth.aName ? "— " + booth.aName : ""}</cite></blockquote>{/if}
      {#if booth.phase === "sent"}
        <ol class="next">
          <li>They open your link and break the seal.</li>
          <li>Your four frames wait on the left; they pose on the right, to the same carol.</li>
          <li>The strip is postmarked and prints here for you too.</li>
        </ol>
      {/if}
    {/if}
  </div>
{/key}

<style>
  .tele {
    max-width: 340px;
    margin-left: auto;
  }
  .ask {
    margin: 0 0 6px;
    font: 400 26px/1.1 var(--serif);
    letter-spacing: -0.02em;
  }
  .tiers {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    margin-top: 14px;
  }
  .tier {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 8px 2px 6px;
    border: 0;
    background: none;
    translate: var(--x) var(--y);
    animation: drop-on 0.9s var(--ease-spring) both;
  }
  @keyframes drop-on {
    from {
      opacity: 0;
      transform: translateY(-60px) rotate(calc(var(--r) * -3)) scale(1.3);
    }
  }
  .art {
    display: block;
    width: 82%;
    rotate: var(--r);
    transform: perspective(500px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transition:
      transform 0.4s var(--ease-out),
      rotate 0.6s var(--ease-spring),
      scale 0.6s var(--ease-spring),
      filter 0.6s;
    filter: drop-shadow(0 6px 8px #000a) saturate(0.75) brightness(0.85);
  }
  .art img {
    display: block;
    width: 100%;
    --hole: 6px;
  }
  .tier:hover .art {
    filter: drop-shadow(0 12px 14px #000a) saturate(0.9);
    scale: 1.04;
  }
  /* The chosen stamp is lifted off the desk and squared up, as if picked for the envelope. */
  .tier[aria-checked="true"] .art {
    rotate: 0deg;
    scale: 1.12;
    filter: drop-shadow(0 18px 18px #000c) saturate(1);
  }
  .tier strong {
    font: 450 15px/1.2 var(--serif);
    color: var(--fg-dim);
    transition: color 0.4s;
  }
  .tier[aria-checked="true"] strong {
    color: var(--fg);
    text-decoration: underline 1px var(--accent);
    text-underline-offset: 5px;
  }
  .carol {
    margin: 16px 0 0;
    min-height: 3em;
    font: italic 400 15px/1.45 var(--serif);
    color: var(--fg-dim);
  }
  .carol em {
    color: var(--fg);
  }

  /* The address goes on a kraft luggage tag, tied on with twine. */
  .tag {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 16px;
    margin-top: 22px;
    padding: 18px 20px 16px 46px;
    color: var(--ink);
    background:
      radial-gradient(120% 90% at 20% 0%, #e2c99f, transparent 70%),
      linear-gradient(160deg, #d4b88a, #c2a274);
    clip-path: polygon(22px 0, 100% 0, 100% 100%, 22px 100%, 0 calc(100% - 22px), 0 22px);
    filter: drop-shadow(0 12px 16px #0009);
    rotate: -1.5deg;
    transform-origin: 0 50%;
    animation: swing 1.4s 0.9s var(--ease-spring) both;
  }
  .tag::before {
    content: "";
    position: absolute;
    inset: 0;
    opacity: 0.35;
    mix-blend-mode: multiply;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='k'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.6' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .3 0 0 0 0 .2 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23k)'/%3E%3C/svg%3E");
    pointer-events: none;
  }
  @keyframes swing {
    from {
      opacity: 0;
      transform: rotate(-14deg) translateX(-20px);
    }
  }
  .eyelet {
    position: absolute;
    left: 14px;
    top: 50%;
    width: 14px;
    height: 14px;
    translate: 0 -50%;
    border-radius: 50%;
    background: var(--felt-1);
    box-shadow: 0 0 0 3px #b8955a, 0 0 0 4px #0003;
  }
  .wide {
    grid-column: 1 / -1;
  }
  label {
    position: relative;
    display: flex;
    align-items: baseline;
    gap: 10px;
    border-bottom: 1px solid #1c1a1740;
  }
  label span {
    flex: none;
    font: italic 400 14px var(--serif);
    color: #5a4529;
  }
  input {
    width: 100%;
    min-width: 0;
    padding: 7px 0 5px;
    border: 0;
    background: transparent;
    font: 400 16px var(--mono);
    color: var(--ink);
    outline: none;
  }
  input::placeholder {
    color: #1c1a1755;
  }
  label:focus-within {
    border-color: var(--crimson);
  }

  /* While shooting, the telegraph becomes a caption under the webcam so eyes stay near the lens. */
  .caption {
    position: fixed;
    top: 74px;
    left: 50%;
    z-index: 35;
    width: min(680px, calc(100vw - 2 * min(9vw, 140px) - 40px));
    max-width: none;
    margin: 0;
    translate: -50% 0;
    text-align: center;
  }
  .caption .perfs {
    justify-content: center;
  }
  .lens {
    margin: 10px 0 0;
    font: italic 400 13px var(--serif);
    color: var(--fg-dim);
  }
  .caption .stop {
    position: fixed;
    left: 50%;
    bottom: 22px;
    translate: -50% 0;
    margin: 0;
  }
  .lyric {
    margin: 0;
    font: italic 400 17px var(--serif);
    color: var(--fg-dim);
  }
  .theirs {
    margin: 14px 0 0;
    font: 400 13px var(--mono);
    color: var(--fg-dim);
  }
  .prompt {
    margin: 6px 0 0;
    min-height: 1.3em;
    font: 700 clamp(20px, 2.1vw, 30px) / 1.2 var(--mono);
    letter-spacing: -0.01em;
    color: var(--fg);
  }
  .perfs {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
  .perfs span {
    width: 34px;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--fg) 18%, transparent);
    transition: background 0.4s;
  }
  .perfs .now {
    background: var(--accent);
    animation: pulse 1.2s ease-in-out infinite;
  }
  .perfs .on {
    background: var(--fg);
    animation: none;
  }
  @keyframes pulse {
    50% {
      opacity: 0.4;
    }
  }

  .stop {
    margin-top: 30px;
  }
  .formats {
    display: grid;
    gap: 10px;
    margin-top: 18px;
  }
  .format {
    display: grid;
    grid-template-columns: 54px 1fr;
    gap: 14px;
    align-items: center;
    padding: 10px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    text-align: left;
    box-shadow: inset 0 0 0 1px var(--rule);
    transition: background 0.3s, box-shadow 0.3s;
    animation: deal 0.8s var(--ease-out) both;
  }
  .format strong {
    display: block;
    font: 450 17px/1.2 var(--serif);
  }
  .format small {
    display: block;
    margin-top: 2px;
    font: italic 400 13px/1.35 var(--serif);
    color: var(--fg-dim);
  }
  .format[aria-checked="true"] {
    background: #ffffff0f;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brass) 70%, transparent);
  }
  .format:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .thumb {
    display: grid;
    place-items: center;
    height: 64px;
    border-radius: 3px;
    background: #ffffff10;
    overflow: hidden;
  }
  .thumb img {
    max-width: 100%;
    max-height: 100%;
  }

  .card {
    display: grid;
    grid-template-columns: 54px 1fr;
    gap: 16px;
    align-items: center;
    margin-top: 18px;
  }
  .card img {
    width: 100%;
    rotate: -3deg;
    filter: drop-shadow(0 4px 6px #0008);
  }
  .card strong {
    display: block;
    font: 450 20px var(--serif);
  }
  .card small {
    font: italic 400 14px var(--serif);
    color: var(--fg-dim);
  }
  blockquote {
    margin: 26px 0 0;
    padding-left: 16px;
    border-left: 2px solid var(--accent);
    font: italic 400 21px/1.35 var(--serif);
  }
  cite {
    display: block;
    margin-top: 8px;
    font: 400 13px var(--mono);
    color: var(--fg-dim);
  }
  .next {
    margin: 28px 0 0;
    padding: 0;
    list-style: none;
    counter-reset: n;
    display: grid;
    gap: 14px;
  }
  .next li {
    counter-increment: n;
    display: grid;
    grid-template-columns: 26px 1fr;
    font-size: 15px;
    line-height: 1.5;
    color: var(--fg-dim);
  }
  .next li::before {
    content: counter(n, upper-roman);
    font: italic 400 15px var(--serif);
    color: var(--accent);
  }
  @media (max-width: 979px) {
    .tele {
      max-width: none;
      margin: 0;
    }
    .caption {
      top: 64px;
      width: calc(100vw - 48px);
    }
    .lens {
      display: none;
    }
    .art {
      width: 64%;
    }
    .formats {
      grid-template-columns: repeat(3, 1fr);
    }
    .format {
      grid-template-columns: 1fr;
      text-align: center;
    }
    .format small {
      display: none;
    }
    .format strong {
      font-size: 14px;
    }
  }
</style>
