"use client";
import { useEffect } from "react";
import initGates from "./initGates";

export default function Page() {
  useEffect(() => {
    let bersihkan;
    let batal = false;
    // Leaflet butuh window, jadi dimuat hanya di browser
    import("leaflet").then((m) => {
      if (!batal) bersihkan = initGates(m.default);
    });
    return () => {
      batal = true;
      bersihkan?.();
    };
  }, []);

  return (
    <div id="app">
      <aside id="panel">
        <header>
          <h1>Pembuat gates.json</h1>
          <p className="sub" id="status">Meminta lokasi laptop…</p>
        </header>

        <section>
          <h2>Gerbang</h2>
          <ul id="gateList"></ul>
          <div className="row">
            <button id="addGate">Tambah gerbang</button>
            <button id="dupGate">Duplikat</button>
            <button id="delGate" className="danger">Hapus</button>
          </div>
        </section>

        <section id="editor">
          <h2>Gerbang terpilih</h2>
          <label htmlFor="gid">gate_id</label>
          <input type="text" id="gid" autoComplete="off" spellCheck={false} />
          <label htmlFor="gtype">type</label>
          <select id="gtype">
            <option value="entry">entry</option>
            <option value="exit">exit</option>
            <option value="open">open</option>
          </select>

          <label>Klik peta untuk mengisi</label>
          <div className="seg">
            <button id="mVertex" className="on">Titik area</button>
            <button id="mCenter">Titik tengah</button>
          </div>
          <p className="hint" id="modeHint"></p>

          <div className="row">
            <button id="useMe">Pakai lokasiku</button>
            <button id="calcCenter">Titik tengah dari area</button>
            <button id="undo">Urungkan titik</button>
            <button id="clearArea" className="danger">Kosongkan area</button>
          </div>
          <div className="stat"><span id="nVtx">Area: 0 titik</span><span id="cInfo">Tengah: belum diisi</span></div>
        </section>

        <section>
          <button id="generate" className="primary">Generate gates.json</button>
          <div id="issues" aria-live="polite"></div>
          <textarea id="out" readOnly placeholder="Hasil JSON muncul di sini." aria-label="Hasil gates.json"></textarea>
          <div className="row">
            <button id="copy" disabled>Salin</button>
            <button id="download" disabled>Unduh gates.json</button>
          </div>
        </section>

        <section>
          <h2>Buka gates.json yang ada</h2>
          <input type="file" id="imp" accept=".json,application/json" />
          <p className="hint">Isinya menggantikan daftar gerbang di atas.</p>
        </section>
      </aside>

      <div id="mapwrap">
        <div id="map" role="application" aria-label="Peta"></div>
        <button id="fly">Ke lokasiku</button>
      </div>
    </div>
  );
}
