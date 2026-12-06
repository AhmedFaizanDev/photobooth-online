<script lang="ts">
  /** The lit booth: one row of the strip, life-size across the seam, with the cue printed above the lens. */
  import { fade, fly } from "svelte/transition";
  import { booth } from "../lib/store.svelte";
  import Live from "./Live.svelte";
  import Typewriter from "./Typewriter.svelte";

  const own = $derived(booth.role === "a" ? 0 : 1);
  const row = $derived(booth.row ?? 0);
  const partner = $derived(booth.role === "b" ? booth.left[row] : null);
  const ghost = $derived(booth.count !== 1 ? partner : null);
  const them = $derived(booth.role === "a" ? booth.toName || "your person" : booth.aName || "they");
  const cue = $derived(booth.tier.prompts[row][booth.role === "a" ? 0 : 1]);
  const theirCue = $derived(booth.tier.prompts[row][booth.role === "a" ? 1 : 0]);
</script>

<div class="scene" in:fade={{ duration: 500, delay: 300 }} out:fade={{ duration: 300 }}>
  <div class="caption" aria-live="off">
    {#if booth.prompt}
      {#key row}
        <p class="lyric" in:fly={{ y: 8, duration: 600 }}>{booth.tier.lyrics[row]}</p>
        <p class="cue"><Typewriter text={cue} at={booth.prompt.at} /></p>
      {/key}
    {:else}
      <p class="lyric">{booth.tier.songTitle}</p>
      <p class="cue">Find your light.</p>
    {/if}
    <p class="lens">Look at the lens, not the screen.</p>
  </div>

  <div class="row" class:b={booth.role === "b"}>
    {#each [0, 1] as c (c)}
      {#if c === own}
        <div class="cell live">
          <Live />
          {#if ghost}<img class="ghost" src={ghost} alt="" />{/if}
          <span class="corners" aria-hidden="true"></span>
          {#key booth.count}
            {#if booth.count}<b class="count" aria-hidden="true">{booth.count}</b>{/if}
          {/key}
          {#key booth.flash.key}
            {#if booth.flash.key}<span class="flash" aria-hidden="true"></span>{/if}
          {/key}
        </div>
      {:else}
        <div class="cell other">
          {#if partner}
            {#key partner}<img src={partner} alt="{them}’s frame {row + 1}" in:fade={{ duration: 500 }} />{/key}
          {:else}
            {#key row}
              <p class="later" in:fade={{ duration: 500 }}>
                <span>Later, {them} poses here:</span>
                <em>{theirCue}</em>
              </p>
            {/key}
          {/if}
        </div>
      {/if}
    {/each}
    <span class="seam" aria-hidden="true"></span>
  </div>

  <div class="rail" aria-label="Frames taken">
    {#each [0, 1, 2, 3] as i (i)}
      <span class="film" class:now={booth.row === i} class:done={!!booth.mine[i] && booth.row !== i}>
        {#if booth.mine[i] && booth.row !== i}<img src={booth.mine[i]} alt="Frame {i + 1} taken" />{:else}<i>{i + 1}</i>{/if}
      </span>
    {/each}
  </div>

  <button class="link stop" onclick={() => booth.abort()}>Stop</button>
</div>

<style>
  .scene {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    grid-template-rows: auto 1fr auto auto;
    justify-items: center;
    align-items: center;
    padding: 76px clamp(28px, 11vw, 190px) 22px;
    color: var(--ink);
  }
  .caption {
    text-align: center;
    max-width: 760px;
  }
  .lyric {
    margin: 0;
    font: 400 clamp(15px, 1.5vw, 19px) var(--serif);
    color: #6b6152;
  }
  .cue {
    margin: 6px 0 0;
    min-height: 1.25em;
    font: 400 clamp(26px, 3.4vw, 48px) / 1.12 var(--serif);
    letter-spacing: -0.015em;
    text-wrap: balance;
  }
  .lens {
    margin: 8px 0 0;
    font: 400 13px var(--serif);
    color: #8a7f6d;
  }

  /* One row of the strip, as big as the room allows, cells 4:3 like the print. */
  .row {
    --w: min(100%, calc((100svh - 330px) * 8 / 3), 1180px);
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3px;
    width: var(--w);
    padding: 12px;
    background: linear-gradient(170deg, #f7f1e6, #e8dcc6);
    box-shadow:
      0 2px 3px #0002,
      0 30px 60px -24px #0007;
    animation: rise 0.9s var(--ease-out) both;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(30px) scale(0.96);
    }
  }
  .cell {
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
  }
  .live {
    background: #111;
    box-shadow: 0 0 0 1px #000, 0 0 0 4px var(--brass);
  }
  .other {
    display: grid;
    place-items: center;
    background: repeating-linear-gradient(135deg, #e6dcc9 0 3px, #ded3be 3px 4px);
  }
  .other img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    mix-blend-mode: multiply;
  }
  .later {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0 12%;
    text-align: center;
    font: 400 clamp(14px, 1.4vw, 18px) / 1.35 var(--serif);
    color: #7a6e5b;
  }
  .later em {
    font: 400 clamp(18px, 1.9vw, 26px) / 1.25 var(--serif);
    color: var(--ink);
  }
  .seam {
    position: absolute;
    left: 50%;
    top: 4px;
    bottom: 4px;
    width: 0;
    border-left: 1px dashed #1c1a1740;
  }
  .ghost {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform: scaleX(-1);
    opacity: 0.22;
    mix-blend-mode: screen;
    pointer-events: none;
  }
  .corners {
    position: absolute;
    inset: 6%;
    pointer-events: none;
    --c: #ffffffb0;
    background:
      linear-gradient(var(--c) 0 0) 0 0 / 12% 1px, linear-gradient(var(--c) 0 0) 0 0 / 1px 16%,
      linear-gradient(var(--c) 0 0) 100% 0 / 12% 1px, linear-gradient(var(--c) 0 0) 100% 0 / 1px 16%,
      linear-gradient(var(--c) 0 0) 0 100% / 12% 1px, linear-gradient(var(--c) 0 0) 0 100% / 1px 16%,
      linear-gradient(var(--c) 0 0) 100% 100% / 12% 1px, linear-gradient(var(--c) 0 0) 100% 100% / 1px 16%;
    background-repeat: no-repeat;
  }
  /* In the corner, so it never covers your face while you hold the pose. */
  .count {
    position: absolute;
    top: 7%;
    left: 8%;
    font: 400 clamp(48px, 6vw, 96px) / 1 var(--serif);
    transform-origin: 30% 40%;
    color: #fff;
    text-shadow: 0 4px 30px #0009;
    animation: count 0.9s var(--ease-out) both;
  }
  @keyframes count {
    from {
      transform: scale(1.6);
      opacity: 0;
    }
    25% {
      transform: scale(1);
      opacity: 0.95;
    }
    to {
      transform: scale(0.9);
      opacity: 0;
    }
  }
  .flash {
    position: absolute;
    inset: 0;
    background: #fff;
    animation: flash 0.75s cubic-bezier(0.1, 0.6, 0.3, 1) both;
  }
  @keyframes flash {
    to {
      opacity: 0;
    }
  }

  .rail {
    display: flex;
    gap: 10px;
    margin-top: 18px;
  }
  .film {
    display: grid;
    place-items: center;
    width: 52px;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: #1c1a1712;
    box-shadow: inset 0 0 0 1px #1c1a1726;
    transition: box-shadow 0.4s;
  }
  .film i {
    font: 400 13px var(--serif);
    color: #1c1a1770;
  }
  .film img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    animation: drop 0.6s var(--ease-spring) both;
  }
  @keyframes drop {
    from {
      transform: translateY(-14px) scale(1.3);
      opacity: 0;
    }
  }
  .film.now {
    box-shadow: inset 0 0 0 2px var(--crimson);
  }
  .stop {
    margin-top: 10px;
    color: var(--ink);
  }

  @media (max-width: 700px) {
    .scene {
      padding: 64px 22px 14px;
      grid-template-rows: auto auto auto auto;
      align-content: center;
      gap: 22px;
    }
    /* Phones: the lens gets the full width. Their frame docks on the seam side as an inset,
       and for the first sender the partner's cue becomes a line under the frame. */
    .row {
      --w: 100%;
      grid-template-columns: 1fr;
      padding: 6px;
    }
    .seam {
      display: none;
    }
    .live {
      grid-area: 1 / 1;
    }
    .other {
      grid-row: 2;
      aspect-ratio: auto;
      padding: 10px 0 4px;
      background: none;
    }
    /* Their frame docks over the top corner of your lens, so you can match them while you pose. */
    .row.b .other {
      grid-area: 1 / 1;
      align-self: start;
      justify-self: start;
      margin: 8px;
      z-index: 2;
      width: 34%;
      aspect-ratio: 4 / 3;
      padding: 0;
      box-shadow: 0 0 0 2px #f7f1e6, 0 6px 14px #0006;
    }
    .later {
      display: block;
      padding: 0 4px;
    }
    .later em {
      display: inline;
      margin-left: 4px;
    }
    .lens {
      display: none;
    }
    .rail {
      margin-top: 0;
    }
  }
</style>
