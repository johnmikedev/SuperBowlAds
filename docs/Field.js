"use strict";
// Draws the field. Places are in the pixels of the whole field, and a view [x, y, width] says which part of it fills the window.
const Field = (() => {
  const canvas = document.getElementById("grass"), ctx = canvas.getContext("2d", { alpha: false });
  const GRASS = "#1d7232", MOWN = "#19662c", CHALK = "#ffffff", BRAND = "#ffe14a", INK = "#0b2e16", DEEP = "#0b3a1b";
  const letters = {};
  for (const g in NIGHT.glyphs) letters[g] = new Path2D(NIGHT.glyphs[g]);

  const ads = NIGHT.ads, painted = ads.map((a, i) => i).filter((i) => ads[i].pair);
  const number = new Map(ads.map((a, i) => [a.brand, i]));
  const minutes = (time) => time.slice(0, 2) * 60 + +time.slice(3);
  const clock = (m) => `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(Math.floor(m) % 60).padStart(2, "0")}`;
  const KICKOFF = 18 * 60 + 30;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const say = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");
  const got = (n) => (n > 0 ? say(n) : "none");

  let W = 0, H = 0, D = 1, upright, u = 1, strip, edge, names = [], lines = [], blocks = [], times = [], note = null, line = 2, paint = 1;

  function spell(name, x, y, size) {
    const path = new Path2D(), u = size / NIGHT.em;
    for (const [g, gx] of NIGHT.words[name][2]) path.addPath(letters[g], new DOMMatrix([u, 0, 0, -u, x + gx * u, y]));
    return path;
  }
  const put = (ad, name, brand, x, y, size, ghost) => ({
    ad, name, brand, x, y, size, ghost, w: NIGHT.words[name][0] * size, h: NIGHT.cap * size, path: spell(name, x, y, size),
    outline: brand && !!ads[ad].cause,
  });

  // Fits the names to a window, using the arrangement that leaves the most paint for each reader.
  function lay(w, h, density, most = 1.35, onEnd = false) {
    W = w; H = h; D = density; everything = soFar = null;
    // An upright picture is seen on a phone, so its small print grows with it.
    upright = onEnd || w < 600 || h > w * .95;
    u = upright ? clamp(w / 390, 1, most) : 1;
    canvas.width = Math.round(w * D);
    canvas.height = Math.round(h * D);
    strip = upright ? 31 * u : Math.max(42, w * .044);
    edge = upright ? 6 * u : Math.max(8, w * .0085);
    line = upright ? 1.5 * u : Math.max(1.8, w / 520);
    const side = upright ? 6 * u : w * .011, top = upright ? 9 * u : Math.max(8, h * .02), bottom = upright ? 8 * u : Math.max(8, h * .02);
    const wide = w - strip - edge - side * 2, tall = h - top - bottom;
    let best = null;
    for (const s of NIGHT.shapes) {
      const k = Math.min(wide / s.width, tall / s.height);
      if (!best || s.paint * k * k > best.p) best = { s, k, p: s.paint * k * k };
    }
    const { s, k } = best, spare = (tall - s.height * k) / s.lines.length, left = strip + side + (wide - s.width * k) / 2;
    paint = best.p;
    lines = s.lines.map((l, i) => top + l.y * k + spare * (i + 1));
    // Every line on the grass is a time: the first is kick-off, the next is when the first ad under it ran.
    times = s.lines.map((l, i) => {
      const text = i ? clock(minutes(ads[number.get(l.ad)].time)) : clock(KICKOFF), size = timeSize(), tw = NIGHT.words[text][0] * size;
      return spell(text, strip - tw - margin(), (i ? lines[i - 1] + line * 2.1 : 0) + size * (NIGHT.cap + .2), size);
    });
    const rows = [];
    names = s.names.map(([brand, name, isBrand, x, y, size, row]) => {
      const ad = number.get(brand);
      rows[ad] = row;
      return put(ad, name, !!isBrand, left + x * k, y * k + top + spare * (row + 1), size * k, false);
    });
    // Ads that aren't in the picture get a place on their row too, shown only while they're picked.
    ads.forEach((a, i) => {
      if (a.pair) return;
      const row = rows[painted.filter((p) => p < i).pop() ?? painted[0]] ?? 0;
      let x = left;
      for (const [who, isBrand] of [[a, true], ...a.stars.map((q) => [q, false])]) {
        if (!(who.extra > 0)) continue;
        const name = isBrand ? a.brand : who.name, size = Math.sqrt(who.extra * paint / NIGHT.words[name][1]);
        names.push(put(i, name, isBrand, x, lines[row], size, true));
        x += NIGHT.words[name][0] * size + Math.max(4, size * .3);
      }
    });
    blocks = ads.map((a, i) => {
      const own = names.filter((n) => n.ad === i);
      if (!own.length) return null;
      const x = Math.min(...own.map((n) => n.x)), y = Math.min(...own.map((n) => n.y - n.h));
      return { x, y, w: Math.max(...own.map((n) => n.x + n.w)) - x, h: Math.max(...own.map((n) => n.y)) - y };
    });
    note = undefined;
  }
  const timeSize = () => strip * (upright ? .47 : .43), margin = () => strip * .13;

  // The biggest name gets a label for its brand, in the nearest bit of empty grass.
  function callout() {
    const star = names.filter((n) => !n.brand && !n.ghost).reduce((a, b) => (b.size > a.size ? b : a));
    const speck = names.find((n) => n.ad === star.ad && n.brand), ad = ads[star.ad];
    const size = upright ? 11.5 * u : Math.max(12, W * .0122), text = `${ad.brand}, ${got(ad.extra)}`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `700 ${size}px Say, sans-serif`;
    const w = ctx.measureText(text).width, h = size * .8, air = upright ? 3 * u : 5;
    const taken = names.filter((n) => !n.ghost && n !== speck).map((n) => [n.x - air, n.y - n.h - air, n.x + n.w + air, n.y + air]);
    lines.forEach((y) => taken.push([0, y, W, y + line * 3]));
    const clear = (a, b, c, d, slack = 0) => !taken.some((t) => a < t[2] - slack && c > t[0] + slack && b < t[3] - slack && d > t[1] + slack);
    let best = null;
    for (let y = 2; y < H - h - 2; y += 2) for (let x = strip + 4; x < W - edge - w - 4; x += 3) {
      // From the nearest edge of the words to the nearest edge of the speck.
      const nx = clamp(speck.x + speck.w / 2, x, x + w), ny = clamp(speck.y - speck.h / 2, y, y + h);
      const tx = clamp(nx, speck.x, speck.x + speck.w), ty = clamp(ny, speck.y - speck.h, speck.y), far = Math.hypot(nx - tx, ny - ty);
      // Near is good, and so is a line that runs straight across or straight down.
      const cost = far + Math.min(Math.abs(nx - tx), Math.abs(ny - ty)) * 5;
      if (far < size * 1.1 || (best && cost >= best.cost) || !clear(x, y, x + w, y + h)) continue;
      if ([.1, .25, .4, .55, .7, .85].some((q) => !clear(mix(nx, tx, q) - .5, mix(ny, ty, q) - .5, mix(nx, tx, q) + .5, mix(ny, ty, q) + .5, air - .6))) continue;
      best = { cost, x, y, w, h, nx, ny, tx, ty };
    }
    return best && { ...best, size, text };
  }

  // Grass seen from close by: short blades, drawn once and repeated.
  let turf = null;
  function blades() {
    if (turf) return turf;
    const S = 512, c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const greens = ["rgba(4,40,14,.20)", "rgba(4,40,14,.11)", "rgba(200,245,150,.12)", "rgba(4,40,14,.15)", "rgba(200,245,150,.07)"];
    for (let i = 0; i < 3400; i++) {
      const x = random() * S, y = random() * S, lean = 5 + (random() - .5) * 20, tall = 13 + random() * 27, wide = .8 + random() * 1.1;
      g.fillStyle = greens[i % 5];
      for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) {
        if (x + dx < -30 || x + dx > S + 30 || y + dy < -5 || y + dy > S + 45) continue;
        g.beginPath();
        g.moveTo(x + dx - wide, y + dy);
        g.quadraticCurveTo(x + dx - wide + lean * .2, y + dy - tall * .6, x + dx + lean, y + dy - tall);
        g.quadraticCurveTo(x + dx + wide + lean * .3, y + dy - tall * .5, x + dx + wide, y + dy);
        g.fill();
      }
    }
    return (turf = ctx.createPattern(c, "repeat"));
  }

  // Paints one name. While it lands it comes down from a little above its size.
  function stamp(g, n, p = 1) {
    g.fillStyle = g.strokeStyle = n.brand ? BRAND : CHALK;
    if (p < 1 || n.outline) g.save();
    if (p < 1) {
      const big = 1 + .7 * (1 - p) ** 2, cx = n.x + n.w / 2, cy = n.y - n.h / 2;
      g.translate(cx, cy);
      g.scale(big, big);
      g.translate(-cx, -cy);
    }
    if (n.outline) {
      g.clip(n.path);
      g.lineWidth = n.size * .085;
      g.stroke(n.path);
    } else g.fill(n.path);
    if (p < 1 || n.outline) g.restore();
  }
  // Two pictures of the names kept aside, so a phone doesn't have to paint them all again for every frame.
  let everything = null, soFar = null;
  function picture(q) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = Math.round(W * D * q);
    c.height = Math.round(H * D * q);
    g.scale(c.width / W, c.height / H);
    return { c, g };
  }
  function everyName() {
    if (!everything) {
      everything = picture(Math.min(1.5, 2800 / (W * D)));
      for (const n of names) if (!n.ghost) stamp(everything.g, n);
    }
    return everything.c;
  }
  function landed(on) {
    if (!soFar || [...soFar.has].some((i) => on[i] < 1)) soFar = { ...picture(1), has: new Set() };
    painted.forEach((i) => {
      if (on[i] < 1 || soFar.has.has(i)) return;
      soFar.has.add(i);
      for (const n of names) if (n.ad === i && !n.ghost) stamp(soFar.g, n);
    });
    return soFar.c;
  }

  // on: how far each ad has landed, 0 to 1. focus: the ad in question, the rest steps back. sweep: the clock's line on the field.
  function draw({ view, on = null, focus = -1, hover = -1, sweep = null, label = 0, near = null, quick = false }) {
    const k = W / view[2], ox = W / 2 - view[0] * k, oy = H / 2 - view[1] * k;
    const x0 = -ox / k, y0 = -oy / k, x1 = x0 + W / k, y1 = y0 + H / k, gap = line * 1.1;
    ctx.setTransform(D * k, 0, 0, D * k, D * ox, D * oy);
    ctx.globalAlpha = 1;
    ctx.fillStyle = GRASS;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = MOWN;
    for (let i = 1; i <= lines.length; i += 2) ctx.fillRect(x0, lines[i - 1] + gap, x1 - x0, (lines[i] ?? H * 3) - lines[i - 1]);
    ctx.fillStyle = "rgba(255,255,255,.45)";
    for (const y of lines) if (y + 9 > y0 && y < y1) ctx.fillRect(strip, y + gap, W - edge - strip, line);
    ctx.fillStyle = CHALK;
    ctx.fillRect(-strip * .3, y0, strip * 1.3, y1 - y0);
    ctx.fillRect(W - edge, y0, edge + strip * .3, y1 - y0);
    ctx.fillStyle = INK;
    if (x0 < strip) times.forEach((t, i) => { if (!sweep || Math.abs((i ? lines[i - 1] : 0) + timeSize() * .9 - Math.max(sweep.y, timeSize())) > timeSize() * 1.2) ctx.fill(t); });
    if (x0 < strip && !sweep) {
      // What the clock says, once, under kick-off.
      const size = upright ? 11 * u : strip * .27;
      ctx.font = `600 ${size}px Say, sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText("pm", strip - margin(), timeSize() * (NIGHT.cap + .2) + size * 1.1);
      ctx.textAlign = "left";
    }
    if (sweep) {
      ctx.fillStyle = DEEP;
      ctx.fillRect(strip, sweep.y + gap - line * .5, W - edge - strip, line * 2);
    }

    const alpha = (n) => (focus >= 0 && n.ad !== focus ? .19 : hover >= 0 && n.ad !== hover ? .4 : 1);
    const inView = (n) => n.x < x1 && n.x + n.w > x0 && n.y > y0 && n.y - n.h * 1.3 < y1;
    if (quick && on) {
      ctx.drawImage(landed(on), 0, 0, W, H);
      for (const n of names) if (!n.ghost && on[n.ad] > 0 && on[n.ad] < 1) stamp(ctx, n, on[n.ad]);
    } else if (quick && k < 3) {
      // While the camera moves far out, the names come from one picture. It's drawn sharp again when it stops.
      ctx.globalAlpha = focus >= 0 ? .19 : 1;
      ctx.drawImage(everyName(), 0, 0, W, H);
      ctx.globalAlpha = 1;
      if (focus >= 0) for (const n of names) if (n.ad === focus && inView(n)) stamp(ctx, n);
    } else for (const n of names) {
      if (n.ghost ? n.ad !== focus : on && !(on[n.ad] > 0)) continue;
      if (!inView(n)) continue;
      ctx.globalAlpha = alpha(n);
      stamp(ctx, n, on && !n.ghost ? on[n.ad] : 1);
    }
    const close = clamp(Math.log(k / 4) / Math.log(4));
    if (close > 0) {
      const grass = blades();
      grass.setTransform(new DOMMatrix().scale(1 / 24));
      ctx.globalAlpha = close;
      ctx.fillStyle = grass;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }

    // Words that belong to the picture, always at reading size.
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.globalAlpha = 1;
    ctx.textBaseline = "alphabetic";
    if (sweep) {
      const size = timeSize(), y = clamp(sweep.y, size, H - 4);
      ctx.fillStyle = DEEP;
      ctx.fillRect(0, y - size * .98, strip, size * 1.28);
      ctx.fillStyle = CHALK;
      ctx.font = `${size}px Paint, sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(sweep.text, strip - margin(), y);
      ctx.textAlign = "left";
    }
    if (label && note === undefined) {
      note = callout();
      ctx.setTransform(D, 0, 0, D, 0, 0);
    }
    if (label && note) {
      ctx.globalAlpha = label;
      ctx.strokeStyle = ctx.fillStyle = BRAND;
      ctx.lineWidth = Math.max(1.5, note.size * .11);
      const far = Math.hypot(note.tx - note.nx, note.ty - note.ny), a = clamp(3 / far), b = clamp((far - 3) / far);
      ctx.beginPath();
      ctx.moveTo(mix(note.nx, note.tx, a), mix(note.ny, note.ty, a));
      ctx.lineTo(mix(note.nx, note.tx, b), mix(note.ny, note.ty, b));
      ctx.stroke();
      ctx.font = `700 ${note.size}px Say, sans-serif`;
      ctx.fillText(note.text, note.x, note.y + note.h);
    }
    if (near) for (const t of near) {
      ctx.globalAlpha = t.alpha ?? 1;
      ctx.fillStyle = ctx.strokeStyle = t.color;
      if (t.line) {
        // The names behind it step out of the way.
        ctx.font = `700 ${t.size}px Say, sans-serif`;
        const band = lines.findIndex((y) => (t.y - t.size * .4 - oy) / k < y + gap);
        ctx.fillStyle = band % 2 ? MOWN : GRASS;
        ctx.fillRect(t.x - 5, t.y - t.size * .95, ctx.measureText(t.lines[0]).width + 10, t.size * 1.3);
        ctx.fillStyle = t.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(t.line[0], t.line[1]);
        ctx.lineTo(t.line[2], t.line[3]);
        ctx.stroke();
      }
      t.lines.forEach((text, i) => {
        ctx.font = `${i ? 600 : 700} ${t.size}px Say, sans-serif`;
        ctx.fillText(text, t.x, t.y + i * t.size * 1.3);
      });
    }
    ctx.globalAlpha = 1;
  }

  // ---------- the camera ----------
  const whole = () => [W / 2, H / 2, W];
  const room = () => ({ x: 0, y: 0, w: W, h: H });
  // Puts the point x, y of the field at sx, sy in the window, without looking past the edge of the grass.
  function look(x, y, k, sx, sy, safe) {
    if (k * W > safe.w) sx = clamp(sx, safe.x + safe.w - (W - x) * k, safe.x + x * k);
    // Under the last line there's room for one label.
    if (k * H > safe.h) sy = clamp(sy, safe.y + safe.h - (H - y) * k - 40, safe.y + y * k);
    return [x - (sx - W / 2) / k, y - (sy - H / 2) / k, W / k];
  }
  function leads(i) {
    const own = names.filter((n) => n.ad === i);
    return { brand: own.find((n) => n.brand), star: own.filter((n) => !n.brand).reduce((a, b) => (!a || b.size > a.size ? b : a), null) };
  }
  function onAd(i, safe = room()) {
    const { brand, star } = leads(i), b = blocks[i];
    if (!b) return whole();
    const fit = (r) => Math.min(safe.w * .84 / r.w, safe.h * .52 / r.h, 7);
    let r = b;
    if (fit(b) < 1.3 && star) {
      const x = Math.min(star.x, brand?.x ?? star.x);
      r = { x, y: star.y - star.h, w: star.x + star.w - x, h: star.h };
    }
    const k = fit(r), view = look(r.x + r.w / 2, r.y + r.h / 2, k, safe.x + safe.w / 2, safe.y + safe.h * .47, safe), from = view[0] - W / 2 / k;
    // The clock at the edge is either in the picture or out of it, never cut in half.
    if (from > 0 && from < strip) view[0] += r.x + r.w < (safe.w - 8) / k ? -from : strip - from;
    return view;
  }
  function onBrand(i, safe = room()) {
    const { brand, star } = leads(i);
    if (!brand && !star) return whole();
    // A brand without extra readers has no paint. Look at the grass where it would be.
    const w = brand ? brand.w : W * .011, h = brand ? brand.h : w * .2, x = brand ? brand.x : star.x - w * 1.35, y = (brand ?? star).y;
    return look(x, y, Math.min(safe.w * .44 / w, safe.h * .34 / h), safe.x + safe.w * .09, safe.y + safe.h * .6, safe);
  }
  // The brand's own label when one ad fills the window, with a line up to its name.
  function adWords(i, view, safe = room()) {
    const { brand, star } = leads(i), a = ads[i], k = W / view[2], n = brand ?? star;
    if (!n) return [];
    const size = 15 * u, ox = W / 2 - view[0] * k, oy = H / 2 - view[1] * k, text = a.extra === null ? `${a.brand}, no page to count` : `${a.brand}, ${a.extra > 0 ? `${got(a.extra)} extra readers` : "no extra readers"}`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `700 ${size}px Say, sans-serif`;
    const foot = n.y * k + oy + line * 2.3 * k, at = n.x * k + ox + (brand ? Math.min(n.w * k / 2, 30) : 0);
    const x = clamp(at - 12, safe.x + 10, Math.max(safe.x + 10, safe.x + safe.w - ctx.measureText(text).width - 10));
    return [{ x, y: foot + size * 1.9, size, color: BRAND, lines: [text], line: brand ? [at, foot + 2, at, foot + size * .95] : null }];
  }
  // Words for the close view: what the yellow name got, and which letter the white wall is.
  function closeWords(i, view, safe = room()) {
    const { brand, star } = leads(i), k = W / view[2], ox = W / 2 - view[0] * k, oy = H / 2 - view[1] * k, a = ads[i];
    if (!brand && !star) return [];
    const size = upright ? 14.5 * u : clamp(safe.w * .024, 14.5, 40), out = [], y = (brand ?? star).y * k + oy;
    const x = brand ? brand.x * k + ox : (star.x - W * .011 * 1.35) * k + ox;
    // Between the name and the line it stands on when there's room, or else under the line.
    out.push({
      x, y: line * 1.1 * k > size * (a.extra > 0 ? 1.7 : 3) ? y + size * 1.3 : y + line * 2.3 * k + size * 1.35, size, color: BRAND,
      lines: a.extra > 0 ? [`${got(a.extra)} extra readers`] : [`${a.brand} would be here.`, a.extra === null ? "It has no page to count." : "It had no extra readers."],
    });
    const letter = star && star.name[0].toUpperCase(), theirs = star && got(a.stars.find((s) => s.name === star.name).extra);
    if (star) for (const text of [[`The ${letter} of ${star.name}`, `${theirs} extra readers`], [`The ${letter} of`, star.name, theirs]]) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = `700 ${size}px Say, sans-serif`;
      const w = Math.max(...text.map((t) => ctx.measureText(t).width)), h = size * (text.length * 1.3 - .2), pad = size * .5;
      let best = null;
      // Every few pixels of the words have to be on white. Corners first, they fail soonest.
      const across = Math.ceil((w + pad * 2) / 6), steps = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]];
      for (let n = 0; n <= across; n++) for (const qy of [0, .25, .5, .75, 1]) steps.push([n / across, qy]);
      for (let sy = safe.y + pad; sy < safe.y + safe.h - h - pad; sy += 7) for (let sx = safe.x + pad; sx < safe.x + safe.w - w - pad; sx += 7) {
        const cost = Math.abs(sy + h - (y - size)) + sx * .4;
        if (best && cost >= best.cost) continue;
        const inside = steps.every(([qx, qy]) => ctx.isPointInPath(star.path, (mix(sx - pad, sx + w + pad, qx) - ox) / k, (mix(sy - pad, sy + h + pad, qy) - oy) / k));
        if (inside) best = { cost, x: sx, y: sy };
      }
      if (best) {
        out.push({ x: best.x, y: best.y + size * .85, size, color: INK, lines: text });
        break;
      }
    }
    return out;
  }
  // The smooth zooming path of van Wijk and Nuij (2003): out a little, across, and in again.
  function fly([ax, ay, aw], [bx, by, bw]) {
    const rho = 1.35, dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d < 1e-6 * aw) {
      const S = Math.log(bw / aw) / rho;
      return { far: Math.abs(S), at: (t) => [mix(ax, bx, t), mix(ay, by, t), aw * Math.exp(rho * S * t)] };
    }
    const turn = (w, sign) => {
      const b = (bw * bw - aw * aw + sign * rho ** 4 * d * d) / (2 * w * rho * rho * d);
      return Math.log(Math.sqrt(b * b + 1) - b);
    };
    const r0 = turn(aw, 1), S = (turn(bw, -1) - r0) / rho;
    return {
      far: S,
      at: (t) => {
        if (t >= 1) return [bx, by, bw];
        const s = rho * S * t + r0, go = aw / (rho * rho * d) * (Math.cosh(r0) * Math.tanh(s) - Math.sinh(r0));
        return [ax + dx * go, ay + dy * go, aw * Math.cosh(r0) / Math.cosh(s)];
      },
    };
  }

  // ---------- the night as a timeline ----------
  const LAND = .17, beats = [];
  let nightEnds = .75;
  for (const i of painted) {
    const most = Math.max(0, ...ads[i].stars.map((s) => s.extra));
    beats.push(nightEnds);
    nightEnds += .15 + (most > 30000 ? .55 : most > 14000 ? .32 : most > 8000 ? .2 : most > 4000 ? .1 : 0);
  }
  function night(t) {
    const on = new Float32Array(ads.length), end = painted.length - 1;
    let stars = 0, brands = 0;
    painted.forEach((i, n) => {
      const p = clamp((t - beats[n]) / LAND);
      on[i] = p;
      stars += p * ads[i].stars.reduce((sum, s) => sum + s.extra, 0);
      brands += p * ads[i].extra;
    });
    if (t >= nightEnds) return { on: null, stars: NIGHT.totals.stars, brands: NIGHT.totals.brands, sweep: null, minute: minutes(ads[painted[end]].time), last: end };
    const next = beats.findIndex((b) => b > t), n = next < 0 ? beats.length : next;
    const from = n ? beats[n - 1] : .25, to = n < beats.length ? beats[n] : nightEnds, q = clamp((t - from) / (to - from));
    const when = (m) => (m < 0 ? KICKOFF : minutes(ads[painted[Math.min(m, end)]].time));
    const rowOf = (m) => names.find((x) => x.ad === painted[m] && !x.ghost);
    const row = painted.map((_, m) => lines.findIndex((y) => rowOf(m).y <= y + .5));
    const place = (m) => {
      if (m < 0) return 0;
      const r = row[Math.min(m, end)], first = row.indexOf(r), many = row.lastIndexOf(r) - first + 1;
      return mix(r ? lines[r - 1] : 0, lines[r], (m - first) / many);
    };
    const minute = mix(when(n - 1), when(n), q);
    return { on, stars, brands, minute, last: n - 1, sweep: { y: mix(place(n - 1), place(n), q), text: clock(minute) } };
  }

  return {
    ads, painted, lay, draw, whole, onAd, onBrand, adWords, closeWords, fly, night, nightEnds, ease, mix, clamp, clock, minutes, say, got,
    newFonts() { note = undefined; },
    get blocks() { return blocks; },
    get size() { return [W, H]; },
    get lead() { return names.filter((n) => !n.brand && !n.ghost).reduce((a, b) => (b.size > a.size ? b : a)).ad; },
  };
})();
