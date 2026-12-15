/* app.js — UI for the devl.dev logo generator (uses window.LogoCore) */
(function () {
  'use strict';
  const L = window.LogoCore;
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'devl-logo-generator';
  const COLOR_KEYS = ['mark', 'symbol', 'wordmark', 'background'];

  const DEFAULTS = Object.assign({}, L.PRESETS.brand, {
    preset: 'brand', layout: 'horizontal', transparent: true,
    radius: 8, padding: 25, width: 1024,
    cmyk: {}, // manual print overrides per colour key: [c, m, y, k]
  });
  delete DEFAULTS.label;

  let state = load();

  const CMYK_LABELS = { mark: 'Znak', symbol: 'Litera D', wordmark: 'Napis', background: 'Tło' };
  const PRINT_FORMATS = [
    { ext: 'pdf', id: 'pdf-cmyk', desc: 'Wektor CMYK, dla drukarni' },
    { ext: 'eps', id: 'eps-cmyk', desc: 'Wektor CMYK, Illustrator/DTP' },
  ];

  const FORMATS = [
    { ext: 'svg',  desc: 'Wektor, strony WWW' },
    { ext: 'png',  desc: 'Raster z przezroczystością' },
    { ext: 'jpg',  desc: 'Raster, zawsze z tłem' },
    { ext: 'webp', desc: 'Lekki raster do WWW' },
    { ext: 'pdf',  desc: 'Wektor RGB, dokumenty cyfrowe' },
    { ext: 'eps',  desc: 'Wektor RGB, Illustrator' },
    { ext: 'ico',  desc: 'Favicon 16/32/48' },
  ];
  const MIME = {
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
    pdf: 'application/pdf', eps: 'application/postscript', ico: 'image/x-icon',
    zip: 'application/zip', json: 'application/json',
  };

  // ─── State ────────────────────────────────────────────────────────────────
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return Object.assign({}, DEFAULTS, saved || {});
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function set(patch) {
    state = Object.assign({}, state, patch);
    save(); render();
  }
  const sceneOf = (over) => L.buildScene(Object.assign({}, state, over || {}));
  const baseName = (layout) => `devl-logo_${layout || state.layout}_${state.preset || 'custom'}`;

  // ─── Build controls ───────────────────────────────────────────────────────
  Object.entries(L.LAYOUTS).forEach(([key, label]) => {
    $('layout').add(new Option(label, key));
  });

  const presetsEl = $('presets');
  Object.entries(L.PRESETS).forEach(([key, p]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lg-preset';
    b.setAttribute('role', 'radio');
    b.dataset.preset = key;
    const thumb = L.toSVG(L.buildScene(Object.assign({}, p, { layout: 'mark', transparent: false, padding: 20 })));
    b.innerHTML = `<span class="lg-preset__thumb">${thumb}</span><span>${p.label}</span>`;
    b.addEventListener('click', () => {
      const { label, ...colors } = p;
      set(Object.assign(colors, { preset: key, transparent: state.transparent, cmyk: {} }));
    });
    presetsEl.appendChild(b);
  });

  COLOR_KEYS.forEach((k) => {
    const swatch = $(`c-${k}`), hex = $(`c-${k}-hex`);
    swatch.addEventListener('input', () => set({ [k]: swatch.value.toUpperCase(), preset: matchPreset({ [k]: swatch.value }) }));
    hex.addEventListener('change', () => {
      let v = hex.value.trim();
      if (!v.startsWith('#')) v = '#' + v;
      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) {
        if (v.length === 4) v = '#' + v.slice(1).split('').map((c) => c + c).join('');
        set({ [k]: v.toUpperCase(), preset: matchPreset({ [k]: v }) });
      } else {
        hex.value = state[k];
      }
    });
  });

  function matchPreset(patch) {
    const next = Object.assign({}, state, patch);
    const found = Object.entries(L.PRESETS).find(([, p]) =>
      COLOR_KEYS.every((k) => p[k].toUpperCase() === String(next[k]).toUpperCase()) && p.knockout === next.knockout);
    return found ? found[0] : 'custom';
  }

  $('layout').addEventListener('change', (e) => set({ layout: e.target.value }));
  $('transparent').addEventListener('change', (e) => set({ transparent: e.target.checked }));
  $('knockout').addEventListener('change', (e) => set({ knockout: e.target.checked, preset: matchPreset({ knockout: e.target.checked }) }));
  $('radius').addEventListener('input', (e) => set({ radius: +e.target.value }));
  $('padding').addEventListener('input', (e) => set({ padding: +e.target.value }));
  $('width').addEventListener('change', (e) => {
    const v = Math.round(Math.min(8192, Math.max(16, +e.target.value || DEFAULTS.width)));
    set({ width: v });
  });
  $('reset').addEventListener('click', () => { state = Object.assign({}, DEFAULTS); save(); render(); });

  [256, 512, 1024, 2048, 4096].forEach((w) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--ghost btn--xs';
    b.textContent = w;
    b.addEventListener('click', () => set({ width: w }));
    $('widthChips').appendChild(b);
  });

  // ─── CMYK editor ──────────────────────────────────────────────────────────
  const cmykRows = $('cmykRows');
  COLOR_KEYS.forEach((k) => {
    const row = document.createElement('div');
    row.className = 'lg-cmyk__row';
    row.dataset.key = k;
    const inputs = ['C', 'M', 'Y', 'K'].map((ch, i) =>
      `<label class="lg-cmyk__field"><span class="lg-cmyk__ch">${ch}</span>` +
      `<input class="input input--sm lg-cmyk__input" type="number" min="0" max="100" step="1" data-i="${i}" aria-label="${CMYK_LABELS[k]} ${ch} %"></label>`).join('');
    row.innerHTML =
      `<span class="lg-cmyk__swatch" title="Przybliżony podgląd koloru CMYK"></span>` +
      `<span class="lg-cmyk__name">${CMYK_LABELS[k]}<span class="lg-cmyk__mode"></span></span>` +
      `<div class="lg-cmyk__inputs">${inputs}</div>`;
    row.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
      const vals = Array.from(row.querySelectorAll('input')).map((x) => Math.min(100, Math.max(0, Math.round(+x.value || 0))));
      set({ cmyk: Object.assign({}, state.cmyk, { [k]: vals }) });
    }));
    cmykRows.appendChild(row);
  });
  $('cmykAuto').addEventListener('click', () => set({ cmyk: {} }));

  PRINT_FORMATS.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lg-format';
    b.innerHTML = `<span class="lg-format__ext">.${f.ext} <span class="lg-format__tag">CMYK</span></span><span class="lg-format__desc">${f.desc}</span>`;
    b.addEventListener('click', () => run(`Pobieranie .${f.ext} (CMYK)`, async () => {
      download(`${baseName()}_cmyk.${f.ext}`, await exportFormat(f.id, state.layout), MIME[f.ext]);
    }));
    $('formatsPrint').appendChild(b);
  });

  FORMATS.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lg-format';
    b.innerHTML = `<span class="lg-format__ext">.${f.ext}</span><span class="lg-format__desc">${f.desc}</span>`;
    b.addEventListener('click', () => run(`Pobieranie .${f.ext}`, async () => {
      const bytes = await exportFormat(f.ext, state.layout);
      download(f.ext === 'ico' ? 'favicon.ico' : `${baseName()}.${f.ext}`, bytes, MIME[f.ext]);
    }));
    $('formats').appendChild(b);
  });

  $('copySvg').addEventListener('click', () => run('Kopiowanie', async () => {
    await navigator.clipboard.writeText(L.toSVG(sceneOf()));
    return 'Skopiowano kod SVG do schowka.';
  }));

  $('zip').addEventListener('click', () => run('Tworzenie paczki ZIP', async () => {
    const files = [];
    const enc = new TextEncoder();
    for (const layout of Object.keys(L.LAYOUTS)) {
      for (const f of FORMATS) {
        if (f.ext === 'ico') continue;
        files.push({ name: `${layout}/${baseName(layout)}.${f.ext}`, bytes: await exportFormat(f.ext, layout) });
      }
      for (const f of PRINT_FORMATS) {
        files.push({ name: `print-cmyk/${baseName(layout)}_cmyk.${f.ext}`, bytes: await exportFormat(f.id, layout) });
      }
    }
    files.push({ name: 'favicon/favicon.ico', bytes: await exportFormat('ico') });
    files.push({ name: 'favicon/favicon.svg', bytes: enc.encode(L.toSVG(faviconScene())) });
    const touch = faviconScene({ transparent: false, background: state.mark, radius: 0, padding: 12 });
    files.push({ name: 'favicon/apple-touch-icon.png', bytes: await raster(touch, 'png', 180) });
    files.push({ name: 'favicon/icon-192.png', bytes: await raster(faviconScene(), 'png', 192) });
    files.push({ name: 'favicon/icon-512.png', bytes: await raster(faviconScene(), 'png', 512) });
    const settings = Object.assign({}, state);
    files.push({ name: 'settings.json', bytes: enc.encode(JSON.stringify(settings, null, 2)) });
    download(`devl-logo_${state.preset || 'custom'}.zip`, L.toZIP(files), MIME.zip);
    return `Gotowe: ${files.length} plików w paczce ZIP.`;
  }));

  const themeBtn = $('themeToggle');
  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.textContent = dark ? 'Tryb jasny' : 'Tryb ciemny';
  });

  // ─── Export ───────────────────────────────────────────────────────────────
  function faviconScene(over) {
    return sceneOf(Object.assign({ layout: 'mark', padding: 0, transparent: true }, over || {}));
  }

  async function exportFormat(ext, layout) {
    const scene = sceneOf({ layout: layout || state.layout });
    const enc = new TextEncoder();
    const ptWidth = Math.max(72, state.width * 0.75); // px → pt at 96 dpi
    switch (ext) {
      case 'svg': return enc.encode(L.toSVG(scene));
      case 'pdf': return enc.encode(L.toPDF(scene, ptWidth));
      case 'eps': return enc.encode(L.toEPS(scene, ptWidth));
      case 'pdf-cmyk': return enc.encode(L.toPDF(scene, ptWidth, { colorMode: 'cmyk' }));
      case 'eps-cmyk': return enc.encode(L.toEPS(scene, ptWidth, { colorMode: 'cmyk' }));
      case 'ico': {
        const fav = faviconScene();
        const pngs = [];
        for (const size of [16, 32, 48]) pngs.push({ size, bytes: await raster(fav, 'png', size) });
        return L.toICO(pngs);
      }
      default: return raster(scene, ext, state.width);
    }
  }

  // Rasterise an SVG scene to PNG/JPG/WebP bytes at a given pixel width.
  async function raster(scene, ext, width) {
    const w = Math.round(width);
    const h = Math.max(1, Math.round(width * scene.height / scene.width));
    const svg = L.toSVG(scene, { width: w });
    const url = URL.createObjectURL(new Blob([svg], { type: MIME.svg }));
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ext === 'jpg' && !scene.background) {
        ctx.fillStyle = state.background; // JPEG has no alpha
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      const type = MIME[ext];
      const blob = await new Promise((res) => canvas.toBlob(res, type, 0.92));
      if (!blob || blob.type !== type) throw new Error(`Ta przeglądarka nie umie zapisać formatu .${ext}.`);
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function download(name, bytes, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function run(label, fn) {
    const status = $('status');
    status.textContent = `${label}…`;
    try {
      const msg = await fn();
      status.textContent = msg || 'Gotowe.';
    } catch (err) {
      status.textContent = `Błąd: ${err.message}`;
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  function render() {
    const scene = sceneOf();
    const preview = $('preview');
    preview.innerHTML = L.toSVG(scene);
    preview.className = 'lg-stage__logo' + (state.layout === 'mark' ? ' is-mark' : state.layout === 'stacked' ? ' is-stacked' : '');

    const h = Math.round(state.width * scene.height / scene.width);
    $('dims').textContent = `${state.width} × ${h} px · proporcje ${(scene.width / scene.height).toFixed(2)}:1`;

    $('layout').value = state.layout;
    $('transparent').checked = state.transparent;
    $('knockout').checked = state.knockout;
    $('radius').value = state.radius;
    $('radiusOut').textContent = state.radius >= 16 ? 'koło' : state.radius;
    $('padding').value = state.padding;
    $('paddingOut').textContent = `${state.padding}%`;
    $('width').value = state.width;

    COLOR_KEYS.forEach((k) => {
      $(`c-${k}`).value = state[k];
      if (document.activeElement !== $(`c-${k}-hex`)) $(`c-${k}-hex`).value = state[k];
    });
    const disabled = {
      symbol: state.knockout || state.layout === 'wordmark',
      mark: state.layout === 'wordmark',
      wordmark: state.layout === 'mark',
    };
    document.querySelectorAll('.lg-color').forEach((el) => {
      el.classList.toggle('is-disabled', !!disabled[el.dataset.key]);
    });

    cmykRows.querySelectorAll('.lg-cmyk__row').forEach((row) => {
      const k = row.dataset.key;
      const manual = Array.isArray(state.cmyk && state.cmyk[k]);
      const vals = manual ? state.cmyk[k] : L.hexToCmyk(state[k]);
      row.querySelectorAll('input').forEach((inp, i) => {
        if (document.activeElement !== inp) inp.value = vals[i];
      });
      row.querySelector('.lg-cmyk__swatch').style.backgroundColor = L.cmykToHex(vals);
      row.querySelector('.lg-cmyk__mode').textContent = manual ? ' · ręcznie' : ' · auto';
      row.classList.toggle('is-manual', manual);
    });

    presetsEl.querySelectorAll('.lg-preset').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.preset === state.preset));
    });
  }

  render();
})();
