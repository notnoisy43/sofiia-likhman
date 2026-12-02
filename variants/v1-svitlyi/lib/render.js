// HTML для фото та асиметричної сітки.
// Сітка на комп'ютері має 12 колонок, на телефоні 6. Кожне фото отримує своє
// місце залежно від орієнтації (горизонтальне, вертикальне, квадратне),
// тож розкладка виходить «журнальною», але порядок фото не змінюється.

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function pad(n) {
  return String(n).padStart(2, "0");
}

export function picture(meta, opts = {}) {
  if (!meta) return "";
  const sizes = opts.sizes || "(min-width: 760px) 60vw, 92vw";
  const eager = !!opts.eager;
  const alt = opts.alt ?? meta.alt ?? "";
  return (
    `<picture>` +
    (meta.avif ? `<source type="image/avif" srcset="${meta.avif}" sizes="${sizes}">` : "") +
    `<source type="image/webp" srcset="${meta.webp}" sizes="${sizes}">` +
    `<img src="${meta.src}" width="${meta.width}" height="${meta.height}" alt="${esc(alt)}"` +
    (eager ? ` loading="eager" fetchpriority="high"` : ` loading="lazy"`) +
    ` decoding="async">` +
    `</picture>`
  );
}

function orient(ratio) {
  if (ratio > 1.15) return "land";
  if (ratio < 0.87) return "port";
  return "sq";
}

// Варіанти розміщення [колонки на комп'ютері]
const DESK = {
  land: ["1 / span 8", "5 / span 8", "2 / span 10", "3 / span 7"],
  port: ["5 / span 4", "8 / span 4", "2 / span 4", "6 / span 4"],
  sq: ["3 / span 5", "7 / span 5", "1 / span 5"],
  // дві вертикальні поспіль стають «розворотом»; третій параметр: опустити друге фото
  pair: [
    ["2 / span 4", "7 / span 4", true],
    ["1 / span 4", "9 / span 4", false],
    ["3 / span 4", "8 / span 4", true],
  ],
};
const MOBILE = {
  land: ["1 / -1"],
  port: ["1 / span 5", "2 / span 5"],
  sq: ["1 / span 5", "2 / span 5"],
  pair: ["1 / span 3", "4 / span 3"],
};

function span(col, total) {
  if (col.includes("-1")) return total;
  const m = col.match(/span\s+(\d+)/);
  return m ? Number(m[1]) : total;
}

function sizesFor(d, m) {
  const dv = Math.round((span(d, 12) / 12) * 94);
  const mv = Math.round((span(m, 6) / 6) * 92);
  return `(min-width: 1780px) ${Math.round(1600 * (dv / 94))}px, (min-width: 760px) ${dv}vw, ${mv}vw`;
}

export function layout(metas) {
  const out = [];
  const n = { land: 0, port: 0, sq: 0, pair: 0 };
  let alt = 0; // чергування ліво/право на телефоні
  for (let i = 0; i < metas.length; i++) {
    const o = orient(metas[i].ratio);
    const next = metas[i + 1];
    if (o === "port" && next && orient(next.ratio) === "port") {
      const p = DESK.pair[n.pair++ % DESK.pair.length];
      out.push({ o, d: p[0], m: MOBILE.pair[0], drop: false });
      out.push({ o, d: p[1], m: MOBILE.pair[1], drop: p[2] });
      i++;
      continue;
    }
    const k = n[o]++;
    out.push({
      o,
      d: DESK[o][k % DESK[o].length],
      m: o === "land" ? MOBILE.land[0] : MOBILE[o][alt++ % MOBILE[o].length],
      drop: false,
    });
  }
  return out;
}

function figure(place, inner, caption) {
  const style = `--d:${place.d};--m:${place.m}` + (place.drop ? ";--o:var(--drop)" : "");
  return `<figure class="g-item g-${place.o}" style="${style}">${inner}<figcaption>${caption}</figcaption></figure>`;
}

// mode "series": фото серії, клік відкриває перегляд на весь екран
// mode "home":   фото з різних серій, клік веде на сторінку серії
export function gallery(items, mode = "series") {
  if (!Array.isArray(items) || !items.length) return "";
  const metas = mode === "home" ? items.map((x) => x.photo) : items;
  const places = layout(metas);
  const html = items.map((item, i) => {
    const place = places[i];
    const sizes = sizesFor(place.d, place.m);
    const eager = i === 0;
    if (mode === "home") {
      const { photo, series } = item;
      const pic = picture(photo, { sizes, eager });
      if (!series) return figure(place, `<div class="g-link">${pic}</div>`, "");
      const label =
        `<span class="plate">${esc(series.numStr)}</span>` +
        `<span>${esc(series.title)}${series.year ? `, ${esc(series.year)}` : ""}</span>`;
      return figure(
        place,
        `<a class="g-link" href="${series.url}" tabindex="-1" aria-hidden="true">${pic}</a>`,
        `<a href="${series.url}">${label}</a>`
      );
    }
    const pic = picture(item, { sizes, eager });
    const caption =
      `<span class="plate">${pad(i + 1)}</span>` +
      (item.caption ? `<span class="cap-text">${esc(item.caption)}</span>` : "");
    return figure(place, `<a class="g-link" href="${item.large}" data-lb>${pic}</a>`, caption);
  });
  return `<div class="gallery gallery--${mode}">${html.join("")}</div>`;
}
