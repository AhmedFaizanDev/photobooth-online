<script lang="ts">
  import { tilt } from "../lib/actions";
  import { booth } from "../lib/store.svelte";
  import Live from "./Live.svelte";
  import Postmark from "./Postmark.svelte";

  let stripEl = $state<HTMLElement>();
  let cellsEl = $state<HTMLElement>();
  let impact = $state(false);
  let vw = $state(1200), vh = $state(800);

  const ownCol = $derived(booth.role === "a" ? 0 : 1);
  const live = $derived(booth.phase === "booth" && booth.camStatus === "live" && booth.row !== null);
  const loupe = $derived(live ? booth.row : null);
  const retake = $derived(booth.phase === "review");
  const fromLabel = $derived(booth.aName || (booth.role === "a" ? "You" : "Them"));
  const toLabel = $derived(booth.role === "b" ? booth.bName || "You" : booth.toName || "Them");
  const ghost = $derived(booth.role === "b" && live && booth.count !== 1 ? booth.left[booth.row!] : null);
  const year = String(new Date().getFullYear());
  // A paper slip across the partner's empty column, so the strip reads as half-finished on purpose.
  const reserved = $derived(booth.role === "a" && !booth.right.some(Boolean) && booth.phase !== "booth" ? booth.toName || "your person" : "");

  // The loupe: dolly the camera onto the active row, as large as the layout allows.
  const move = $derived.by(() => {
    if (loupe === null || !stripEl || !cellsEl) return "";    void vw, void vh;
    const sw = stripEl.offsetWidth, sh = stripEl.offsetHeight;
    const gap = parseFloat(getComputedStyle(cellsEl).rowGap) || 0;
    const rowH = (cellsEl.offsetHeight - gap * 3) / 4;
    const center = cellsEl.offsetTop + loupe * (rowH + gap) + rowH / 2;
    // While shooting the side panels are gone: the row fills the room between the curtains,
    // sitting a little low so the caption above it stays near the lens.
    const curtain = vw >= 980 ? Math.min(vw * 0.09, 140) : 14;
    const room = vw - 2 * curtain - (vw >= 980 ? 80 : 12);
    const s = Math.max(1, Math.min(3, room / sw, (vh * 0.5) / rowH));
    // Measure the untransformed container, not the strip, so repeated moves don't compound.
    const box = (stripEl.parentElement!.parentElement ?? stripEl).getBoundingClientRect();
    const dx = vw / 2 - (box.left + box.width / 2);
    return `translate(${dx}px, ${(sh / 2 - center) * s + vh * 0.07}px) scale(${s})`;
  });

  function stamped() {
    impact = true;
    setTimeout(() => (impact = false), 500);
  }
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<div class="move" style:transform={move} class:zoomed={loupe !== null}>
  <div class="strip" class:idle={booth.phase === "landing"} class:impact bind:this={stripEl} use:tilt>
    <span class="sheen" aria-hidden="true"></span>
    <header>
      <div>
        <span class="micro">Photographic correspondence</span>
        <strong>North Pole Post</strong>
      </div>
      {#key booth.tier.plate}<img class="stamp perf" src="/stamps/plate-{booth.tier.plate}.jpg" alt="{booth.tier.name} stamp" />{/key}
    </header>
    <div class="labels"><span><i>from</i> {fromLabel}</span><span><i>to</i> {toLabel}</span></div>

    <div class="cells" bind:this={cellsEl}>
      {#each [0, 1, 2, 3] as r (r)}
        {#each [0, 1] as c (c)}
          {@const src = c === 0 ? booth.left[r] : booth.right[r]}
          {@const own = c === ownCol}
          {#if own && src}
            <!-- Always a button (disabled outside review) so the print never remounts and re-develops. -->
            <button class="cell own filled" class:dim={loupe !== null && r !== loupe} disabled={!retake} style:grid-area="{r + 1} / {c + 1}" onclick={() => booth.start([r])} aria-label="Retake frame {r + 1}">
              {#key src}<img {src} alt="Your frame {r + 1}" />{/key}
              <span class="retake">Retake</span>
            </button>
          {:else}
            <div class="cell" style:grid-area="{r + 1} / {c + 1}" class:own class:filled={!!src} class:dim={loupe !== null && r !== loupe}>
              {#if src}
                {#key src}<img {src} alt="Frame {r + 1}" />{/key}
              {:else}
                {#if own}<span class="glass" aria-hidden="true"></span>{/if}
                <span class="empty">{["I", "II", "III", "IV"][r]}</span>
              {/if}
            </div>
          {/if}
        {/each}
      {/each}

      {#if reserved}
        <span class="reserved" style:grid-column={2 - ownCol} aria-hidden="true">Reserved for {reserved}</span>
      {/if}

      {#if live}
        <div class="live" style:grid-row={booth.row! + 1} style:grid-column={ownCol + 1}>
          <Live />
          {#if ghost}<img class="ghost" src={ghost} alt="" />{/if}
          {#key booth.count}
            {#if booth.count}<b class="count" aria-hidden="true">{booth.count}</b>{/if}
          {/key}
          <span class="corners" aria-hidden="true"></span>
        </div>
      {/if}

      {#key booth.flash.key}
        {#if booth.flash.key}
          <div class="flash" style:grid-row={booth.flash.row + 1} style:grid-column={ownCol + 1}></div>
        {/if}
      {/key}

      {#if booth.phase === "stamping"}
        <div class="seam-mark">
          <Postmark text={{ top: "NORTH POLE POST", bottom: "VERIFIED PAIR", day: "DEC 25", year }} onimpact={stamped} />
        </div>
      {/if}
    </div>

    <footer>
      <span>Christmas Edition</span>
      <span class="no">{booth.id ? "No. " + booth.id : "4 × 6 in"}</span>
    </footer>
  </div>
</div>

<style>
  .move {
    transition: transform 1.1s var(--ease-io);
    transform-origin: 50% 50%;
    will-change: transform;
  }
  .strip {
    --pad: calc(var(--sw) * 0.045);
    position: relative;
    width: var(--sw);
    padding: var(--pad) var(--pad) 0;
    color: var(--ink);
    background:
      radial-gradient(120% 80% at var(--mx, 30%) var(--my, 0%), #fffaf2 0%, transparent 60%),
      linear-gradient(170deg, #f7f1e6, #efe6d5 70%, #e8dcc6);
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
  .zoomed .strip {
    transform: none;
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
  /* Deckled bottom edge */
  .strip::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -5px;
    height: 6px;
    background: radial-gradient(circle at 4px 0, #e8dcc6 3.2px, transparent 3.6px) 0 0 / 8px 6px repeat-x;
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
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: calc(var(--sw) * 0.025);
    border-bottom: 1px solid #1c1a1730;
  }
  .micro {
    display: block;
    font: 500 calc(var(--sw) * 0.019) / 1.2 var(--cond);
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: var(--crimson);
  }
  strong {
    font: 600 calc(var(--sw) * 0.071) / 1.05 var(--serif);
    letter-spacing: -0.03em;
    font-variation-settings: "SOFT" 60, "WONK" 1;
  }
  .stamp {
    animation: slap 0.6s var(--ease-out) both;
    width: calc(var(--sw) * 0.1);
    padding: calc(var(--sw) * 0.006);
    background: #f8f2e6;
    rotate: 6deg;
    filter: drop-shadow(0 1px 1px #0004);
  }
  .labels {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: calc(var(--sw) * 0.02) 0;
    font: 400 calc(var(--sw) * 0.034) / 1.1 var(--mono);
    color: var(--ink);
    text-align: center;
  }
  .labels i {
    font: italic 400 calc(var(--sw) * 0.034) var(--serif);
    color: var(--crimson);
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
  .labels span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0 4px;
  }

  .cells {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: repeat(4, auto);
    gap: calc(var(--sw) * 0.016);
  }
  .cell {
    position: relative;
    aspect-ratio: 4 / 3;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 0;
    border: 0;
    background: linear-gradient(160deg, #2a2a26, #171714);
    box-shadow: inset 0 0 0 1px #0000004d, inset 0 8px 16px #00000060;
    transition: opacity 0.8s var(--ease-io);
  }
  .cell:not(.own) {
    background: repeating-linear-gradient(135deg, #e6dcc9 0 3px, #ded3be 3px 4px);
    box-shadow: inset 0 0 0 1px #1c1a1714;
  }
  .cell.filled {
    background: #efe6d5;
  }
  .cell.dim {
    opacity: 0.32;
  }
  .empty {
    position: relative;
    font: italic 400 calc(var(--sw) * 0.04) var(--serif);
    color: #ffffff30;
  }
  /* Your empty frames are silvered glass: a cursor-led reflection and a slow light sweep. */
  .cell.own:not(.filled) {
    background:
      radial-gradient(60% 80% at var(--mx, 30%) var(--my, 20%), #8d9690 0%, transparent 70%),
      linear-gradient(160deg, #3b403d, #1b1e1c 60%, #2a2e2b);
  }
  .glass {
    position: absolute;
    inset: 0;
    background: linear-gradient(105deg, transparent 35%, #ffffff2e 45%, #ffffff10 52%, transparent 60%) -150% 0 / 250% 100% no-repeat;
    animation: sweep 6s ease-in-out infinite;
  }
  .cells > :nth-child(3) .glass {
    animation-delay: 0.25s;
  }
  .cells > :nth-child(5) .glass {
    animation-delay: 0.5s;
  }
  .cells > :nth-child(7) .glass {
    animation-delay: 0.75s;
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
  .reserved {
    grid-row: 2 / 4;
    align-self: center;
    justify-self: center;
    z-index: 1;
    padding: calc(var(--sw) * 0.014) calc(var(--sw) * 0.03);
    background: #f8f2e6;
    box-shadow: 0 2px 4px #0002;
    font: italic 400 calc(var(--sw) * 0.036) / 1.2 var(--serif);
    color: var(--crimson);
    rotate: -8deg;
    white-space: nowrap;
    max-width: 120%;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .cell:not(.own) .empty {
    color: #1c1a1730;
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
    font: italic 400 calc(var(--sw) * 0.032) / 1 var(--serif);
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

  .live {
    position: relative;
    z-index: 2;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: #111;
    box-shadow: 0 0 0 1px #000, 0 0 0 calc(var(--sw) * 0.006) var(--brass);
    animation: open 0.7s var(--ease-out) both;
  }
  @keyframes open {
    from {
      clip-path: inset(0 50% 0 50%);
    }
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
    transition: opacity 0.3s;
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
  .count {
    position: absolute;
    top: 4%;
    left: 6%;
    font: 600 calc(var(--sw) * 0.14) / 1 var(--cond);
    color: #fff;
    text-shadow: 0 2px 12px #0008;
    animation: count 0.7s var(--ease-out) both;
  }
  @keyframes count {
    from {
      transform: scale(1.5);
      opacity: 0;
      filter: blur(4px);
    }
    30% {
      transform: scale(0.96);
      opacity: 1;
      filter: none;
    }
    to {
      opacity: 0.9;
    }
  }
  .flash {
    z-index: 3;
    background: #fff;
    pointer-events: none;
    animation: flash 0.75s cubic-bezier(0.1, 0.6, 0.3, 1) both;
  }
  @keyframes flash {
    from {
      opacity: 1;
      box-shadow: 0 0 80px 40px #ffffffd0;
    }
    to {
      opacity: 0;
      box-shadow: 0 0 0 0 #fff0;
    }
  }

  .seam-mark {
    position: absolute;
    left: 50%;
    top: 100%;
    height: calc(var(--sw) * 0.28);
    translate: -21.4% -50%;
    rotate: -8deg;
    z-index: 4;
  }
  .seam-mark :global(.pm) {
    position: relative;
  }

  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    height: calc(var(--sw) * 0.1);
    font: italic 400 calc(var(--sw) * 0.034) var(--serif);
    color: #5d5444;
  }
  .no {
    font: 400 calc(var(--sw) * 0.024) var(--mono);
    letter-spacing: 0.06em;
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
