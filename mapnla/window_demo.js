/* Sliding-window demo: a square window follows the pointer over the image, snapping to the precomputed grid, and both explanations update. */
(() => {
"use strict";
const D = window.MAPNLA_WINDOWS, root = document.getElementById("windowDemo");
if (!D || !root) return;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const SIZE_NAMES = ["Small", "Medium", "Large"];
const st = { img: 0, size: 1, r: Math.floor(D.grid / 2), c: Math.floor(D.grid / 2) };

function marked(text, spans) {
  let out = "", at = 0;
  for (const [a, b, kind] of spans) { if (a < at) continue; out += esc(text.slice(at, a)) + `<mark class="${kind}">` + esc(text.slice(a, b)) + "</mark>"; at = b; }
  return out + esc(text.slice(at));
}
const win = () => D.images[st.img].windows.find(w => w.s === st.size && w.r === st.r && w.c === st.c);

root.innerHTML = `
  <div class="wd-ctl">
    <div class="seg" role="group" aria-label="Image">${D.images.map((im, k) => `<button type="button" data-img="${k}" aria-pressed="${k === st.img}">Image ${k + 1}</button>`).join("")}</div>
    <div class="seg" role="group" aria-label="Window size">${SIZE_NAMES.map((n, k) => `<button type="button" data-size="${k}" aria-pressed="${k === st.size}">${n}</button>`).join("")}</div>
  </div>
  <div class="wd-body">
    <div class="wd-stage">
      <div class="wd-photo" tabindex="0" role="application" aria-label="Image with a movable window. Use the arrow keys to move it and plus or minus to resize it.">
        <img alt="COCO image for the sliding-window demo"><div class="wd-win"></div>
      </div>
      <p class="wd-objs"></p>
    </div>
    <div class="cols wd-cols">
      <div class="card"><h5>Unaligned NLA</h5><div class="text" data-k="u"></div></div>
      <div class="card map"><h5>MapNLA</h5><div class="text" data-k="m"></div></div>
    </div>
  </div>`;

const photo = root.querySelector(".wd-photo"), img = photo.querySelector("img"), box = photo.querySelector(".wd-win");

function renderImage() {
  const im = D.images[st.img];
  img.src = im.src; img.width = im.W; img.height = im.H;
  root.querySelectorAll("[data-img]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.img === st.img));
}
function renderWindow() {
  const w = win(); if (!w) return;
  const [x, y, ww, hh] = w.b;
  Object.assign(box.style, { left: x * 100 + "%", top: y * 100 + "%", width: ww * 100 + "%", height: hh * 100 + "%" });
  root.querySelectorAll("[data-size]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.size === st.size));
  root.querySelectorAll(".wd-cols .text").forEach(t => { t.innerHTML = marked(w[t.dataset.k].t, w[t.dataset.k].sp); t.scrollTop = 0; });
  root.querySelector(".wd-objs").innerHTML = w.o.length
    ? `Objects in the window: ${w.o.map(o => `<b>${esc(o)}</b>`).join(", ")}`
    : "No annotated object lies mostly inside the window.";
}
function nearest(px, py) {
  let best = null, d0 = Infinity;
  for (const w of D.images[st.img].windows) {
    if (w.s !== st.size) continue;
    const cx = w.b[0] + w.b[2] / 2, cy = w.b[1] + w.b[3] / 2, d = (cx - px) ** 2 + (cy - py) ** 2;
    if (d < d0) { d0 = d; best = w; }
  }
  return best;
}
function moveTo(e) {
  const r = img.getBoundingClientRect(), w = nearest((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  if (w && (w.r !== st.r || w.c !== st.c)) { st.r = w.r; st.c = w.c; renderWindow(); }
}
function resize(step) {
  const next = Math.max(0, Math.min(SIZE_NAMES.length - 1, st.size + step));
  if (next !== st.size) { st.size = next; renderWindow(); }
}

photo.addEventListener("pointermove", moveTo);
photo.addEventListener("pointerdown", moveTo);
photo.addEventListener("wheel", e => { e.preventDefault(); resize(e.deltaY < 0 ? 1 : -1); }, { passive: false });
photo.addEventListener("keydown", e => {
  const g = D.grid - 1, moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
  if (moves[e.key]) { st.r = Math.max(0, Math.min(g, st.r + moves[e.key][0])); st.c = Math.max(0, Math.min(g, st.c + moves[e.key][1])); renderWindow(); e.preventDefault(); }
  else if (e.key === "+" || e.key === "=") resize(1);
  else if (e.key === "-") resize(-1);
});
root.querySelectorAll("[data-img]").forEach(b => b.addEventListener("click", () => { st.img = +b.dataset.img; renderImage(); renderWindow(); }));
root.querySelectorAll("[data-size]").forEach(b => b.addEventListener("click", () => { st.size = +b.dataset.size; renderWindow(); }));
renderImage(); renderWindow();
})();
