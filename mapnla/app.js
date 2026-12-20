/* MapNLA project page: every number and text comes from window.MAPNLA (data.js, built by build_data.py). */
(() => {
"use strict";
const D = window.MAPNLA;
const ORDER = D.vlms.map(v => v.tag);
const VLM = Object.fromEntries(D.vlms.map(v => [v.tag, v]));
const REC = Object.fromEntries(D.recog.map(r => [r.tag, r]));
const REP = Object.fromEntries(D.rep.map(r => [r.tag, r]));
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const MAPPED = ORDER.filter(t => !VLM[t].own);
const X = {
  n_lines: D.meta.n_regions * ORDER.length,
  un5: mean(MAPPED.filter(t => t !== "7b").map(t => REC[t].unaligned.mean)),
  map6: mean(MAPPED.map(t => REC[t].mapnla.mean)),
  ds_n: +Object.keys(D.more.datasize).sort((a, b) => a - b)[0],
  gain: D.recog_mean.mapnla - D.recog_mean.unaligned,
  un6: mean(MAPPED.map(t => REC[t].unaligned.mean)),
  layers: D.vlms.map(v => `${v.model} ${v.layer}`).join(", "),
  gap: D.rep_mean.vlm_new - D.rep_mean.vlm_not,
  realgap: D.steer_mean.real - D.steer_mean.mapnla,
  o_in: D.outside.layers.seven[0], o_third: D.outside.layers.seven[D.outside.layers.third], o_last: D.outside.layers.seven[D.outside.layers.seven.length - 1],
};
const C = { map: "#E57200", real: "#232D4B", un: "#8a7d68", unFill: "#cbc2b2", ctl: "#bdb4a5", ink: "#1e1a14", ink3: "#6b5e4a", rule: "rgba(30,26,20,.12)", indigo: "#2e3a6e", teal: "#2e7f9e" };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven"];
const fmt = (v, f) => f === "str" ? String(v) : f === "word" ? (WORDS[v] || String(v)) : f === "int" ? Math.round(v).toLocaleString("en-US") : Number(v).toFixed(+f);
const pct = (v, f = 2) => fmt(v, f) + "%";
const get = path => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), { ...D, X });
const h = (tag, attrs = {}, html = "") => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "cls") e.className = v; else e.setAttribute(k, v); } if (html) e.innerHTML = html; return e; };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Numbers in the prose: each span names its source; a mismatch with the typed fallback is logged. */
window.__mismatch = [];
$$("[data-v]").forEach(e => {
  const v = get(e.dataset.v);
  if (v === undefined) { window.__mismatch.push([e.dataset.v, "missing"]); return; }
  const s = fmt(v, e.dataset.f || "1");
  if (e.textContent.trim() !== s) window.__mismatch.push([e.dataset.v, e.textContent.trim(), s]);
  e.textContent = s;
});
if (window.__mismatch.length) console.warn("number mismatches", window.__mismatch);

function marked(text, spans) {
  let out = "", at = 0;
  for (const [a, b, kind] of spans) { if (a < at) continue; out += esc(text.slice(at, a)) + `<mark class="${kind}">` + esc(text.slice(a, b)) + "</mark>"; at = b; }
  return out + esc(text.slice(at));
}

/* Shared state: the selected region and VLM, followed by the explorer and the replacement figure. */
const state = { region: 0, vlm: "7b", listeners: [] };
function setState(patch) { Object.assign(state, patch); state.listeners.forEach(f => f()); }

const tip = $("#tip");
function showTip(html, x, y) { tip.innerHTML = html; tip.style.opacity = 1; const w = tip.offsetWidth, hh = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, x + 14) + "px"; tip.style.top = Math.max(8, y - hh - 10) + "px"; }
function hideTip() { tip.style.opacity = 0; }

/* ------------------------------------------------------------------ region panels */
function photo(r, which = "orig", mag = true, red = false, maxH = 0) {
  const src = `assets/img/r${r.i}${which === "swap" ? "_swap" : ""}.jpg`;
  const [bx, by, bw, bh] = r.box, z = Math.min(4, .8 / Math.max(bw, bh * r.H / r.W));
  const cx = bx + bw / 2, cy = by + bh / 2;
  const corner = `${cx > .5 ? "left" : "right"}:8px;${cy > .5 ? "top" : "bottom"}:8px;`;
  const magStyle = `${corner}background-image:url(${src});background-size:${z * 100}% auto;background-position:${clampP(cx, z)}% ${clampP(cy, z * r.H / r.W)}%`;
  if (bw * bh > .12) mag = false;  // a large box needs no inset
  return `<div class="photo"${maxH ? ` style="max-width:${Math.round(maxH * r.W / r.H)}px"` : ""}><img src="${src}" alt="COCO image with the region boxed" width="${r.W}" height="${r.H}" loading="lazy"><div class="box" style="${red ? "border-color:#e00000;" : ""}left:${bx * 100}%;top:${by * 100}%;width:${bw * 100}%;height:${bh * 100}%"></div>${mag ? `<div class="mag" style="${magStyle}" title="The boxed region, enlarged"></div>` : ""}</div>`;
}
function clampP(c, z) { // background-position percent that centers c, with z the background's size over the inset's
  if (z <= 1.001) return 50;
  return Math.max(0, Math.min(100, (c * z - .5) / (z - 1) * 100));
}
function verdict(hit, word, newObj) {
  return hit ? `<span class="verdict y">names the ${esc(word)}</span>` : `<span class="verdict n">does not name the ${esc(word)}</span>`;
}
function card(title, e, word, cls = "", extra = "") {
  return `<div class="card ${cls}"><h5>${title}${verdict(e.hit, word)}</h5><div class="text">${marked(e.t, e.sp)}</div>${extra}</div>`;
}
function vlmSeg(cur, opts = {}) {
  const tags = opts.tags || ORDER, groups = [["Qwen NLA", tags.filter(t => VLM[t].family === "Qwen")], ["Gemma NLA", tags.filter(t => VLM[t].family === "Gemma")]];
  return `<div class="seg" role="group" aria-label="VLM">` + groups.map(([g, ts]) => `<span class="grp">${g}</span>` + ts.map(t => `<button type="button" data-vlm="${t}" aria-pressed="${t === cur}">${VLM[t].model}${opts.suffix ? opts.suffix(t) : ""}</button>`).join("")).join("") + `</div>`;
}
function regionPicker(cur) {
  return `<div class="seg" role="group" aria-label="Region"><select data-region aria-label="Region" style="border:0;background:transparent;font:500 13px/1.1 var(--f-sans);color:var(--ink);padding:6px 4px;max-width:220px">${D.regions.map((r, k) => `<option value="${k}" ${k === cur ? "selected" : ""}>${k + 1}. ${esc(r.own)} → ${esc(r.new)}</option>`).join("")}</select></div>`;
}
function wirePicker(root) {
  $$("[data-step]", root).forEach(b => b.addEventListener("click", () => setState({ region: (state.region + +b.dataset.step + D.regions.length) % D.regions.length })));
  const s = $("[data-region]", root); if (s) s.addEventListener("change", () => setState({ region: +s.value }));
}

function initExample() {
  const m = D.regions[0].reads["7b"].m.t, cut = m.indexOf(". ");
  $("#nlaExcerpt").textContent = "“" + (cut > 0 ? m.slice(0, cut + 1) : m.slice(0, 160)) + " …”";
}

/* ------------------------------------------------------------------ RQ1 chart */
function initRecogChart() {
  const root = $("#recogChart");
  const rowsQ = ORDER.filter(t => VLM[t].family === "Qwen"), rowsG = ORDER.filter(t => VLM[t].family === "Gemma");
  const bar = (cls, v, dim = false, f = 2) => `<div class="track"><div class="b ${cls}" data-w="${v}" style="width:0"></div><span class="v ${dim ? "dim" : ""}" data-l="${v}" style="left:4px">${fmt(v, f)}</span></div>`;
  const vlmRow = t => {
    const R = REC[t];
    return `<div class="lbl" data-row="${t}">${VLM[t].model}${VLM[t].own ? " †" : ""}</div><div class="row" data-row="${t}">${bar("un", R.unaligned.mean)}${VLM[t].own ? `<div class="track"><span class="v dim" style="left:0">† the Gemma NLA's own model, no map</span></div>` : bar("map", R.mapnla.mean)}</div>`;
  };
  const ticks = [0, 25, 50, 75, 100];
  root.innerHTML = `<div class="chart-top"><div class="chart-title">Regions whose explanation names the COCO object (%) ↑</div><div class="legend"><span><i class="un"></i>Unaligned NLA</span><span><i class="map"></i>MapNLA</span><span><i class="ctl"></i>Control</span></div></div>
    <div class="bars" id="recogBars"><div class="grp">Qwen NLA · Qwen2.5-7B-Instruct, layer 20</div>${rowsQ.map(vlmRow).join("")}
    <div class="grp">Gemma NLA · Gemma-3-12B-IT, layer 32</div>${rowsG.map(vlmRow).join("")}
    <div class="grp">Summary</div>
    <div class="lbl mean">Mean of seven</div><div class="row">${bar("un", D.recog_mean.unaligned)}${bar("map", D.recog_mean.mapnla)}</div>
    <div class="lbl ctl">Shuffled pairs</div><div class="row" data-ctl="shuffled">${bar("ctl", D.controls.shuffled, true, 1)}</div>
    <div class="lbl ctl">Random map</div><div class="row" data-ctl="random">${bar("ctl", D.controls.random, true, 1)}</div>
    <div></div><div class="axis">${ticks.map(v => `<span style="left:${v}%">${v}</span>`).join("")}</div></div>`;
  const grow = () => $$("#recogBars .b").forEach(b => { b.style.width = b.dataset.w + "%"; const v = b.nextElementSibling; if (v) v.style.left = `calc(${b.dataset.w}% + 6px)`; });
  new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); grow(); } }, { threshold: .3 }).observe(root);
  $$("#recogBars .row[data-row]").forEach(row => {
    const t = row.dataset.row, R = REC[t];
    row.addEventListener("mousemove", ev => showTip(`<b>${VLM[t].model}</b><br>Unaligned NLA: ${fmt(R.unaligned.count, "int")} of ${fmt(R.unaligned.n, "int")} regions<br>${VLM[t].own ? "No map: this is the NLA's own model" : `MapNLA: ${fmt(R.mapnla.count, "int")} of ${fmt(R.mapnla.n, "int")} regions`}${VLM[t].own ? "" : `<br>Shuffled-pair control: ${pct(D.controls_per[t].shuffled, 1)} · random map: ${pct(D.controls_per[t].random, 1)}`}`, ev.clientX, ev.clientY));
    row.addEventListener("mouseleave", hideTip);
  });
  $$("#recogBars .row[data-ctl]").forEach(row => {
    const k = row.dataset.ctl;
    row.addEventListener("mousemove", ev => showTip(`<b>${k === "shuffled" ? "Shuffled pairs" : "Random map"} · control</b><br>${k === "shuffled" ? "A map fitted after shuffling which VLM vector pairs with which NLA vector." : "The learned map's singular values with random singular vectors."}<br>Mean of the six mapped VLMs`, ev.clientX, ev.clientY));
    row.addEventListener("mouseleave", hideTip);
  });
  $$(".ref[data-vlm]").forEach(s => {
    const rows = $$(`#recogBars [data-row="${s.dataset.vlm}"]`);
    s.addEventListener("mouseenter", () => { s.classList.add("on"); rows.forEach(r => r.classList.add("hl")); });
    s.addEventListener("mouseleave", () => { s.classList.remove("on"); rows.forEach(r => r.classList.remove("hl")); });
  });
}

/* ------------------------------------------------------------------ RQ2 */
function initReplacement() {
  const root = $("#replaceFig");
  function render() {
    const tg = state.vlm, r = D.regions[state.region], e = r.reads[tg], key = VLM[tg].own ? "u" : "m";
    const before = e[key], after = e[key + "s"], unAfter = e.us;
    const who = VLM[tg].own ? "Gemma NLA, own model" : "MapNLA";
    root.innerHTML = `<div class="ex-ctl">${vlmSeg(tg)}${regionPicker(state.region)}</div>
      <div class="ex-body"><div>
        <div class="compare" id="cmp"><img src="assets/img/r${r.i}.jpg" alt="original image" width="${r.W}" height="${r.H}"><div class="after"><img src="assets/img/r${r.i}_swap.jpg" alt="image with the replacement" width="${r.W}" height="${r.H}"></div><div class="box-o"></div><div class="handle"></div><span class="tag l">Before</span><span class="tag r">After</span></div>
        <div class="photo-cap">Original object: <b>${esc(r.own)}</b> · pasted in: <b>${esc(r.new)}</b><br>${esc(VLM[tg].model)} · ${VLM[tg].own ? "" : `unaligned NLA after the replacement: ${unAfter.hit ? "names the " + esc(r.new) : "does not name the " + esc(r.new)}`}</div>
      </div>
      <div class="cols">
        <div class="card"><h5>${who}, before${verdict(before.hit, r.own)}</h5><div class="text">${marked(before.t, before.sp)}</div></div>
        <div class="card map"><h5>${who}, after${verdict(after.hit, r.new)}</h5><div class="text">${marked(after.t, after.sp)}</div>${after.keep ? `<div class="meta">This explanation still names the ${esc(r.own)} too.</div>` : ""}</div>
      </div></div>`;
    $$("[data-vlm]", root).forEach(b => b.addEventListener("click", () => setState({ vlm: b.dataset.vlm })));
    wirePicker(root);
    const cmp = $("#cmp", root), after_ = $(".after", cmp), handle = $(".handle", cmp);
    const [bx, by, bw, bh] = r.box; const bo = $(".box-o", cmp); Object.assign(bo.style, { position: "absolute", left: bx * 100 + "%", top: by * 100 + "%", width: bw * 100 + "%", height: bh * 100 + "%", border: "2.5px solid #e07b2a", borderRadius: "2px", boxShadow: "0 0 0 1.5px rgba(255,255,255,.7)", pointerEvents: "none" });
    const setX = f => { f = Math.max(0, Math.min(1, f)); after_.style.clipPath = `inset(0 0 0 ${f * 100}%)`; handle.style.left = f * 100 + "%"; };
    const pos = ev => { const rc = cmp.getBoundingClientRect(); setX((ev.clientX - rc.left) / rc.width); };
    let drag = false;
    cmp.addEventListener("pointerdown", ev => { drag = true; cmp.setPointerCapture(ev.pointerId); pos(ev); });
    cmp.addEventListener("pointermove", ev => { if (drag) pos(ev); });
    cmp.addEventListener("pointerup", () => { drag = false; });
    setX(.5);
  }
  state.listeners.push(render); render();

  // summary chart
  const M = D.rep_mean, c = $("#repChart");
  const row = (lbl, cls, v, dim, note = "") => `<div class="lbl ${dim ? "ctl" : ""}">${lbl}</div><div class="row" data-k="${cls}"><div class="track"><div class="b ${cls}" data-w="${v}" style="width:0"></div><span class="v ${dim ? "dim" : ""}" data-l="${v}" style="left:4px">${fmt(v, 1)}${note}</span></div></div>`;
  c.innerHTML = `<div class="cols" style="gap:28px">
    <div><div class="chart-top"><div class="chart-title">Explanations naming the new object (%) ↑ · mean of seven VLMs</div></div>
      <div class="bars" id="repBars">${row("Before (control)", "ctl", M.before, true)}${row("Unaligned NLA", "un", M.unaligned)}${row("MapNLA", "map", M.mapnla)}<div></div><div class="axis">${[0, 25, 50, 75, 100].map(v => `<span style="left:${v}%">${v}</span>`).join("")}</div></div></div>
    <div><div class="chart-top"><div class="chart-title">MapNLA naming the new object (%) ↑ · split by the VLM's answer</div></div>
      <div class="bars" id="gapBars">${row("Answer names it", "map", M.vlm_new)}${row("Answer does not", "un", M.vlm_not)}<div></div><div class="axis">${[0, 25, 50, 75, 100].map(v => `<span style="left:${v}%">${v}</span>`).join("")}</div></div></div></div>`;
  const grow = () => $$("#repChart .b").forEach(b => { b.style.width = b.dataset.w + "%"; b.nextElementSibling.style.left = `calc(${b.dataset.w}% + 6px)`; });
  new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); grow(); } }, { threshold: .3 }).observe(c);
  const per = k => ORDER.map(t => `${VLM[t].model}: ${fmt(REP[t][k], 1)}`).join("<br>");
  const keys = { "repBars": { ctl: "before", un: "unaligned", map: "mapnla" }, "gapBars": { map: "vlm_new", un: "vlm_not" } };
  for (const [id, km] of Object.entries(keys)) $$(`#${id} .row`).forEach(rw => {
    const k = km[rw.dataset.k];
    rw.addEventListener("mousemove", ev => showTip(`<b>Per VLM</b><br>${per(k)}`, ev.clientX, ev.clientY)); rw.addEventListener("mouseleave", hideTip);
  });
}

/* ------------------------------------------------------------------ RQ3 */
function initSteer() {
  const root = $("#steerFig"), AL = D.steer[0].alphas, S = Object.fromEntries(D.steer.map(s => [s.tag, s]));
  const REPORTED = { gemma12b: 0, gemma4b: 0, gemma4it12b: 1 };  // the alpha the paper reports for each Gemma VLM; Qwen VLMs use alpha = 1
  const rep_ = t => (t in REPORTED ? REPORTED[t] : AL.indexOf(1));
  let tg = "7b", ai = rep_(tg);
  function chart() {
    const s = S[tg], W = 560, H = 300, m = { l: 44, r: 18, t: 16, b: 40 };
    const all = [...s.mapnla, ...s.real, ...(s.unaligned || [])], ymax = Math.max(40, Math.ceil(Math.max(...all) / 10) * 10 + 10);
    const x = i => m.l + i * (W - m.l - m.r) / (AL.length - 1), y = v => H - m.b - v / ymax * (H - m.t - m.b);
    const path = (vs, col, dash = "", w = 2.6) => `<path d="${vs.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join("")}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ""}/>` + vs.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === ai ? 5.5 : 3.2}" fill="${i === ai ? col : "#ffffff"}" stroke="${col}" stroke-width="2"/>`).join("");
    let g = "";
    for (let v = 0; v <= ymax; v += 10) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${C.rule}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink3}">${v}</text>`;
    AL.forEach((a, i) => g += `<text x="${x(i)}" y="${H - m.b + 18}" text-anchor="middle" font-size="12" fill="${C.ink}">${a}</text>`);
    g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 4}" text-anchor="middle" font-size="11.5" fill="${C.ink3}">steering strength α</text>`;
    g += `<line x1="${x(ai)}" x2="${x(ai)}" y1="${m.t}" y2="${H - m.b}" stroke="#b9b4aa" stroke-dasharray="3 3"/>`;
    g += `<text x="${x(rep_(tg))}" y="${m.t - 4}" text-anchor="middle" font-size="10.5" fill="${C.ink3}">reported</text>`;
    return `<svg id="steerChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Steering success against alpha">${g}${path(s.random, C.ctl, "5 4", 2.2)}${s.unaligned ? path(s.unaligned, C.un, "2 3", 2) : ""}${path(s.real, C.real)}${path(s.mapnla, C.map, "", 3)}</svg>`;
  }
  function readout() {
    const s = S[tg], rows = [["MapNLA edit", C.map, s.mapnla[ai]], ["Real image edit · reference", C.real, s.real[ai]], ...(s.unaligned ? [["Unaligned NLA edit", C.un, s.unaligned[ai]]] : []), ["Random direction · control", C.ctl, s.random[ai]]];
    return `<div class="readout">${rows.map(([k, c, v]) => `<div><i style="background:${c}"></i><span>${k}</span><b>${fmt(v, 1)}%</b></div>`).join("")}</div>
      <p class="cap" style="margin-top:10px">${s.model} at layer ${s.layer}, ${s.where === "aligned" ? "the aligned layer" : "an earlier layer than the aligned one"} · ${fmt(s.n, "int")} regions</p>`;
  }
  function example() {
    const r = D.regions[state.region], st = r.steer, a = AL[ai].toFixed(1), row = st.by_alpha[a];
    const mtext = r.reads["7b"].m;
    const ansCell = (x, k) => x == null ? `<span class="ans na">not editable</span>` : `<span class="ans ${x.hit ? "y" : ""}" title="${esc(x.a)}">${esc(x.a)}</span>`;
    const body = st.editable
      ? `<div class="cols"><div class="card"><h5>MapNLA explanation</h5><div class="text">${excerpt(mtext.t, mtext.sp, ["own"])}</div></div><div class="card map"><h5>Edited: “${esc(r.own)}” → “${esc(r.new)}”</h5><div class="text">${excerpt(st.edit.t, st.edit.sp, ["new"])}</div></div></div>`
      : `<div class="card"><h5>No edit possible</h5><div class="text">MapNLA's explanation for this region does not name the ${esc(r.own)}, so there is no word to replace. The region counts as a failure.</div></div>`;
    return `<div class="ex-ctl ex-split" style="justify-content:space-between"><b style="font:600 14px/1.3 var(--f-sans)">Example · Qwen2.5-VL-7B · layer 20 · α = ${AL[ai]}</b>${regionPicker(state.region)}</div>
      <div class="ex-body"><div>${photo(r, "orig", true, true)}<p class="q">The VLM sees the red box and the question “${esc(st.q)}”</p></div><div>${body}
      <div class="answers"><span class="k">No steering</span><span class="ans ${st.own_answer && false ? "y" : ""}">${esc(st.own_answer)}</span>
      <span class="k">+ direction from the edited explanation</span>${ansCell(row.edit)}
      <span class="k">+ real image edit direction · reference</span>${ansCell(row.real)}
      <span class="k">+ random direction · control</span>${ansCell(row.random)}</div>
      <p class="cap">An orange answer names the ${esc(r.new)}, the object pasted in for RQ2.</p></div></div>`;
  }
  function render() {
    root.innerHTML = `<div class="steer-ctl">${vlmSeg(tg, { tags: D.steer.map(s => s.tag), suffix: t => S[t].where === "earlier" ? ` · L${S[t].layer}` : "" })}
      <div class="alpha"><span>Steering strength α</span><div class="seg" role="group" aria-label="Steering strength">${AL.map((v, i) => `<button type="button" data-a="${i}" aria-pressed="${i === ai}">${v}</button>`).join("")}</div></div></div>
      <div class="steer-grid"><div>${chart()}</div><div>${readout()}</div></div>
      ${example()}`;
    $$("[data-vlm]", root).forEach(b => b.addEventListener("click", () => { tg = b.dataset.vlm; ai = rep_(tg); render(); }));
    $$("[data-a]", root).forEach(b => b.addEventListener("click", () => { ai = +b.dataset.a; render(); }));
    wirePicker(root);
  }
  state.listeners.push(render); render();
}

/* ------------------------------------------------------------------ RQ4 */
function initOutside() {
  const O = D.outside, L = O.layers, n = L.depth.length, QW = C.indigo, GM = "#d4a030";
  const signed = v => (v < 0 ? "−" : "+") + fmt(Math.abs(v), 1);

  // the gap by depth
  const root = $("#outsideFig"); let di = L.third;
  const W = 560, H = 300, m = { l: 44, r: 18, t: 16, b: 40 }, y0 = -0.5, y1 = 4;
  const x = d => m.l + d * (W - m.l - m.r), y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  const depthName = i => i === 0 ? "At the input embeddings" : i === n - 1 ? "At the last layer" : `At ${Math.round(L.depth[i] * 100)}% of the depth`;
  function chart() {
    const pts = vs => vs.map((v, i) => x(L.depth[i]).toFixed(1) + "," + y(v).toFixed(1));
    const line = (vs, col, w) => `<path d="M${pts(vs).join("L")}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"/>`;
    let g = "";
    for (let v = 0; v <= y1; v += 1) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${C.rule}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink3}">${v}</text>`;
    [[0, "Input"], [.25, "1/4"], [.5, "1/2"], [.75, "3/4"], [1, "Last"]].forEach(([d, t]) => g += `<text x="${x(d)}" y="${H - m.b + 18}" text-anchor="middle" font-size="12" fill="${C.ink}">${t}</text>`);
    g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 4}" text-anchor="middle" font-size="11.5" fill="${C.ink3}">VLM layer (share of the depth)</text>`;
    g += `<line x1="${x(L.depth[di])}" x2="${x(L.depth[di])}" y1="${m.t}" y2="${H - m.b}" stroke="#b9b4aa" stroke-dasharray="3 3"/>`;
    g += `<path d="M${pts(L.hi).join("L")}L${pts(L.lo).reverse().join("L")}Z" fill="${C.map}" opacity=".14"/>`;
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="${C.un}" stroke-width="2" stroke-dasharray="5 4"/><text x="${W - m.r}" y="${y(0) + 15}" text-anchor="end" font-size="10.5" fill="${C.ink3}">guess rate · control</text>`;
    g += line(L.qwen, QW, 1.6) + line(L.gemma, GM, 1.6) + line(L.seven, C.map, 3);
    g += L.seven.map((v, i) => `<circle cx="${x(L.depth[i])}" cy="${y(v)}" r="${i === di ? 5.5 : 3.2}" fill="${i === di ? C.map : "#ffffff"}" stroke="${C.map}" stroke-width="2"/>`).join("");
    return `<svg id="outsideChart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Outside objects named above the guess rate, by depth">${g}</svg>`;
  }
  function readout() {
    const rows = [["MapNLA · mean of seven VLMs", C.map, L.seven[di]], ["Four Qwen VLMs", QW, L.qwen[di]], ["Three Gemma VLMs", GM, L.gemma[di]]];
    return `<div class="readout">${rows.map(([k, c, v]) => `<div><i style="background:${c}"></i><span>${k}</span><b>${signed(v)}</b></div>`).join("")}</div>
      <p class="cap" style="margin-top:10px">${depthName(di)}, explanations name the outside object in ${fmt(L.hit[di], 1)}% of pairs, compared to a guess rate of ${fmt(L.control[di], 1)}% (95% interval of the gap: ${fmt(L.lo[di], 1)} to ${fmt(L.hi[di], 1)} points) · ${fmt(O.pairs, "int")} pairs</p>`;
  }
  function renderGap() {
    root.innerHTML = `<div class="chart-top"><div class="chart-title">Outside objects named above the guess rate (points) ↑</div></div><div class="steer-grid"><div>${chart()}</div><div>${readout()}</div></div>`;
    const svg = $("#outsideChart", root);
    const pick = ev => { const rc = svg.getBoundingClientRect(), d = ((ev.clientX - rc.left) / rc.width * W - m.l) / (W - m.l - m.r); let k = 0; L.depth.forEach((v, i) => { if (Math.abs(v - d) < Math.abs(L.depth[k] - d)) k = i; }); if (k !== di) { di = k; renderGap(); } };
    svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick);
  }
  renderGap();

  // one region in three images: each row pairs an image with the explanation of its box
  const cf = $("#contextFig"), EX = O.examples, K = O.context, CN = { orig: "Original image", box: "Box only", swap: "Box in another image" }, CONDS = ["orig", "box", "swap"];
  let tg = "7b", ri = 0;
  const pos = bb => `left:${bb[0] * 100}%;top:${bb[1] * 100}%;width:${bb[2] * 100}%;height:${bb[3] * 100}%`;
  const chips = e => { const a = [...e.old, ...e.new].map(esc); return a.length ? `<span class="verdict y">names the ${a.length > 1 ? a.slice(0, -1).join(", the ") + " and the " + a[a.length - 1] : a[0]}</span>` : `<span class="verdict n">names no outside object</span>`; };
  function renderCtx() {
    const r = EX[ri], e = r.reads[tg];
    const row = c => {
      const x = e[c];
      const marks = c === "orig" ? x.old.flatMap(nm => (r.old_boxes[nm] || []).map(bb => `<div class="obox" style="${pos(bb)}"></div>`)) : c === "swap" ? x.new.flatMap(nm => (r.new_boxes[nm] || []).map(bb => `<div class="obox new" style="${pos(bb)}"></div>`)) : [];
      const note = c === "orig" ? `Outside the box: ${r.old.length ? r.old.map(esc).join(", ") : "no scored object"}` : c === "box" ? "Everything outside the box is gray" : `New in this image: ${r.new.map(esc).join(", ")}`;
      return `<div class="ctx-row"><div>
          <div class="photo"><img src="assets/img/c${r.i}${c === "orig" ? "" : "_" + c}.jpg" alt="${CN[c]} with the region boxed" width="${r.W}" height="${r.H}" loading="lazy"><div class="box" style="${pos(r.box)}"></div>${marks.join("")}</div>
          <div class="photo-cap">${note}</div></div>
        <div class="card"><h5>${CN[c]}${chips(x)}</h5><div class="text">${marked(x.t, x.sp)}</div></div></div>`;
    };
    cf.innerHTML = `<div class="ex-ctl">${vlmSeg(tg, { tags: K.donors })}<div class="seg" role="group" aria-label="Region"><select data-ex aria-label="Region" style="border:0;background:transparent;font:500 13px/1.1 var(--f-sans);color:var(--ink);padding:6px 4px;max-width:220px">${EX.map((q, k) => `<option value="${k}" ${k === ri ? "selected" : ""}>${k + 1}. ${esc(q.own)}</option>`).join("")}</select></div></div>
      <div class="ctx-legend"><span>Boxed object: <b>${esc(r.own)}</b></span><span>Underlined in blue: an <b class="out">object outside the box in the original image</b></span><span>in orange: an <b class="new">object of the new image</b></span></div>
      <div class="ctx-rows">${CONDS.map(row).join("")}</div>`;
    $$("[data-vlm]", cf).forEach(b => b.addEventListener("click", () => { tg = b.dataset.vlm; renderCtx(); }));
    $("[data-ex]", cf).addEventListener("change", ev => { ri = +ev.target.value; renderCtx(); });
  }
  renderCtx();

  // what the explanations name when only the surroundings change: change from the original image, with the prediction under each bar
  const cc = $("#contextChart"), CW = 660, CH = 330, mm = { l: 62, r: 8, t: 50, b: 46 }, ylo = -4, yhi = 2.6;
  const yy = v => mm.t + (yhi - v) / (yhi - ylo) * (CH - mm.t - mm.b), pw = (CW - mm.l - mm.r) / 2;
  const cases = [["box", "Scene removed", "box alone on gray", { old: "fewer", new: "no change" }], ["swap", "Scene replaced", "box in another image", { old: "fewer", new: "more" }]];
  const kinds = [["old", "Objects of the original scene", C.unFill, C.un], ["new", "Objects of the new scene", C.map, C.map]];
  let g = `<text transform="translate(14 ${(mm.t + CH - mm.b) / 2}) rotate(-90)" text-anchor="middle" font-size="11.5" fill="${C.ink3}">Change in objects named, from the original image (points)</text>`;
  for (let v = -3; v <= 2; v++) g += `<line x1="${mm.l}" x2="${CW - mm.r}" y1="${yy(v)}" y2="${yy(v)}" stroke="${C.rule}"/><text x="${mm.l - 8}" y="${yy(v) + 4}" text-anchor="end" font-size="11" fill="${C.ink3}">${v > 0 ? "+" + v : v < 0 ? "−" + -v : 0}</text>`;
  cases.forEach(([cond, head, sub, expect], p) => {
    const px = mm.l + p * pw;
    g += `<text x="${px + pw / 2}" y="${mm.t - 26}" text-anchor="middle" font-size="13" fill="${C.ink}" font-weight="600">${head}</text><text x="${px + pw / 2}" y="${mm.t - 10}" text-anchor="middle" font-size="11" fill="${C.ink3}">(${sub})</text>`;
    if (p) g += `<line x1="${px}" x2="${px}" y1="${mm.t - 4}" y2="${CH - mm.b + 4}" stroke="${C.rule}"/>`;
    kinds.forEach(([key, label, fill, line], k) => {
      const m = K.delta[cond][key], cx = px + pw * (k ? .68 : .32), bw = pw * .2, top = Math.min(yy(0), yy(m.v)), hgt = Math.abs(yy(m.v) - yy(0));
      const dots = K.donors.map((t, q) => [cx + ((q * 3 % K.donors.length) / Math.max(1, K.donors.length - 1) - .5) * bw * .7, K.per[t][key][cond] - K.per[t][key].orig]);
      g += `<g class="cbar" data-cond="${cond}" data-key="${key}"><rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${Math.max(hgt, 1)}" fill="${fill}" stroke="${line}" stroke-width="1.5"/>`;
      g += `<line x1="${cx}" x2="${cx}" y1="${yy(m.ci[0])}" y2="${yy(m.ci[1])}" stroke="${C.ink}" stroke-width="1.4"/><line x1="${cx - 5}" x2="${cx + 5}" y1="${yy(m.ci[0])}" y2="${yy(m.ci[0])}" stroke="${C.ink}" stroke-width="1.4"/><line x1="${cx - 5}" x2="${cx + 5}" y1="${yy(m.ci[1])}" y2="${yy(m.ci[1])}" stroke="${C.ink}" stroke-width="1.4"/>`;
      g += dots.map(([dx, dv]) => `<circle cx="${dx.toFixed(1)}" cy="${yy(dv).toFixed(1)}" r="3.1" fill="#ffffff" stroke="#3a3a3a" stroke-width="1.1"/>`).join("");
      g += `<text x="${cx + bw / 2 + 8}" y="${yy(m.v) + (Math.abs(m.v) < .3 ? -10 : 4)}" font-size="13" font-weight="600" fill="${key === "new" ? "#B85B00" : C.ink3}" paint-order="stroke" stroke="#ffffff" stroke-width="3">${signed(m.v)}</text>`;
      g += `<rect x="${cx - pw * .2}" y="${mm.t}" width="${pw * .4}" height="${CH - mm.t - mm.b}" fill="transparent"/></g>`;
      g += `<text x="${cx}" y="${CH - mm.b + 18}" text-anchor="middle" font-size="11" fill="${C.ink3}">predicted:</text><text x="${cx}" y="${CH - mm.b + 32}" text-anchor="middle" font-size="11" fill="${C.ink3}">${expect[key]}</text>`;
    });
  });
  g += `<line x1="${mm.l}" x2="${CW - mm.r}" y1="${yy(0)}" y2="${yy(0)}" stroke="${C.ink}" stroke-width="1.3"/>`;
  cc.innerHTML = `<div class="chart-top"><div class="chart-title">What explanations name when only the surroundings change · mean of ${fmt(K.n, "word")} VLMs, one dot per VLM</div><div class="legend"><span><i class="un"></i>Objects of the original scene</span><span><i class="map"></i>Objects of the new scene</span></div></div>
    <svg id="contextSvg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="Change in the objects that explanations name, from the original image, with the scene removed and with the scene replaced">${g}</svg>`;
  $$("#contextSvg .cbar").forEach(b => {
    const key = b.dataset.key, cond = b.dataset.cond;
    b.addEventListener("mousemove", ev => showTip(`<b>${key === "old" ? "Objects of the original scene" : "Objects of the new scene"} · ${cond === "box" ? "scene removed" : "scene replaced"}</b><br>${K.donors.map(t => `${VLM[t].model}: ${fmt(K.per[t][key].orig, 2)}% → ${fmt(K.per[t][key][cond], 2)}% (${signed(K.per[t][key][cond] - K.per[t][key].orig)})`).join("<br>")}`, ev.clientX, ev.clientY));
    b.addEventListener("mouseleave", hideTip);
  });
}

/* ------------------------------------------------------------------ method figure */
function initMethod() {
  const svg = $("#methodSvg"), note = $("#methodNote"), P = D.phrases;
  const rnd = (i, k) => { const x = Math.sin(i * 91.7 + k * 13.3) * 9137.1; return x - Math.floor(x); };
  const dots = (x, y, w, hh, seed, ids) => { let s = ""; for (let i = 0; i < 26; i++) s += `<circle cx="${x + 18 + rnd(i, seed) * (w - 36)}" cy="${y + 34 + rnd(i, seed + 1) * (hh - 50)}" r="4.2" fill="#9aa3c6" opacity=".75"/>`; ids.forEach((p, i) => { s += `<circle class="pd" data-p="${i}" cx="${x + 30 + rnd(i + 40, seed) * (w - 60)}" cy="${y + 40 + rnd(i + 40, seed + 1) * (hh - 62)}" r="5.5" fill="#2e3a6e"/>`; }); return s; };
  let s = `<defs><marker id="ah" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2e3a6e"/></marker><marker id="ahO" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#E57200"/></marker></defs>`;
  P.forEach((p, i) => {
    const y = 48 + i * 68;
    s += `<g class="ph" data-p="${i}" style="cursor:pointer"><rect x="14" y="${y - 20}" width="232" height="40" rx="20" fill="#f1efea" stroke="#dedbd3"/><text x="130" y="${y + 5}" text-anchor="middle" font-family="Source Serif 4, serif" font-style="italic" font-size="14.5" fill="#1e1a14">“${esc(p)}”</text></g>`;
    s += `<path d="M246,${y} C285,${y} 285,110 320,110" fill="none" stroke="#c9c3d6" stroke-width="1.3" marker-end="url(#ah)"/><path d="M246,${y} C285,${y} 285,290 320,290" fill="none" stroke="#c9c3d6" stroke-width="1.3" marker-end="url(#ah)"/>`;
  });
  s += `<text x="130" y="390" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="12" fill="#6b5e4a">+ ${fmt(D.meta.n_train - P.length, "int")} more Visual Genome phrases</text>`;
  const box = (x, y, t1, t2) => `<rect x="${x}" y="${y}" width="190" height="64" rx="12" fill="#f7f6f3" stroke="#2e3a6e" stroke-width="1.6"/><text x="${x + 95}" y="${y + 28}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="16" fill="#2e3a6e">${t1}</text><text x="${x + 95}" y="${y + 48}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.5" fill="#6b5e4a">${t2}</text>`;
  s += box(322, 78, "Qwen2.5-VL-7B", "the VLM · layer 20") + box(322, 258, "Qwen2.5-7B-Instruct", "the NLA's model · layer 20");
  s += `<path d="M512,110 L556,110" stroke="#2e3a6e" stroke-width="1.6" marker-end="url(#ah)"/><path d="M512,290 L556,290" stroke="#2e3a6e" stroke-width="1.6" marker-end="url(#ah)"/>`;
  s += `<rect x="560" y="40" width="230" height="140" rx="14" fill="#ffffff" stroke="#2e3a6e" stroke-width="1.6"/><text x="574" y="60" font-family="DM Sans, sans-serif" font-size="12" fill="#2e3a6e">VLM space</text>${dots(560, 40, 230, 140, 3, P)}`;
  s += `<rect x="560" y="220" width="230" height="140" rx="14" fill="#ffffff" stroke="#2e3a6e" stroke-width="1.6"/><text x="574" y="240" font-family="DM Sans, sans-serif" font-size="12" fill="#2e3a6e">NLA space</text>${dots(560, 220, 230, 140, 7, P)}`;
  s += `<g class="m-av"><path d="M650,184 L650,214" stroke="#E57200" stroke-width="4" marker-end="url(#ahO)"/><rect x="590" y="186" width="54" height="24" rx="12" fill="#E57200"/><text x="617" y="202" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="11" fill="#fff">AV-map</text></g>`;
  s += `<g class="m-ar"><path d="M712,216 L712,186" stroke="#E57200" stroke-width="4" marker-end="url(#ahO)"/><rect x="718" y="186" width="54" height="24" rx="12" fill="#E57200"/><text x="745" y="202" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="11" fill="#fff">AR-map</text></g>`;
  s += `<g class="m-av"><path d="M792,262 L838,262" stroke="#2e3a6e" stroke-width="1.6" marker-end="url(#ah)"/><rect x="842" y="236" width="140" height="52" rx="12" fill="#f7f6f3" stroke="#2e3a6e" stroke-width="1.6"/><text x="912" y="259" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#2e3a6e">AV · frozen</text><text x="912" y="277" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#6b5e4a">→ explanation</text></g>`;
  s += `<g class="m-ar"><path d="M838,322 L794,322" stroke="#2e3a6e" stroke-width="1.6" marker-end="url(#ah)"/><rect x="842" y="298" width="140" height="52" rx="12" fill="#f7f6f3" stroke="#2e3a6e" stroke-width="1.6"/><text x="912" y="321" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="600" font-size="15" fill="#2e3a6e">AR · frozen</text><text x="912" y="339" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#6b5e4a">← edited explanation</text></g>`;
  s += `<g class="m-ar"><text x="802" y="114" font-family="DM Sans, sans-serif" font-size="13" fill="#E57200" font-weight="600">→ steer the VLM</text></g>`;
  s += `<line class="pair" x1="0" y1="0" x2="0" y2="0" stroke="#E57200" stroke-width="1.6" stroke-dasharray="4 4" opacity="0"/>`;
  s += `<text x="560" y="392" font-family="DM Sans, sans-serif" font-size="12" fill="#6b5e4a">Schematic. Dots stand for phrase vectors and are not real activations.</text>`;
  svg.innerHTML = s;
  const notes = { av: "The AV-map moves a VLM vector into the NLA's space, where the frozen AV can explain it.", ar: "The AR-map moves an AR reconstruction back into the VLM's space, where it can steer the VLM." };
  const setPath = p => { $$("#methodFig [data-path]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.path === p))); $$(".m-av", svg).forEach(g => g.style.opacity = p === "av" ? 1 : .42); $$(".m-ar", svg).forEach(g => g.style.opacity = p === "ar" ? 1 : .42); note.textContent = notes[p]; };
  $$("#methodFig [data-path]").forEach(b => b.addEventListener("click", () => setPath(b.dataset.path)));
  setPath("av");
  const pair = $(".pair", svg);
  $$(".ph", svg).forEach(g => {
    g.addEventListener("mouseenter", () => { const i = g.dataset.p, ds = $$(`.pd[data-p="${i}"]`, svg); ds.forEach(d => { d.setAttribute("fill", "#E57200"); d.setAttribute("r", 7.5); }); pair.setAttribute("x1", ds[0].getAttribute("cx")); pair.setAttribute("y1", ds[0].getAttribute("cy")); pair.setAttribute("x2", ds[1].getAttribute("cx")); pair.setAttribute("y2", ds[1].getAttribute("cy")); pair.setAttribute("opacity", 1); $("rect", g).setAttribute("fill", "#fbe3cc"); });
    g.addEventListener("mouseleave", () => { $$(".pd", svg).forEach(d => { d.setAttribute("fill", "#2e3a6e"); d.setAttribute("r", 5.5); }); pair.setAttribute("opacity", 0); $("rect", g).setAttribute("fill", "#f1efea"); });
  });
}

/* ------------------------------------------------------------------ video, contents, citation */
function initToc() {
  const links = $$(".toc a"), map = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const heads = [...map.keys()].map(id => document.getElementById(id)).filter(Boolean);
  const on = () => { let cur = heads[0]; for (const hd of heads) if (hd.getBoundingClientRect().top < innerHeight * .3) cur = hd; links.forEach(a => a.classList.toggle("on", a === map.get(cur.id))); };
  addEventListener("scroll", on, { passive: true }); on();
}
function initBib() {
  const b = $("#copyBib"); b.addEventListener("click", () => { const t = $("#bib").textContent.replace(/^Copy/, "").replace(/^Copied/, ""); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy", 1500); }).catch(() => {}); });
}

/* ------------------------------------------------------------------ case viewer at the top */
function excerpt(text, spans, kinds) {
  // the sentence that holds the first matching span, or the first sentence when there is none
  const bounds = []; let s = 0, m; const re = /\.\s+(?=[A-Z"“'(])/g;
  while ((m = re.exec(text))) { bounds.push([s, m.index + 1]); s = m.index + m[0].length; }
  bounds.push([s, text.length]);
  const sp = spans.filter(x => kinds.includes(x[2]));
  let k = sp.length ? bounds.findIndex(([a, b]) => sp[0][0] >= a && sp[0][0] < b) : 0; if (k < 0) k = 0;
  const [a, b] = bounds[k];
  const local = sp.filter(([x, y]) => x >= a && y <= b).map(([x, y, kk]) => [x - a, y - a, kk]);
  return (a > 0 ? "… " : "") + marked(text.slice(a, b), local) + (b < text.length ? " …" : "");
}
function initCases() {
  window.MapNLAWindow.mount($("#caseIn"), $("#caseOut"));
}

/* Fade the bottom of a long explanation until it is scrolled to the end. */
function fadeTexts() { $$(".text").forEach(t => t.classList.toggle("fade", t.scrollHeight > t.clientHeight + 4 && t.scrollTop + t.clientHeight < t.scrollHeight - 4)); }
document.addEventListener("scroll", e => { if (e.target.classList && e.target.classList.contains("text")) fadeTexts(); }, true);
state.listeners.push(() => requestAnimationFrame(fadeTexts));

if (window.katex) $$(".tex").forEach(e => katex.render(e.dataset.tex, e, { displayMode: e.tagName === "DIV", throwOnError: false }));

initCases(); initExample(); initMethod(); initRecogChart(); initReplacement(); initSteer(); initOutside(); initToc(); initBib(); requestAnimationFrame(fadeTexts); addEventListener("resize", fadeTexts);
})();
