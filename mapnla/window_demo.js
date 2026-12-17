/* Moving-window demo for the first case tab: a square window follows the pointer, snapping to the precomputed grid, and both explanations update.
   A switch picks the VLM; the window stays where it is when the VLM changes. */
(() => {
"use strict";
const D = window.MAPNLA_WINDOWS;
if (!D) return;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const st = { model: 0, img: 0, r: D.images[0].start[0], c: D.images[0].start[1] };

const LABEL = { window: "In the window", image: "Elsewhere in the image", relevant: "Relevant to the window" };
function shaded(text, spans) {
  let out = "", at = 0;
  for (const [a, b, c] of spans) {
    if (a < at || !LABEL[c]) continue;
    out += esc(text.slice(at, a)) + `<span class="ph ${c}" title="${LABEL[c]}">` + esc(text.slice(a, b)) + "</span>"; at = b;
  }
  return out + esc(text.slice(at));
}
const win = () => D.images[st.img].windows.find(w => w.r === st.r && w.c === st.c);

function mount(inEl, outEl) {
  inEl.innerHTML = `
    <div class="wd-pick" role="group" aria-label="Image">${D.images.map((im, k) => `<button type="button" data-img="${k}" aria-pressed="${k === st.img}" aria-label="Image ${k + 1}"><img src="${im.thumb}" alt=""></button>`).join("")}</div>
    <div class="wd-photo" tabindex="0" aria-label="Image with a movable window. The arrow keys move it.">
      <img alt="COCO image with a movable window"><div class="wd-win"></div>
    </div>
    <p class="wd-objs"></p>
    <div class="row"><span class="meta wd-meta"></span></div>`;
  outEl.innerHTML = `
    <div class="wd-model" role="group" aria-label="Vision-language model">${D.models.map((m, k) => `<button type="button" data-model="${k}" aria-pressed="${k === st.model}">${esc(m.name)}</button>`).join("")}</div>
    <div class="xcard"><h6><span>MapNLA on the window</span></h6><div class="x wd-x" data-k="m"></div></div>
    <div class="xcard dim"><h6><span>Unaligned NLA, for comparison</span></h6><div class="x wd-x" data-k="u"></div></div>
    <div class="wd-note"><span class="emph">${esc(D.marker)} marks phrases <span class="ph window">in the window</span> <span class="ph image">elsewhere in the image</span> <span class="ph relevant">relevant to the window</span></span></div>`;
  const photo = inEl.querySelector(".wd-photo"), img = photo.querySelector("img"), box = photo.querySelector(".wd-win");

  function showImage() {
    const im = D.images[st.img];
    img.src = im.src; img.width = im.W; img.height = im.H;
    inEl.querySelectorAll("[data-img]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.img === st.img)));
  }
  function showWindow() {
    const w = win(); if (!w) return;
    const [x, y, ww, hh] = w.b;
    Object.assign(box.style, { left: x * 100 + "%", top: y * 100 + "%", width: ww * 100 + "%", height: hh * 100 + "%" });
    const E = w.e[D.models[st.model].key];
    outEl.querySelectorAll(".wd-x").forEach(t => { const e = E[t.dataset.k]; t.innerHTML = shaded(e.t, e.sp); t.scrollTop = 0; });
    inEl.querySelector(".wd-objs").innerHTML = `In the window: ${w.o.map(o => `<b>${esc(o)}</b>`).join(", ") || "nothing listed"}`;
  }
  function moveTo(e) {
    const r = img.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    let best = null, d0 = Infinity;
    for (const w of D.images[st.img].windows) {
      const d = (w.b[0] + w.b[2] / 2 - px) ** 2 + (w.b[1] + w.b[3] / 2 - py) ** 2;
      if (d < d0) { d0 = d; best = w; }
    }
    if (best && (best.r !== st.r || best.c !== st.c)) { st.r = best.r; st.c = best.c; showWindow(); }
  }
  photo.addEventListener("pointermove", moveTo);
  photo.addEventListener("pointerdown", moveTo);
  photo.addEventListener("keydown", e => {
    const g = D.grid - 1, m = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!m) return;
    st.r = Math.max(0, Math.min(g, st.r + m[0])); st.c = Math.max(0, Math.min(g, st.c + m[1])); showWindow(); e.preventDefault();
  });
  inEl.querySelectorAll("[data-img]").forEach(b => b.addEventListener("click", () => { st.img = +b.dataset.img; [st.r, st.c] = D.images[st.img].start; showImage(); showWindow(); }));
  function showModel() {
    const m = D.models[st.model];
    outEl.querySelectorAll("[data-model]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.model === st.model)));
    inEl.querySelector(".wd-meta").textContent = `${m.name} · layer ${m.layer} · read by the ${m.nla} NLA · ${D.grid} × ${D.grid} windows per image`;
  }
  outEl.querySelectorAll("[data-model]").forEach(b => b.addEventListener("click", () => { st.model = +b.dataset.model; showModel(); showWindow(); }));
  showModel(); showImage(); showWindow();
}

window.MapNLAWindow = { mount };
})();
