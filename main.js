// Los textos de categorías y motivos son los de la app (scan/Models.kt y scan/Scanner.kt). Los archivos son un ejemplo.
const CATEGORIES = [
  ["Duplicados", "Mismo contenido, byte por byte. Siempre queda una copia.", [
    ["cumpleaños(1).mp4", 612, "Copia exacta. Queda en DCIM/Camera", true],
    ["VID-20261018-WA0007.mp4", 94, "Copia dentro de una app: podría dejar de verse en el chat. Queda en DCIM/Camera", false],
    ["Catálogo (2).pdf", 38, "Copia exacta. Queda en Documents", true]]],
  ["Basura", "Temporales, registros y miniaturas que se regeneran solas.", [
    [".trashed-1798329600-paseo.mp4", 210, "En la papelera del teléfono. En DCIM/Camera", false],
    ["exportar.tmp", 156, "Temporal sin usar. En Download", true],
    ["sesion.log", 22, "Registro. En Download", true],
    ["1000042318.jpg", 1.2, "Miniatura. En Pictures/.thumbnails", true]]],
  ["Instaladores", "Archivos APK. Marcamos los de apps que ya tienes instaladas.", [
    ["juego.apk", 418, "La app no está instalada. En Download", false],
    ["mapas.apk", 287, "La app ya está instalada. En Download", true]]],
  ["Carpetas vacías", "No ocupan casi nada, pero estorban.", [["Viejos", 0, "Sin archivos dentro. En Documents", true]]],
  ["Archivos grandes", "Más de 100 MB. Tú decides: nunca los marcamos.", [["concierto.mp4", 2400, "Ocupa mucho espacio. En Movies", false]]],
];
const $ = id => document.getElementById(id);
const size = mb => { const gb = mb >= 1000, v = gb ? mb / 1000 : mb; return v.toLocaleString("es", { maximumFractionDigits: gb || v < 10 ? 1 : 0 }) + (gb ? " GB" : " MB"); };
const plural = n => `${n} ${n === 1 ? "elemento" : "elementos"}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const core = createCore($("core"));
let phase = "found", items, open, shown = 0, ticket = 0;

const chosen = () => items.filter(i => i.on), total = list => list.reduce((n, i) => n + i.size, 0);
function reset() {
  items = CATEGORIES.flatMap(([, , list], c) => list.map(([name, mb, why, on]) => ({ c, name, size: mb, why, on })));
  open = new Set([0]); build();
}

function count(to, ms) {
  const from = shown, start = performance.now(), mine = ++ticket;
  if (core.still) ms = 1;
  // Con la pestaña oculta no hay fotogramas: el valor final se pone igual.
  setTimeout(() => { if (mine === ticket) { shown = to; $("amount").textContent = size(to); } }, ms + 30);
  const step = now => {
    if (mine !== ticket) return;
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    shown = from + (to - from) * (1 - (1 - t) ** 3); $("amount").textContent = size(shown);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function build() {
  $("groups").replaceChildren(...CATEGORIES.map(([title, note], c) => {
    const list = items.filter(i => i.c === c);
    if (!list.length) return "";
    const group = document.createElement("div"), expanded = open.has(c);
    group.className = "group";
    group.innerHTML = `<div class="head"><button type="button" aria-expanded="${expanded}" aria-controls="g${c}"><b>${title}</b><span>${plural(list.length)}, ${size(total(list))}. ${note}</span></button><input type="checkbox" aria-label="Marcar todo en ${title}"></div><div class="items" id="g${c}" ${expanded ? "" : "hidden"}></div>`;
    const [toggle, all, body] = [group.querySelector("button"), group.querySelector("input"), group.querySelector(".items")];
    toggle.onclick = () => { const on = open.has(c); on ? open.delete(c) : open.add(c); toggle.setAttribute("aria-expanded", !on); body.hidden = on; };
    const boxes = list.map(item => {
      const row = document.createElement("label"); row.className = "item"; item.row = row;
      row.innerHTML = `<span><b>${item.name}</b><small>${item.why}</small></span>${item.size ? `<span class="size">${size(item.size)}</span>` : ""}<input type="checkbox">`;
      const box = row.querySelector("input"); box.onchange = () => { item.on = box.checked; sync(); render(); };
      body.append(row); return [item, box];
    });
    const sync = () => {
      const n = boxes.filter(([item, box]) => box.checked = item.on).length;
      all.checked = n === list.length; all.indeterminate = n > 0 && n < list.length;
    };
    all.onchange = () => { const on = all.checked; list.forEach(i => i.on = on); sync(); render(); };
    sync(); return group;
  }));
}

function render() {
  if (phase === "done") phase = "found";
  const picked = chosen(), mb = total(picked), busy = phase !== "found";
  document.documentElement.classList.remove("clean");
  document.querySelectorAll("#groups input").forEach(i => i.disabled = busy);
  if (phase === "found") {
    count(mb, 600); core.set("found", Math.min(1, Math.max(.15, mb / 500)));
    $("status").textContent = picked.length ? `listos para borrar en ${plural(picked.length)}.` : "No hay nada marcado. Revisa la lista y elige tú.";
  }
  buttons(busy ? "Limpiando" : picked.length ? "Limpiar" : "Nada marcado", busy ? "Limpiando" : picked.length ? `Limpiar ${size(mb)}` : "Nada marcado", !busy && picked.length > 0);
}
function buttons(main, bar, dirty, enabled = dirty) {
  for (const [id, text] of [["clean", main], ["cleanBar", bar]]) { const b = $(id); b.textContent = text; b.disabled = !enabled; b.classList.toggle("dirty", dirty); }
}

async function scan() {
  phase = "scanning"; core.set("scanning"); buttons("Analizando", "Analizando", false);
  document.querySelectorAll("#groups input").forEach(i => i.disabled = true);
  $("status").textContent = "Buscando lo que sobra."; shown = 0; count(total(chosen()), 2600);
  await wait(core.still ? 0 : 2700);
  phase = "found"; render();
}

async function clean() {
  const picked = chosen(), mb = total(picked);
  phase = "cleaning"; render(); core.set("cleaning"); count(0, 2300);
  $("status").textContent = "por borrar.";
  const stage = $("demo").getBoundingClientRect();
  if (innerWidth <= 860 && stage.top < -60) $("demo").scrollIntoView();
  picked.forEach((item, i) => setTimeout(() => item.row.classList.add("gone"), i * 180));
  await wait(core.still ? 0 : 2400);
  items = items.filter(i => !i.on); build();
  phase = "done"; core.set("done"); document.documentElement.classList.add("clean"); count(mb, 600);
  $("status").textContent = "liberados. Tu teléfono quedó nítido.";
  buttons("Empezar de nuevo", "Empezar de nuevo", false, true);
}

function main() {
  if (phase === "done") { reset(); document.documentElement.classList.remove("clean"); return scan(); }
  if (phase !== "found") return;
  const picked = chosen();
  $("confirmTitle").textContent = `¿Borrar ${plural(picked.length)}?`;
  $("confirmText").textContent = `Vas a liberar ${size(total(picked))}. No pasa por la papelera, así que no se puede deshacer.`;
  $("confirm").returnValue = ""; $("confirm").showModal();
}
$("clean").onclick = $("cleanBar").onclick = main;
$("confirm").addEventListener("close", () => { if ($("confirm").returnValue === "yes") clean(); });

// En el móvil, el botón fijo de la lista solo hace falta cuando el principal no se ve.
new IntersectionObserver(([e]) => $("cleanBar").parentElement.classList.toggle("off", e.isIntersecting)).observe($("clean"));

reset(); scan();
