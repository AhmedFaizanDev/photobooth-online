<script lang="ts">
  /**
   * The strip on the counter, drawn to the same plan as the print (a 2400 × 3600 card, in units of --u):
   * the two halves meet edge to edge, each half's margin carries its own film-edge printing,
   * and the footer holds a name either side of the stamp that the postmark ties across the seam.
   */
  import { fade } from "svelte/transition";
  import { tilt } from "../lib/actions";
  import { FRAMES } from "../lib/exports";
  import { tieMark } from "../lib/paint";
  import { booth } from "../lib/store.svelte";
  import { clock } from "../lib/clock.svelte";
  import Postmark from "./Postmark.svelte";

  let impact = $state(false);

  const ownCol = $derived(booth.role === "a" ? 0 : 1);
  const retake = $derived(booth.phase === "review");
  const landing = $derived(booth.phase === "landing");
  const frame = FRAMES.ivory; // the working strip is always on ivory; the frame is chosen at the print
  // A paper slip across the partner's empty column, so the strip reads as half-finished on purpose.
  const reserved = $derived(booth.role === "a" && !booth.right.some(Boolean) && ["review", "sealing", "sent"].includes(booth.phase) ? booth.toName || "your person" : "");

  // On the front page each half is lit by the hour where it will be taken.
  const light = $derived([clock.sky(clock.here), clock.sky(clock.there[1])]);

  // ── Who and where, per column ──
  const names = $derived([booth.aName || (booth.role === "a" ? "You" : "Them"), booth.role === "b" ? booth.bName || "You" : booth.toName || "Them"]);
  const subs = $derived(
    landing ? ["", ""] : [booth.aCity, booth.role === "b" ? booth.bCity : ""],
  );
  const places = $derived(
    landing ? [booth.aCity || clock.hereCity, clock.there[0]].map((s) => s.toLocaleUpperCase())
    : [booth.aCity || booth.aName || "Here", (booth.role === "b" ? booth.bCity || booth.bName : booth.toName) || "There"].map((s) => s.toLocaleUpperCase()),
  );

  function stamped() {
    impact = true;
    setTimeout(() => (impact = false), 500);
  }
</script>

<div class="strip" class:idle={landing} class:impact use:tilt style:--paper={frame.paper} style:--ink={frame.ink} style:--soft={frame.soft}>
  <span class="sheen" aria-hidden="true"></span>
  <header>
    <strong>North Pole Post</strong>
  </header>

  <span class="tick top" aria-hidden="true"></span>
  <div class="cells">
    {#each [0, 1, 2, 3] as r (r)}
      {#each [0, 1] as c (c)}
        {@const src = c === 0 ? booth.left[r] : booth.right[r]}
        {@const own = c === ownCol}
        {#if own && src}
          <!-- Always a button (disabled outside review) so the print never remounts and re-develops. -->
          <button class="cell own filled" disabled={!retake} style:grid-area="{r + 1} / {c + 1}" onclick={() => booth.start([r])} aria-label="Retake frame {r + 1}">
            {#key src}<img {src} alt="Your frame {r + 1}" />{/key}
            <span class="retake">Retake</span>
          </button>
        {:else}
          <div class="cell" style:grid-area="{r + 1} / {c + 1}" class:own class:filled={!!src} class:lit={landing} class:night={landing && light[c].night} style:--sky={landing ? light[c].color : null}>
            {#if src}
              {#key src}<img {src} alt="Frame {r + 1}" />{/key}
            {:else}
              {#if own}<span class="glass" aria-hidden="true"></span>{/if}
              {#if landing}
                <!-- The whole script, one row at a time: what you do here, what they do there. -->
                {#key booth.tierId}
                  <span class="cue" class:now={r === clock.row} style:--d="{own ? 0 : 450}ms" in:fade={{ duration: 500, delay: r * 80 }}>
                    <small>{own ? "You" : "Them"}</small>{booth.tier.prompts[r][own ? 0 : 1]}
                  </span>
                {/key}
              {/if}
            {/if}
          </div>
        {/if}
      {/each}
    {/each}

    {#if reserved}
      <span class="reserved" style:grid-column={2 - ownCol} aria-hidden="true">Reserved for {reserved}</span>
    {/if}
  </div>
  <span class="tick bottom" aria-hidden="true"></span>

  <!-- Film-edge printing, mirrored across the seam. -->
  {#each [0, 1, 2, 3] as r (r)}
    <span class="edge l" style:--r={r} aria-hidden="true">{r + 1} ▸ {places[0]}</span>
    <span class="edge r" style:--r={r} aria-hidden="true">{r + 1}A ▸ {places[1]}</span>
  {/each}

  <footer>
    {#each [0, 1] as c (c)}
      <span class="who" class:right={c === 1}>
        <span class="name">{names[c]}</span>
        <span class="sub">{#key subs[c]}<span in:fade={{ duration: 500 }}>{subs[c] || " "}</span>{/key}</span>
      </span>
    {/each}
    {#key booth.tier.plate}<img class="stamp perf" src="/stamps/plate-{booth.tier.plate}.jpg" alt="{booth.tier.name} stamp" />{/key}
    {#if booth.phase === "stamping"}
      <span class="cancel"><Postmark text={tieMark(booth.aCity, booth.bCity)} waves={false} onimpact={stamped} /></span>
    {/if}
    {#if booth.id}<span class="no">no. {booth.id}</span>{/if}
  </footer>
</div>

<style>
  .strip {
    --u: calc(var(--sw) / 2400);
    position: relative;
    width: var(--sw);
    aspect-ratio: 2 / 3;
    color: var(--ink);
    background:
      radial-gradient(120% 80% at var(--mx, 30%) var(--my, 0%), #ffffff38 0%, transparent 60%),
      linear-gradient(170deg, transparent, #0000000c 70%, #00000016),
      var(--paper);
    border-radius: 2px;
    box-shadow:
      0 1px 0 #ffffff80 inset,
      0 2px 3px #0000002a,
      0 18px 30px -12px #000000a0,
      0 50px 80px -40px #00000090;
    transform: perspective(1400px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) rotate(-1.2deg);
    transition:
      transform 0.6s var(--ease-out),
      box-shadow 0.6s;
    animation: drop 1.3s 0.25s var(--ease-out) both;
  }
  .strip::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.5;
    mix-blend-mode: multiply;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .38 0 0 0 0 .28 0 0 0 .22 0'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23p)'/%3E%3C/svg%3E");
  }
  .idle {
    animation:
      drop 1.3s 0.25s var(--ease-out) both,
      float 7s 1.6s ease-in-out infinite;
  }
  .impact {
    animation: impact 0.45s var(--ease-out);
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-40px) rotate(-6deg) scale(1.04);
      filter: blur(6px);
    }
  }
  @keyframes float {
    50% {
      translate: 0 -8px;
      rotate: 0.6deg;
    }
  }
  @keyframes impact {
    20% {
      translate: 0 3px;
      scale: 0.992;
    }
  }

  header {
    position: absolute;
    top: calc(var(--u) * 104);
    left: 0;
    right: 0;
    display: grid;
    justify-items: center;
  }
  strong {
    font: 500 calc(var(--u) * 132) / 1 var(--serif);
    letter-spacing: 0.005em;
  }

  .cells {
    position: absolute;
    left: calc(var(--u) * 317);
    top: calc(var(--u) * 316);
    width: calc(var(--u) * 1766);
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: repeat(4, auto);
    gap: calc(var(--u) * 24) calc(var(--u) * 6);
  }
  .tick {
    position: absolute;
    left: 50%;
    width: 1px;
    height: calc(var(--u) * 26);
    background: var(--soft);
  }
  .tick.top {
    top: calc(var(--u) * 276);
  }
  .tick.bottom {
    top: calc(var(--u) * 3046);
  }
  .cell {
    position: relative;
    aspect-ratio: 4 / 3;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 0;
    border: 0;
    background: repeating-linear-gradient(135deg, #e6dcc9 0 3px, #ded3be 3px 4px);
    box-shadow: inset 0 0 0 1px #1c1a1714;
    transition: background-color 1.4s var(--ease-io);
  }
  .cell.filled {
    background: #efe6d5;
  }
  /* Your empty frames are silvered glass: a cursor-led reflection and a slow light sweep. */
  .cell.own:not(.filled) {
    background:
      radial-gradient(60% 80% at var(--mx, 30%) var(--my, 20%), #8d9690 0%, transparent 70%),
      linear-gradient(160deg, #3b403d, #1b1e1c 60%, #2a2e2b);
    box-shadow: inset 0 0 0 1px #0000004d, inset 0 8px 16px #00000060;
  }
  /* On the counter's front page, each half is lit by the hour where it will be taken. */
  .cell.lit:not(.filled) {
    background:
      radial-gradient(80% 90% at 30% 10%, #ffffff40, transparent 70%),
      linear-gradient(170deg, transparent, #00000030),
      var(--sky);
    box-shadow: inset 0 0 0 1px #0000001f, inset 0 6px 14px #0000002a;
  }
  .glass {
    position: absolute;
    inset: 0;
    background: linear-gradient(105deg, transparent 35%, #ffffff2e 45%, #ffffff10 52%, transparent 60%) -150% 0 / 250% 100% no-repeat;
    animation: sweep 6s ease-in-out infinite;
  }
  @keyframes sweep {
    0%,
    55% {
      background-position: -150% 0;
    }
    85%,
    100% {
      background-position: 250% 0;
    }
  }
  .cue {
    position: relative;
    display: grid;
    gap: calc(var(--u) * 14);
    padding: 0 9%;
    text-align: center;
    font: 400 max(13px, calc(var(--u) * 80)) / 1.12 var(--serif);
    color: var(--ink);
    opacity: 0.38;
    transition: opacity 0.6s var(--d, 0ms) var(--ease-io);
  }
  .cue.now {
    opacity: 1;
  }
  .cue small {
    font: 500 max(8px, calc(var(--u) * 34)) var(--cond);
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .night .cue {
    color: #f3ecdf;
  }
  .night .cue:not(.now) {
    opacity: 0.55;
  }
  /* A few stars where it is night. */
  .cell.lit.night:not(.filled)::before {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(1px 1px at 18% 22%, #fff9 50%, transparent),
      radial-gradient(1px 1px at 71% 14%, #fff8 50%, transparent),
      radial-gradient(1.4px 1.4px at 84% 61%, #fffa 50%, transparent),
      radial-gradient(1px 1px at 33% 78%, #fff6 50%, transparent),
      radial-gradient(1px 1px at 57% 41%, #fff5 50%, transparent);
  }
  .reserved {
    grid-row: 2 / 4;
    align-self: center;
    justify-self: center;
    z-index: 1;
    padding: calc(var(--u) * 26) calc(var(--u) * 54);
    background: #f8f2e6;
    box-shadow: 0 2px 4px #0002;
    font: 400 calc(var(--u) * 84) / 1.1 var(--serif);
    color: var(--crimson);
    rotate: -8deg;
    white-space: nowrap;
    max-width: 120%;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .cell img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    mix-blend-mode: multiply;
    animation: develop 1.6s var(--ease-out) both;
  }
  @keyframes develop {
    from {
      filter: brightness(2.6) contrast(0.4) blur(3px);
    }
    40% {
      filter: brightness(1.4) contrast(0.8) blur(0.5px);
    }
  }
  button.cell:enabled {
    cursor: pointer;
  }
  button.cell:disabled .retake {
    display: none;
  }
  .retake {
    position: absolute;
    inset: auto 6px 6px auto;
    padding: 4px 8px;
    border-radius: 99px;
    background: #1c1a17d0;
    color: #f3ecdf;
    font: 500 max(13px, calc(var(--u) * 66)) / 1 var(--serif);
    opacity: 0;
    translate: 0 4px;
    transition: 0.3s var(--ease-out);
  }
  button.cell:hover .retake,
  button.cell:focus-visible .retake {
    opacity: 1;
    translate: 0;
  }
  @media (pointer: coarse) {
    .retake {
      opacity: 0.85;
      translate: 0;
    }
  }

  /* Film-edge printing: centred on each row, in the margin outside each half. */
  .edge {
    position: absolute;
    top: calc(var(--u) * (316 + 684 * var(--r) + 330));
    font: 500 calc(var(--u) * 32) / 1 var(--cond);
    letter-spacing: 0.16em;
    white-space: nowrap;
    color: var(--soft);
    opacity: 0.75;
    writing-mode: vertical-rl;
    translate: -50% -50%;
  }
  .edge.l {
    left: calc(var(--u) * 247);
    rotate: 180deg;
  }
  .edge.r {
    left: calc(var(--u) * 2153);
  }

  footer {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(var(--u) * 3239);
    height: 0;
  }
  .who {
    position: absolute;
    right: calc(var(--u) * 1410);
    top: calc(var(--u) * -150);
    display: grid;
    justify-items: end;
    max-width: calc(var(--u) * 700);
  }
  .who.right {
    right: auto;
    left: calc(var(--u) * 1410);
    justify-items: start;
  }
  .name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 500 calc(var(--u) * 200) / 0.9 var(--serif);
    letter-spacing: -0.01em;
    padding-right: 0.08em;
  }
  .sub {
    margin-top: calc(var(--u) * 14);
    font: 500 max(9px, calc(var(--u) * 40)) / 1.2 var(--sans);
    color: var(--soft);
    white-space: nowrap;
  }
  .stamp {
    position: absolute;
    left: calc(var(--u) * 1114);
    top: calc(var(--u) * -100);
    width: calc(var(--u) * 140);
    --hole: calc(var(--u) * 26);
    rotate: 3deg;
    filter: drop-shadow(0 1px 1px #0004);
    animation: slap 0.6s var(--ease-out) both;
  }
  @keyframes slap {
    from {
      opacity: 0;
      transform: translate(-30%, -40%) rotate(-30deg) scale(2.2);
      filter: drop-shadow(0 20px 14px #0006);
    }
    60% {
      opacity: 1;
      transform: scale(0.94);
    }
  }
  .cancel {
    position: absolute;
    z-index: 2;
    left: calc(var(--u) * 1095);
    top: calc(var(--u) * -117);
    height: calc(var(--u) * 278);
    aspect-ratio: 1;
    rotate: -13deg;
  }
  .no {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(var(--u) * 240);
    text-align: center;
    font: 500 max(8px, calc(var(--u) * 28)) / 1 var(--cond);
    letter-spacing: 0.14em;
    color: var(--soft);
  }

  .sheen {
    position: absolute;
    inset: 0;
    z-index: 5;
    pointer-events: none;
    background: linear-gradient(115deg, transparent 40%, #ffffff40 50%, transparent 60%) no-repeat;
    background-size: 250% 100%;
    background-position: 150% 0;
    transition: background-position 1.2s var(--ease-io);
  }
  .strip:hover .sheen {
    background-position: -50% 0;
  }
</style>
