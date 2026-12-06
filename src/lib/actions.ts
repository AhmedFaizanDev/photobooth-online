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
