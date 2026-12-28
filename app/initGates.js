// Logika peta & editor gerbang. Mengembalikan fungsi pembersih.
export default function initGates(L) {

const DEFAULT_VIEW = [-7.3007561, 112.7284828];
const TYPES = ["entry", "exit", "open"];
const TAG = { entry: "IN", exit: "OUT", open: "OPEN" };
const $ = id => document.getElementById(id);
const r7 = n => Math.round(n * 1e7) / 1e7;

let gates = [];
let sel = 0;
let mode = "vertex";
let me = null;

/* Nomor urut berlaku untuk semua tipe: GATE-IN-001, GATE-OUT-002, GATE-OPEN-003 */
function nextId(type) {
  const used = n => gates.some(g => new RegExp(`-${String(n).padStart(3, "0")}$`).test(g.gate_id));
  let n = 1;
  while (used(n)) n++;
  return `GATE-${TAG[type] || "IN"}-${String(n).padStart(3, "0")}`;
}
function newGate(type = "entry") {
  return { gate_id: nextId(type), type, center: null, area: [] };
}
// 3 gerbang bawaan
gates.push(newGate("entry"));
gates.push(newGate("exit"));
gates.push(newGate("open"));

/* ---------- peta ---------- */
const map = L.map("map", { doubleClickZoom: false, maxZoom: 21 }).setView(DEFAULT_VIEW, 17);
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  { maxZoom: 21, maxNativeZoom: 19, attribution: "© OpenStreetMap" });
const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 21, maxNativeZoom: 19, attribution: "Tiles © Esri" });
osm.addTo(map);
L.control.layers({ "Peta": osm, "Satelit": sat }, null, { position: "topright" }).addTo(map);
const gateLayer = L.layerGroup().addTo(map);
const meLayer = L.layerGroup().addTo(map);

const vtxIcon = (n, dim) => L.divIcon({ className: "", html: `<div class="vtx${dim ? " dim" : ""}">${n}</div>`, iconSize: [22, 22], iconAnchor: [11, 11] });
const ctrIcon = dim => L.divIcon({ className: "", html: `<div class="ctr${dim ? " dim" : ""}"></div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
const ll = ([lo, la]) => [la, lo];

function render() {
  gateLayer.clearLayers();
  gates.forEach((g, i) => {
    const active = i === sel;
    const pts = g.area.map(ll);
    if (pts.length >= 3) {
      L.polygon(pts, { color: "#d9822b", weight: active ? 3 : 1.5, fillOpacity: active ? .2 : .06, dashArray: active ? null : "4 4", interactive: false }).addTo(gateLayer);
    } else if (pts.length === 2) {
      L.polyline(pts, { color: "#d9822b", weight: 3, interactive: false }).addTo(gateLayer);
    }
    if (active) {
      g.area.forEach((p, k) => {
        const m = L.marker(ll(p), { icon: vtxIcon(k + 1), draggable: true, title: `Titik ${k + 1} (klik kanan untuk hapus)` }).addTo(gateLayer);
        m.on("dragend", e => { const c = e.target.getLatLng(); g.area[k] = [r7(c.lng), r7(c.lat)]; render(); });
        m.on("contextmenu", () => { g.area.splice(k, 1); render(); });
      });
    }
    if (g.center) {
      const m = L.marker(ll(g.center), { icon: ctrIcon(!active), draggable: active, title: `Titik tengah ${g.gate_id}` }).addTo(gateLayer);
      if (active) m.on("dragend", e => { const c = e.target.getLatLng(); g.center = [r7(c.lng), r7(c.lat)]; render(); });
    }
  });
  renderPanel();
}

function renderPanel() {
  const list = $("gateList");
  list.replaceChildren();
  gates.forEach((g, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    if (i === sel) b.className = "sel";
    const a = document.createElement("span"); a.textContent = g.gate_id || "(tanpa id)";
    const s = document.createElement("small");
    s.textContent = `${g.type} · ${g.area.length} titik${g.center ? " · tengah ✓" : ""}`;
    b.append(a, s);
    b.onclick = () => selectGate(i, true);
    li.append(b); list.append(li);
  });
  const g = gates[sel];
  if (document.activeElement !== $("gid")) $("gid").value = g.gate_id;
  $("gtype").value = g.type;
  $("nVtx").textContent = `Area: ${g.area.length} titik`;
  $("cInfo").textContent = g.center ? `Tengah: ${g.center[1].toFixed(6)}, ${g.center[0].toFixed(6)}` : "Tengah: belum diisi";
  $("calcCenter").disabled = g.area.length < 3;
  $("undo").disabled = g.area.length === 0;
  $("clearArea").disabled = g.area.length === 0;
  $("delGate").disabled = gates.length < 2;
  $("useMe").disabled = !me;
  $("fly").disabled = !me;
  $("mVertex").classList.toggle("on", mode === "vertex");
  $("mCenter").classList.toggle("on", mode === "center");
  $("modeHint").textContent = mode === "vertex"
    ? "Klik peta untuk menambah sudut area secara berurutan. Seret titik untuk menggeser, klik kanan untuk menghapus."
    : "Klik peta untuk menaruh titik tengah gerbang. Seret penanda untuk menggeser.";
}

function selectGate(i, fit) {
  sel = i; render();
  if (fit) {
    const g = gates[i];
    const pts = g.area.map(ll); if (g.center) pts.push(ll(g.center));
    if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(.5), { maxZoom: 19 });
  }
}

function addPoint(lng, lat) {
  const g = gates[sel], p = [r7(lng), r7(lat)];
  if (mode === "vertex") g.area.push(p); else g.center = p;
  render();
}
map.on("click", e => addPoint(e.latlng.lng, e.latlng.lat));

/* ---------- lokasi laptop ---------- */
let firstFix = true;
const meDot = L.circleMarker(DEFAULT_VIEW, { radius: 7, color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1, interactive: false });
const meAcc = L.circle(DEFAULT_VIEW, { radius: 10, color: "#2563eb", weight: 1, fillOpacity: .1, interactive: false });
function onPos(p) {
  me = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
  meLayer.clearLayers();
  meAcc.setLatLng([me.lat, me.lon]).setRadius(me.acc).addTo(meLayer);
  meDot.setLatLng([me.lat, me.lon]).addTo(meLayer);
  if (firstFix) { map.setView([me.lat, me.lon], me.acc > 500 ? 15 : 18); firstFix = false; }
  $("status").textContent = `Lokasi laptop: ${me.lat.toFixed(6)}, ${me.lon.toFixed(6)} (±${Math.round(me.acc)} m)` +
    (me.acc > 50 ? ". Akurasi rendah: tandai titik langsung di peta (lapisan Satelit) dan jangan andalkan tombol “Pakai lokasiku”." : ".");
  renderPanel();
}
function onErr(e) {
  $("status").textContent = "Lokasi laptop tidak tersedia (" + e.message + "). Izinkan akses lokasi di browser, atau tandai titik langsung di peta.";
}
let watchId = null;
if ("geolocation" in navigator) {
  watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
} else {
  $("status").textContent = "Browser ini tidak mendukung geolokasi. Tandai titik langsung di peta.";
}
$("fly").onclick = () => { if (me) map.setView([me.lat, me.lon], Math.max(map.getZoom(), 18)); };
$("useMe").onclick = () => { if (me) addPoint(me.lon, me.lat); };

/* ---------- panel ---------- */
$("addGate").onclick = () => { gates.push(newGate()); selectGate(gates.length - 1, false); $("gid").focus(); $("gid").select(); };
$("dupGate").onclick = () => {
  const g = gates[sel], c = JSON.parse(JSON.stringify(g));
  c.type = g.type === "entry" ? "exit" : g.type === "exit" ? "entry" : "open";
  c.gate_id = nextId(c.type);
  gates.push(c); selectGate(gates.length - 1, false);
};
$("delGate").onclick = () => {
  if (gates.length < 2 || !confirm(`Hapus ${gates[sel].gate_id}?`)) return;
  gates.splice(sel, 1); sel = Math.min(sel, gates.length - 1); render();
};
$("gid").oninput = e => { gates[sel].gate_id = e.target.value.trim(); renderPanel(); };
$("gtype").onchange = e => {
  const g = gates[sel];
  g.type = e.target.value;
  // ikut ganti tag pada id otomatis, mis. GATE-IN-001 -> GATE-OPEN-001
  const m = /^GATE-(?:IN|OUT|OPEN)-(\d+)$/.exec(g.gate_id);
  if (m) g.gate_id = `GATE-${TAG[g.type]}-${m[1]}`;
  render();
};
$("mVertex").onclick = () => { mode = "vertex"; renderPanel(); };
$("mCenter").onclick = () => { mode = "center"; renderPanel(); };
$("undo").onclick = () => { gates[sel].area.pop(); render(); };
$("clearArea").onclick = () => { gates[sel].area = []; render(); };
$("calcCenter").onclick = () => { const g = gates[sel]; g.center = meanCenter(g.area); render(); };

function meanCenter(area) {
  const n = area.length;
  return [r7(area.reduce((s, p) => s + p[0], 0) / n), r7(area.reduce((s, p) => s + p[1], 0) / n)];
}
function inside([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/* ---------- generate ---------- */
let lastJson = "";
$("generate").onclick = () => {
  const box = $("issues"); box.replaceChildren();
  const add = (cls, msg) => { const d = document.createElement("div"); d.className = cls; d.textContent = msg; box.append(d); };
  let errors = 0; const ids = new Set();
  gates.forEach((g, i) => {
    const name = g.gate_id || `Gerbang ${i + 1}`;
    if (!g.gate_id) { add("err", `Gerbang ${i + 1}: gate_id kosong.`); errors++; }
    else if (ids.has(g.gate_id)) { add("err", `gate_id ganda: ${g.gate_id}.`); errors++; }
    ids.add(g.gate_id);
    if (g.area.length < 3) { add("err", `${name}: area butuh minimal 3 titik (sekarang ${g.area.length}).`); errors++; }
    if (!g.center) { add("err", `${name}: titik tengah belum diisi.`); errors++; }
    else if (g.area.length >= 3 && !inside(g.center, g.area)) add("warn", `${name}: titik tengah berada di luar area. Periksa lagi bila tidak disengaja.`);
  });
  if (errors) { $("out").value = ""; lastJson = ""; $("copy").disabled = $("download").disabled = true; return; }
  // Area ditutup: titik pertama diulang di akhir. Urutan [longitude, latitude].
  const out = { gates: gates.map(g => ({ gate_id: g.gate_id, type: g.type, center: g.center, area: [...g.area, g.area[0]] })) };
  lastJson = JSON.stringify(out, null, 2);
  $("out").value = lastJson;
  $("copy").disabled = $("download").disabled = false;
  add("ok", `${gates.length} gerbang siap. Urutan koordinat [longitude, latitude]; area ditutup dengan mengulang titik pertama.`);
  box.lastChild.className = "";
};
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(lastJson); }
  catch { $("out").select(); document.execCommand("copy"); }
  $("copy").textContent = "Tersalin"; setTimeout(() => $("copy").textContent = "Salin", 1500);
};
$("download").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lastJson], { type: "application/json" }));
  a.download = "gates.json"; a.click(); URL.revokeObjectURL(a.href);
};

/* ---------- impor ---------- */
$("imp").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const list = data.gates.map(g => {
      let area = (g.area || []).map(p => [Number(p[0]), Number(p[1])]);
      if (area.length > 1 && area[0][0] === area.at(-1)[0] && area[0][1] === area.at(-1)[1]) area.pop();
      const center = Array.isArray(g.center) ? [Number(g.center[0]), Number(g.center[1])] : (area.length >= 3 ? meanCenter(area) : null);
      return { gate_id: String(g.gate_id || ""), type: TYPES.includes(g.type) ? g.type : "entry", center, area };
    });
    if (!list.length) throw new Error("daftar gerbang kosong");
    gates = list; selectGate(0, true);
  } catch (err) { alert("File tidak bisa dibaca: " + err.message); }
  e.target.value = "";
};

render();

return () => {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  map.remove();
};
}
