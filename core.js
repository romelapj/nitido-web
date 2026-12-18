// Port de ui/Core.kt: una esfera de partículas cuyo estado es el del teléfono. Las naranjas son basura.
function createCore(canvas) {
  const COUNT = 620, DEBRIS = 170, BONE = [242, 240, 235], EMBER = [255, 90, 43];
  let s = 7;
  const random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = [...Array(COUNT).keys()];
  for (let i = COUNT - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const debris = new Set(order.slice(0, DEBRIS)), golden = Math.PI * (3 - Math.sqrt(5));
  const dots = Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - 2 * (i + .5) / COUNT, r = Math.sqrt(1 - y * y);
    return { x: Math.cos(golden * i) * r, y, z: Math.sin(golden * i) * r, seed: random(), debris: debris.has(i) };
  });
  const clamp = v => Math.min(1, Math.max(0, v)), rgb = c => `rgb(${c.map(Math.round)})`;
  const mix = t => BONE.map((v, i) => v + (EMBER[i] - v) * t), smooth = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const values = {};
  const at = k => { const v = values[k], t = clamp((performance.now() - v.start) / v.ms); return v.from + (v.to - v.from) * v.ease(t); };
  const go = (k, to, ms, ease = smooth) => {
    if (values[k] && values[k].to === to) return;
    values[k] = { from: values[k] ? at(k) : to, to, ms: still ? 1 : ms, start: performance.now(), ease };
  };
  function set(phase, dirt = 1) {
    go("speed", { scanning: 1.5, cleaning: 2.8, found: .55 }[phase] ?? .28, 900);
    go("agitation", { scanning: .55, found: .25 + .5 * dirt, cleaning: .3 }[phase] ?? 0, 1200);
    go("ember", { scanning: .8, found: .75 + .25 * dirt, cleaning: 1 }[phase] ?? 0, 900);
    go("scan", phase === "scanning" ? 1 : 0, 500);
    go("calm", phase === "done" ? 1 : 0, phase === "done" ? 1500 : 1);
    go("fall", phase === "cleaning" || phase === "done" ? 1 : 0, phase === "cleaning" ? 2300 : 300, out);
    if (still) setTimeout(() => draw(), 20);
  }

  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, time = 0, spin = 0, last = 0, frame = 0, visible = true;
  const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); };
  function draw() {
    if (!w || !values.speed) return;
    const R = Math.min(w, h) * .4, cx = w / 2, cy = h / 2;
    const agitation = at("agitation"), ember = at("ember"), scan = at("scan"), calm = at("calm"), fall = at("fall");
    ctx.clearRect(0, 0, w, h);
    const glow = mix(ember).map(Math.round), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25);
    g.addColorStop(0, `rgba(${glow},${.16 + .14 * Math.max(fall * (1 - calm), ember * .5)})`); g.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = g; circle(cx, cy, R * 1.25); ctx.fill();
    const ct = Math.cos(.42), st = Math.sin(.42), cs = Math.cos(spin), ss = Math.sin(spin), sweep = Math.sin(time * 2.1);
    const bone = rgb(BONE), dirty = rgb(mix(ember));
    for (const d of dots) {
      const wave = Math.sin(time * 1.9 + d.seed * 40) * .6 + Math.sin(d.y * 5 + time * 2.4) * .4;
      let r = 1 + agitation * .24 * wave * (d.debris ? 1.7 : 1), twist = 0;
      if (d.debris && fall > 0) {
        const t = clamp(fall * 1.6 - d.seed * .6);
        if (t >= 1) continue;
        r *= 1 - t * t; twist = t * 4.5;
      }
      const a = Math.cos(twist), b = Math.sin(twist), x0 = d.x * a - d.z * b, z0 = d.x * b + d.z * a;
      const x1 = x0 * cs - z0 * ss, z1 = x0 * ss + z0 * cs, y2 = d.y * ct - z1 * st, z2 = d.y * st + z1 * ct;
      const depth = (z2 * r + 1.3) / 2.3, persp = 1.25 / (1.25 - z2 * r * .25), hit = scan * Math.exp(-(((y2 - sweep) * 7) ** 2));
      ctx.globalAlpha = clamp(.12 + .78 * clamp(depth) ** 1.8 + hit * .5);
      ctx.fillStyle = d.debris ? dirty : bone;
      circle(cx + x1 * r * R * persp, cy + y2 * r * R * persp, Math.max(.5, R * (.0085 + .011 * depth + .012 * hit) * (d.debris ? 1 + .55 * ember : 1))); ctx.fill();
    }
    ctx.strokeStyle = bone;
    const ring = (alpha, width, path) => { ctx.globalAlpha = alpha; ctx.lineWidth = width; path(); ctx.stroke(); };
    if (scan > 0) { const half = R * 1.12 * Math.sqrt(Math.max(.02, 1 - sweep * sweep)); ring(.5 * scan, R * .008, () => { ctx.beginPath(); ctx.ellipse(cx, cy + sweep * R, half, half * .2, 0, 0, 7); }); }
    if (calm > 0 && calm < 1) ring((1 - calm) * .7, R * .03 * (1 - calm), () => circle(cx, cy, R * (.3 + calm * .9)));
    if (calm > 0) ring(.35 * calm, R * .008, () => circle(cx, cy, R * 1.16));
    ctx.globalAlpha = 1;
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    time += dt; spin += dt * at("speed"); draw();
    frame = visible ? requestAnimationFrame(loop) : 0;
  }
  new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw();
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !frame && !still) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }).observe(canvas);
  set("found", 1);
  return { set, still };
}
