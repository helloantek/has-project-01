#!/usr/bin/env node
/**
 * generate-logos.js — batch-export devl.dev logos (vector formats) from the CLI.
 *
 * Raster formats (PNG/JPG/WebP/ICO) need a browser canvas: use
 * tools/logo-generator/index.html for those.
 *
 * Usage:
 *   node scripts/generate-logos.js [--out dist/logos] [--presets brand,monoDark]
 *        [--layouts horizontal,mark] [--formats svg,pdf,eps] [--solid] [--width-pt 300]
 *
 * Defaults: every preset × every layout × svg,pdf,eps, transparent background.
 */
'use strict';

const fs   = require('fs');
const path = require('path');
const L    = require('../tools/logo-generator/logo-core.js');

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
};
const list = (name, all) => {
  const v = opt(name, null);
  return v ? v.split(',').map((s) => s.trim()).filter(Boolean) : all;
};

const outDir  = path.resolve(opt('out', 'dist/logos'));
const presets = list('presets', Object.keys(L.PRESETS));
const layouts = list('layouts', Object.keys(L.LAYOUTS));
const formats = list('formats', ['svg', 'pdf', 'eps']);
const widthPt = Number(opt('width-pt', 300));
const solid   = args.includes('--solid');

for (const p of presets) if (!L.PRESETS[p]) fail(`Unknown preset "${p}". Available: ${Object.keys(L.PRESETS).join(', ')}`);
for (const l of layouts) if (!L.LAYOUTS[l]) fail(`Unknown layout "${l}". Available: ${Object.keys(L.LAYOUTS).join(', ')}`);
for (const f of formats) if (!['svg', 'pdf', 'eps'].includes(f)) fail(`Format "${f}" is not supported in the CLI (svg, pdf, eps). Use the browser tool for raster formats.`);

let count = 0;
for (const preset of presets) {
  for (const layout of layouts) {
    const scene = L.buildScene(Object.assign({}, L.PRESETS[preset], { layout, transparent: !solid }));
    const dir = path.join(outDir, preset);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of formats) {
      const data = f === 'svg' ? L.toSVG(scene) : f === 'pdf' ? L.toPDF(scene, widthPt) : L.toEPS(scene, widthPt);
      fs.writeFileSync(path.join(dir, `devl-logo_${layout}_${preset}.${f}`), data);
      count++;
    }
  }
}
console.log(`✔ ${count} file(s) written to ${path.relative(process.cwd(), outDir) || '.'}`);

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
