"use strict";
// Everything around the field: the score, the ad somebody picks, the search, the list and the film.
(() => {
  const $ = (id) => document.getElementById(id), F = Field, ads = F.ads, T = NIGHT.totals, root = document.documentElement;
  const film = root.classList.contains("film"), cover = root.classList.contains("cover"), embed = root.classList.contains("embed"), bare = film || cover;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width: 860px) and (max-aspect-ratio: 5/4)");
  const first = $("first"), stage = $("stage"), sheet = $("sheet"), panel = $("panel"), hits = $("hits"), input = $("find"), found = $("found");
  const say = F.say, QUARTER = { Q1: "1st quarter", Q2: "2nd quarter", Halftime: "Halftime", Q3: "3rd quarter", Q4: "4th quarter" };
  const WORDS = "none one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== ""));
    return e;
  };

  let view, at = -1, face = null, close = false, hover = -1, words = null, frame = 0, busy = false, opening = false, chart = null;

  // ---------- size ----------
  function lay() {
    const one = first.classList.contains("one");
    if (one) first.classList.remove("one");
    const w = stage.clientWidth, h = stage.clientHeight;
    sheet.style.height = `${h}px`;
    if (one) first.classList.add("one");
    F.lay(w, h, Math.min(window.devicePixelRatio || 1, bare ? 4 : 2.5), bare ? 9 : 1.35, bare && innerHeight > innerWidth);
    [...hits.children].forEach((b) => {
      const r = F.blocks[b.value];
      Object.assign(b.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${Math.max(r.w, 20)}px`, height: `${Math.max(r.h, 16)}px` });
    });
  }
  const safe = () => {
    const [w, h] = F.size;
    const top = $("lens").hidden ? 0 : $("lens").offsetHeight;
    return phone.matches ? { x: 0, y: top, w, h: stage.clientHeight - top } : { x: 0, y: top, w: w - (panel.hidden ? 0 : panel.offsetWidth), h: h - top };
  };

  // ---------- the score ----------
  function put(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }
  function score(clock, quarter, who, stars, whose, brand) {
    put("clock", clock); put("quarter", quarter); put("starsWho", who); put("starsGot", stars); put("brandWho", whose); put("brandGot", brand);
  }
  const finalScore = () => score("Final score", bare ? "extra Wikipedia readers" : "extra readers", `Stars in ${T.pairs} ads`, say(T.stars), "Their brands", say(T.brands));
  function adScore(i, star = null) {
    const a = ads[i], s = star ?? topStar(a);
    score(`${F.clock(F.minutes(a.time))} pm`, QUARTER[a.quarter], s ? s.name : "Star in the ad", s ? F.got(s.extra) : a.atGame.length ? "not counted" : "none", a.brand, a.extra === null ? "no page" : F.got(a.extra));
  }
  const topStar = (a) => a.stars.reduce((m, s) => (!m || s.extra > m.extra ? s : m), null);

  // ---------- drawing and moving ----------
  function render(more = {}) { F.draw({ view, focus: at, hover, label: at < 0 && !busy && (hover < 0 || hover === F.lead) ? 1 : 0, near: words, ...more }); }
  function animate(ms, step, then) {
    cancelAnimationFrame(frame);
    busy = true;
    const end = () => { busy = false; then?.(); };
    if (!ms || calm.matches) { step(1); return end(); }
    let from = 0;
    const tick = (now) => {
      from ||= now;
      const t = Math.min(1, (now - from) / ms);
      if (t < 1) frame = requestAnimationFrame(tick);
      step(t);
      if (t === 1) end();
    };
    frame = requestAnimationFrame(tick);
  }
  function go(to, { ms, each, then } = {}) {
    const path = F.fly(view, to);
    words = null;
    animate(ms ?? F.clamp(path.far * 560, 420, 2400), (t) => { const q = F.ease(t); view = path.at(q); each?.(q); render({ quick: t < 1 }); }, () => { then?.(); render(); });
  }

  // ---------- one ad ----------
  function pick(i, { star = null, keyboard = false } = {}) {
    const a = ads[i];
    opening = false;
    at = i; face = star ?? topStar(a); close = false; hover = -1;
    first.classList.add("one");
    panel.hidden = false;
    hits.hidden = true;
    $("lens").hidden = false;
    $("near").hidden = !F.blocks[i];
    $("near").textContent = nearText();
    fill();
    adScore(i, face);
    go(F.onAd(i, safe()), { then: () => { words = F.adWords(i, view, safe()); } });
    if (keyboard) panel.querySelector("h2").focus({ preventScroll: true });
    if (!embed && !bare) history.replaceState(null, "", `#${slug(a.brand)}`);
  }
  function whole({ keyboard = false } = {}) {
    const was = at;
    at = -1; close = false; hover = -1;
    first.classList.remove("one");
    panel.hidden = true;
    hits.hidden = false;
    $("lens").hidden = true;
    finalScore();
    go(F.whole());
    if (keyboard) (hits.querySelector(`[value="${was}"]`) ?? $("play")).focus({ preventScroll: true });
    if (!embed && !bare) history.replaceState(null, "", location.pathname + location.search);
  }
  function nearer(on) {
    close = on;
    $("near").textContent = nearText();
    go(on ? F.onBrand(at, safe()) : F.onAd(at, safe()), {
      each: (q) => chart?.zoom(on ? q : 1 - q),
      then: () => { words = on ? F.closeWords(at, view, safe()) : F.adWords(at, view, safe()); },
    });
  }
  const nearText = () => (close ? "Step back" : "Zoom in on the brand");
  const slug = (s) => s.normalize("NFD").replace(/[^a-z0-9]/gi, "");

  function localTime(a) {
    const show = (zone) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(new Date(a.utc)).toLowerCase();
    const here = show(undefined);
    return here === show("America/New_York") ? "" : `, ${here} where you are`;
  }
  function fill() {
    const a = ads[at], stars = [...a.stars].sort((x, y) => y.extra - x.extra);
    const faces = stars.map((s) => el("button", { type: "button", onclick: () => { face = s; fill(); adScore(at, s); } }, `${s.name} ${F.got(s.extra)}`));
    faces.forEach((b, k) => b.setAttribute("aria-pressed", String(stars[k] === face)));
    const spots = a.spots > 1 ? ` in ${WORDS[a.spots]} spots` : "";
    const price = a.each ? `That's about $${say(a.each)} for each extra reader.`
      : a.extra === null ? "Its readers can't be counted, so there's no price per reader."
      : a.extra > 0 ? "The rise is too small to tell from an ordinary night, so there's no price per reader."
      : "It had no extra readers, so there's no price per reader.";
    const other = face && face.until < 13 ? ads.find((x, k) => k > at && x.stars.some((s) => s.name === face.name)) : null;
    const less = stars.filter((s) => s.extra < 0).map((s) => s.name);
    const about = [a.cause, a.about === "The product's own article." ? "" : a.about, less.length ? `${list(less)} had fewer readers than usual.` : "",
      other ? `${face.name} was in ${other.brand}'s ad too and counts for that one from ${(+NIGHT.hours[face.until] + 11) % 12 + 1} pm.` : "",
      ...a.atGame.map((s) => `${s.name} isn't counted (${s.why}).`), !a.stars.length && !a.atGame.length ? "No famous face was named for this ad, so it isn't part of the picture." : ""].filter(Boolean);
    const [w, h] = phone.matches ? [panel.clientWidth - 28, embed ? 118 : 136] : [panel.clientWidth - (innerWidth > 1040 ? 36 : 28), F.clamp(F.size[1] * (F.size[1] < 420 ? .285 : .36), 94, 230)];
    chart = a.views || face ? drawChart(a, face, w, h) : null;
    panel.replaceChildren(
      el("h2", { tabIndex: -1 }, a.brand),
      el("p", {}, `${F.clock(F.minutes(a.time))} pm in New York${localTime(a)}. ${a.seconds} seconds${spots}, about $${a.millions} million.`),
      el("p", { className: "price" }, price),
      faces.length ? el("div", { className: "faces" }, faces) : "",
      chart ? chart.svg : "",
      about.length ? el("p", { className: "about" }, about.join(" ")) : "",
      el("div", { className: "step" },
        el("button", { type: "button", onclick: (e) => step(-1, e) }, "Earlier ad"), el("button", { type: "button", onclick: (e) => step(1, e) }, "Next ad")),
    );
    if (chart) chart.zoom(close ? 1 : 0);
    panel.scrollTop = 0;
  }
  function step(by, e) {
    const row = ads.map((_, i) => i).filter((i) => ads[i].pair || i === at), next = row[(row.indexOf(at) + by + row.length) % row.length], label = e.currentTarget.textContent;
    pick(next);
    [...panel.querySelectorAll(".step button")].find((b) => b.textContent === label).focus({ preventScroll: true });
  }

  // ---------- hour by hour ----------
  function drawChart(a, star, w, h) {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    const add = (tag, attrs, text, into = svg) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text !== undefined) e.textContent = text;
      into.append(e);
      return e;
    };
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.style.height = `${h}px`;
    const top = 24, foot = h - 33, tall = foot - top, slot = w / 13, n = 13;
    const rows = [star && { ...star, from: a.from, x: .1, wide: .5, color: "#fff" }, a.views && { ...a, name: a.brand, until: n, from: a.from, x: star ? .66 : .15, wide: star ? .26 : .7, color: "#ffe14a" }].filter(Boolean);
    const peak = (r) => r.views.reduce((m, v, i) => (i >= r.from && v > r.views[m] ? i : m), r.from);
    const most = (r) => Math.max(...r.views, ...r.usual), far = most(rows[0]) * 1.06, near = most(rows.at(-1)) * 1.12;
    const grid = add("g", {}), plot = add("svg", { x: 0, y: top - 4, width: w, height: tall + 4, viewBox: `0 ${top - 4} ${w} ${tall + 4}` });
    for (const r of rows) {
      r.bars = r.views.map((v, i) => {
        const x = (i + r.x) * slot, width = r.wide * slot, counted = i >= r.from && i < r.until;
        const low = counted ? Math.min(v, r.usual[i]) : v;
        return { low, high: counted ? Math.max(0, v - r.usual[i]) : 0,
          usual: add("rect", { x, width, fill: r.color, opacity: .42 }, undefined, plot), extra: add("rect", { x, width, fill: r.color }, undefined, plot) };
      });
      r.peak = peak(r);
      r.label = add("text", { "font-weight": 700, style: `fill:${r.color}` }, "");
    }
    add("rect", { x: 0, y: foot, width: w, height: 1.5, fill: "#fff" });
    const adX = (a.from + (F.minutes(a.time) % 60) / 60) * slot;
    [0, 3, 6, 9, 12].forEach((i) => {
      const hour = +NIGHT.hours[i], x = i === 0 ? 0 : i === 12 ? w : (i + .5) * slot;
      if (i && Math.abs(x - adX) < 26) return;
      add("text", { x, y: foot + 15, "text-anchor": i === 0 ? "start" : i === 12 ? "end" : "middle" }, `${(hour + 11) % 12 + 1} ${hour >= 12 ? "pm" : "am"}`);
    });
    add("path", { d: `M${adX} ${foot + 2}l5 9h-10z`, fill: "#ffe14a" });
    add("text", { x: F.clamp(adX, 22, w - 22), y: foot + 29, "text-anchor": "middle", style: "fill:#ffe14a", "font-weight": 700 }, "the ad");
    const head = add("text", { x: 0, y: 11 });
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", rows.map((r) => `${r.name} had ${say(r.views[r.peak])} views in the best hour, against about ${say(r.usual[r.peak])} usually.`).join(" "));
    function zoom(q) {
      const max = Math.exp(F.mix(Math.log(far), Math.log(near), q)), y = (v) => v / max * tall;
      for (const r of rows) {
        r.bars.forEach((b) => {
          const low = Math.min(y(b.low), h * 3), high = Math.min(y(b.high), h * 3);
          if (r.color === "#fff" && rows.length > 1) { b.usual.setAttribute("opacity", .42 - .26 * q); b.extra.setAttribute("opacity", 1 - .55 * q); }
          b.usual.setAttribute("y", foot - low); b.usual.setAttribute("height", low);
          b.extra.setAttribute("y", foot - low - high); b.extra.setAttribute("height", high);
        });
      }
      const ten = 10 ** Math.floor(Math.log10(max)), unit = [.5, 1, 2, 2.5, 5].map((m) => m * ten).find((u) => max / u < 3.2);
      grid.replaceChildren();
      for (let v = unit; v <= max; v += unit) {
        add("rect", { x: 0, y: foot - y(v), width: w, height: 1, fill: "#fff", opacity: .2 }, undefined, grid);
        add("text", { x: w, y: foot - y(v) - 3, "text-anchor": "end", style: "font-size:12px;fill:#cfe2d3" }, say(v), grid);
      }
      head.textContent = q > .5 && rows.length > 1 && far > near * 1.5 ? "The brand's scale. White bars run off the top." : "Wikipedia views an hour. Bright is extra.";
      rows.forEach((r, k) => {
        const v = r.views[r.peak], up = Math.min(y(v), tall + 4), tiny = rows.length > 1 && k === 1 && up < 14, right = rows.length > 1 && k === 1 && !tiny && r.peak < 11;
        r.label.textContent = tiny ? `${r.name} ${say(v)}` : say(v);
        // No room for the name on the left? The number says enough, it's in the brand's colour.
        if (tiny && r.label.getComputedTextLength() > (r.peak - .05) * slot) r.label.textContent = say(v);
        const over = q > .5 && k === rows.length - 1;
        r.label.setAttribute("text-anchor", over ? "middle" : right ? "start" : "end");
        r.label.setAttribute("x", over ? (r.peak + r.x + r.wide / 2) * slot : tiny ? (r.peak - .05) * slot : (r.peak + r.x + (right ? r.wide : 0)) * slot + (right ? 4 : -4));
        r.label.setAttribute("visibility", y(v) > tall * 1.6 ? "hidden" : "visible");
        r.label.setAttribute("y", over ? foot - up - 4 : tiny ? foot - 22 : Math.max(foot - up + 11, top + 2));
      });
    }
    return { svg, zoom };
  }

  // ---------- touching the field ----------
  function under(e) {
    const box = sheet.getBoundingClientRect(), [w, h] = F.size, k = w / view[2];
    const x = (e.clientX - box.left - w / 2) / k + view[0], y = (e.clientY - box.top - h / 2) / k + view[1];
    let best = -1, far = e.pointerType === "mouse" || !e.pointerType ? 14 : 30;
    F.blocks.forEach((b, i) => {
      if (!b || !(ads[i].pair || i === at)) return;
      const d = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) * k;
      if (d < far) { far = d; best = i; }
    });
    return best;
  }
  function skip() { if (busy && at < 0) { opening = false; view = F.whole(); words = null; cancelAnimationFrame(frame); busy = false; finalScore(); render(); } }
  if (!bare) {
    stage.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || busy) return;
      const i = under(e);
      stage.classList.toggle("over", i >= 0);
      if (at >= 0 || i === hover) return;
      hover = i;
      if (i < 0) finalScore(); else adScore(i);
      render();
    });
    stage.addEventListener("pointerleave", () => { if (hover >= 0 && at < 0) { hover = -1; finalScore(); render(); } });
    sheet.addEventListener("click", (e) => {
      if (busy && at < 0) return skip();
      const i = under(e);
      if (i < 0) return;
      if (i === at) nearer(!close); else pick(i);
    });
    F.painted.forEach((i, k) => {
      const a = ads[i], b = el("button", { type: "button", value: i, tabIndex: k ? -1 : 0 });
      b.setAttribute("aria-label", `${F.clock(F.minutes(a.time))} pm, ${a.brand}, ${F.got(a.extra)} extra readers. ${a.stars.map((s) => `${s.name}, ${F.got(s.extra)}`).join(". ")}.`);
      b.onfocus = () => { skip(); hover = i; adScore(i); render(); };
      b.onblur = () => { if (at < 0) { hover = -1; finalScore(); render(); } };
      b.onclick = () => pick(i, { keyboard: true });
      hits.append(b);
    });
    hits.addEventListener("keydown", (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      const all = [...hits.children], now = all.indexOf(document.activeElement), next = all[(now + by + all.length) % all.length];
      all[now].tabIndex = -1;
      next.tabIndex = 0;
      next.focus({ preventScroll: true });
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && found.hidden && at >= 0) whole({ keyboard: true }); });
    $("whole").onclick = (e) => whole({ keyboard: e.detail === 0 });
    $("near").onclick = () => nearer(!close);
    $("play").onclick = play;
    search();
  }

  function play() {
    if (at >= 0) whole();
    opening = false; view = F.whole(); words = null; hover = -1;
    const end = F.nightEnds + .3;
    animate(end * 1000, (t) => tell(F.night(t * end), { quick: true }), () => { finalScore(); render(); });
  }
  // The night so far: the names that have landed and the score up to now.
  function tell(n, more = {}) {
    const a = ads[F.painted[Math.max(0, n.last)]];
    F.draw({ view, on: n.on, sweep: n.sweep, ...more });
    score(`${F.clock(n.minute)} pm`, n.last < 0 ? "Kick-off" : QUARTER[a.quarter], `Stars in ${T.pairs} ads`, say(n.stars), "Their brands", say(n.brands));
  }

  // ---------- search ----------
  function search() {
    const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const rows = ads.map((a, i) => ({ i, a, words: plain([a.brand, a.company, ...a.stars.map((s) => s.name)].join(" ")) }));
    let shown = [], on = -1;
    const mark = (k) => {
      on = k;
      [...found.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === k)));
      if (k >= 0) { input.setAttribute("aria-activedescendant", found.children[k].id); found.children[k].scrollIntoView({ block: "nearest" }); } else input.removeAttribute("aria-activedescendant");
    };
    const shut = () => { found.hidden = true; input.setAttribute("aria-expanded", "false"); mark(-1); };
    const open = () => {
      const q = plain(input.value.trim());
      shown = rows.filter((r) => r.words.includes(q));
      if (q) shown.sort((x, y) => plain(y.a.brand).startsWith(q) - plain(x.a.brand).startsWith(q));
      found.replaceChildren(...(shown.length ? shown.map((r, k) => {
        const li = el("li", { id: `found${k}`, onclick: () => choose(r, q) }, el("b", {}, r.a.brand), r.a.stars.length ? list(r.a.stars.map((s) => s.name)) : "No star counted");
        li.setAttribute("role", "option");
        return li;
      }) : [el("li", { className: "none" }, "Nobody by that name was in an ad that night.")]));
      found.hidden = false;
      input.setAttribute("aria-expanded", "true");
      mark(q && shown.length ? 0 : -1);
    };
    const choose = (r, q) => {
      const star = q && !plain(r.a.brand).includes(q) ? r.a.stars.find((s) => plain(s.name).includes(q)) : null;
      input.value = "";
      input.parentElement.classList.remove("full");
      input.blur();
      shut();
      pick(r.i, { star });
    };
    input.onfocus = open;
    input.oninput = () => { input.parentElement.classList.toggle("full", !!input.value); open(); };
    input.onblur = () => setTimeout(shut, 160);
    found.onpointerdown = (e) => e.preventDefault();
    input.onkeydown = (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (found.hidden) open(); mark((on + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length); }
      if (e.key === "Enter" && on >= 0) choose(shown[on], plain(input.value.trim()));
      if (e.key === "Escape") { e.stopPropagation(); shut(); }
    };
  }

  // ---------- the list and the notes ----------
  function below() {
    const head = ["Time", "Brand", "Extra readers", "Price for each", "Stars and their extra readers"];
    $("list").append(el("thead", {}, el("tr", {}, head.map((h, i) => el("th", { scope: "col", className: i === 2 || i === 3 ? "n" : "" }, h)))),
      el("tbody", {}, ads.map((a, i) => el("tr", {},
        el("td", {}, `${F.clock(F.minutes(a.time))} pm`),
        el("td", {}, el("button", { type: "button", onclick: (e) => { pick(i, { keyboard: e.detail === 0 }); first.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); } }, a.brand)),
        el("td", { className: "n" }, a.extra === null ? "no page" : say(a.extra)),
        el("td", { className: a.each ? "n each" : "n" }, a.each ? `$${say(a.each)}` : a.extra === null ? "" : "no clear rise"),
        el("td", {}, a.stars.length ? a.stars.map((s) => `${s.name} ${say(s.extra)}`).join(", ") : a.atGame.length ? `${list(a.atGame.map((s) => s.name))}, not counted` : "no star")))));
    // The phone lays the rows out as blocks, so say what they are.
    for (const [tag, role] of [["table", "table"], ["tr", "row"], ["td", "cell"], ["th", "columnheader"]]) $("list").parentElement.querySelectorAll(tag).forEach((e) => e.setAttribute("role", role));
    const pairs = ads.filter((a) => a.pair), fewer = pairs.flatMap((a) => a.stars).filter((s) => s.extra <= 0), film1 = [...NIGHT.films].sort((x, y) => y.extra - x.extra)[0];
    const none = pairs.filter((a) => a.extra <= 0).map((a) => a.brand), caused = pairs.filter((a) => a.cause), off = ads.filter((a) => a.stars.length && !a.pair).map((a) => a.brand);
    const link = (text, href) => el("a", { href, target: "_blank", rel: "noopener" }, text);
    $("notes").append(
      el("p", {}, "Paint is the area of the letters themselves, so a long name isn't bigger than a short one with the same readers. Every name uses the same scale, stars and brands alike."),
      el("p", {}, "People open Wikipedia for a face they can't place, and nobody needs to look up what Toyota is. Anyone who went straight to a shop, an app or a search engine isn't here."),
      el("p", {}, `The price is an estimate. $${T.millionsFor30} million for 30 seconds is the average the network reported, scaled by length and used for every brand alike. Some paid more, and making the ad isn't in it.`),
      el("p", {}, `The picture holds the ${T.pairs} ads with a star who wasn't at the game and a brand with a page to count. ${list(off)} had a star too, but no page of their own that night. All ${T.measured} brands that could be counted gained about ${say(Math.round(T.allBrands / 1000) * 1000)} readers between them.`),
      el("p", {}, `${WORDS[fewer.length][0].toUpperCase()}${WORDS[fewer.length].slice(1)} stars had fewer readers than usual. They can't be painted, and they count as minus in the total. ${list(none)} had no extra readers, so there's no yellow beside its star.`),
      ...caused.map((a) => el("p", {}, `${a.brand} is only outlined. ${a.cause}`)),
      el("p", {}, `${WORDS[NIGHT.films.length][0].toUpperCase()}${WORDS[NIGHT.films.length].slice(1)} film trailers ran as well and aren't counted as brands. ${film1.name} alone gained ${say(film1.extra)}.`),
      el("p", {}, "Times are New York's. Views are Wikimedia's, public domain (CC0). Order, times and lengths of the ads are from ", link("EDO", "https://www.edo.com/feature/super-bowl-2026"), ", the stars from ", link("Marketing Dive", "https://www.marketingdive.com/news/super-bowl-60-ad-tracker-2026/803383/"), " and the price from ", link("TVLine", "https://www.tvline.com/2092715/super-bowl-commercial-2026-cost-explained/"), ", quoting the Financial Times. The letters are Anybody, under the SIL Open Font License."),
    );
  }

  // ---------- starting ----------
  const lead = () => F.lead;
  function open() {
    const wanted = !bare && !embed && location.hash.length > 1 ? ads.findIndex((a) => slug(a.brand).toLowerCase() === location.hash.slice(1).toLowerCase()) : -1;
    if (wanted >= 0) { view = F.whole(); return pick(wanted); }
    finalScore();
    if (bare || calm.matches) { view = F.whole(); return render(); }
    // Start on the brand in the ad that brought the most readers, then step back until the whole night is in view.
    const i = lead();
    view = F.onBrand(i);
    words = F.closeWords(i, view);
    busy = opening = true;
    adScore(i);
    render();
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      setTimeout(() => { if (opening) { opening = false; go(F.whole(), { ms: 3400, then: finalScore }); } }, 1300);
    }, { threshold: .4 });
    seen.observe(stage);
  }
  function again(sized = true) {
    if (sized) lay(); else F.newFonts();
    if (opening) { view = F.onBrand(F.lead); words = F.closeWords(F.lead, view); return render(); }
    if (busy && at < 0 && !bare) return;
    view = at < 0 ? F.whole() : close ? F.onBrand(at, safe()) : F.onAd(at, safe());
    if (at >= 0) { fill(); words = close ? F.closeWords(at, view, safe()) : F.adWords(at, view, safe()); }
    render();
  }

  function camera() {
    // The night, then in on the brand of the biggest name, and back out.
    const i = lead(), N = F.nightEnds, marks = { night: 0, full: N, dive: N + 1.7, close: N + 5.1, back: N + 7.4, end: N + 10.4 }, length = marks.end + 1.4;
    const inPath = F.fly(F.whole(), F.onBrand(i)), spot = F.closeWords(i, inPath.at(1)), up = (t, from, long = .25) => F.clamp((t - from) / long);
    const seek = (t) => {
      const diving = t > marks.dive && t < marks.end;
      view = F.whole();
      if (diving) {
        view = inPath.at(t < marks.close ? F.ease((t - marks.dive) / (marks.close - marks.dive)) : t < marks.back ? 1 : 1 - F.ease((t - marks.back) / (marks.end - marks.back)));
        const seen = up(t, marks.close - .1) * (1 - up(t, marks.back, .15));
        F.draw({ view, near: seen > 0 ? spot.map((s) => ({ ...s, alpha: seen })) : null });
        return adScore(i);
      }
      if (t < N) return tell(F.night(t));
      F.draw({ view, label: t < marks.dive ? up(t, N + .35) : up(t, marks.end) });
      finalScore();
    };
    return { length, marks, seek };
  }

  const fonts = Promise.all([document.fonts.load("20px Paint"), document.fonts.load("700 14px Say"), document.fonts.load("500 14px Say")]);
  lay();
  open();
  fonts.then(() => {
    again(false);
    if (!film) { root.dataset.ready = ""; return; }
    window.film = camera();
    window.film.seek(0);
    root.dataset.ready = "";
  });
  let last = `${innerWidth}x${innerHeight}`, wait = 0;
  addEventListener("resize", () => {
    clearTimeout(wait);
    // A phone's address bar changes the height while scrolling. Only a new width or a big change counts.
    wait = setTimeout(() => {
      const [w, h] = last.split("x").map(Number);
      if (innerWidth === w && Math.abs(innerHeight - h) < 90 && phone.matches) return;
      last = `${innerWidth}x${innerHeight}`;
      if (film) { lay(); window.film = camera(); window.film.seek(0); } else { if (busy && at < 0) { cancelAnimationFrame(frame); busy = false; } again(); }
    }, 120);
  });
  document.querySelector("[data-say=price]").textContent = `$${T.millionsFor30} million`;
  document.querySelector("[data-say=ratio]").textContent = WORDS[Math.round(T.stars / T.brands)];
  // The list is below the first screen, so the picture goes first.
  if (!embed && !bare) (window.requestIdleCallback ?? setTimeout)(below, { timeout: 900 });
})();
