const fine = () => matchMedia("(pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Buttons lean toward the cursor. */
export function magnetic(node: HTMLElement, strength = 0.22) {
  if (!fine()) return;
  const move = (e: PointerEvent) => {
    const r = node.getBoundingClientRect();
    node.style.translate = `${(e.clientX - r.left - r.width / 2) * strength}px ${(e.clientY - r.top - r.height / 2) * strength}px`;
  };
  const leave = () => (node.style.translate = "");
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerleave", leave);
  return {
    destroy() {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
    },
  };
}

/** Paper tilts under the cursor and catches a moving highlight (--rx, --ry, --mx, --my). */
export function tilt(node: HTMLElement, max = 5) {
  if (!fine()) return;
  const move = (e: PointerEvent) => {
    const r = node.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    node.style.setProperty("--ry", `${(x - 0.5) * max * 2}deg`);
    node.style.setProperty("--rx", `${(0.5 - y) * max * 2}deg`);
    node.style.setProperty("--mx", `${x * 100}%`);
    node.style.setProperty("--my", `${y * 100}%`);
  };
  const leave = () => ["--rx", "--ry", "--mx", "--my"].forEach((p) => node.style.removeProperty(p));
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerleave", leave);
  return {
    destroy() {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
    },
  };
}

/** Radio-group keyboard pattern: one tab stop, arrow keys move and select. */
export function radios(node: HTMLElement) {
  const items = () => [...node.querySelectorAll<HTMLElement>('[role="radio"]')];
  const sync = () => {
    const all = items(), on = all.find((el) => el.getAttribute("aria-checked") === "true") ?? all[0];
    all.forEach((el) => (el.tabIndex = el === on ? 0 : -1));
  };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = items(), i = all.indexOf(document.activeElement as HTMLElement);
    const next = all[(i + d + all.length) % all.length];
    next.focus();
    next.click();
  };
  const mo = new MutationObserver(sync);
  mo.observe(node, { subtree: true, attributeFilter: ["aria-checked"] });
  node.addEventListener("keydown", key);
  sync();
  return { destroy: () => (mo.disconnect(), node.removeEventListener("keydown", key)) };
}
