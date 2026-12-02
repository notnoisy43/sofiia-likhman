// Обробка фото: зі звичайного JPG/PNG робимо AVIF і WebP кількох розмірів.
// Оригінали на сайт не потрапляють, тільки стиснені копії.
import fs from "node:fs";
import path from "node:path";
import Image from "@11ty/eleventy-img";

export const MEDIA_DIR = path.join(process.cwd(), "src", "content", "photos");
const OUTPUT_DIR = path.join(process.cwd(), "_site", "img");

const WIDTHS = [480, 960, 1440, 2048];

function safeName(src) {
  const base = path
    .parse(src)
    .name.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "photo";
}

const OPTIONS = {
  widths: WIDTHS,
  formats: ["avif", "webp"],
  outputDir: OUTPUT_DIR,
  urlPath: "/img/",
  sharpAvifOptions: { quality: 52 },
  sharpWebpOptions: { quality: 80 },
  filenameFormat(id, src, width, format) {
    return `${safeName(src)}-${id}-${width}.${format}`;
  },
};

// Шлях з CMS (/photos/abc.jpg) перетворюємо на файл у src/content/photos/abc.jpg
export function resolveMedia(value) {
  if (!value || typeof value !== "string") return null;
  let s = value.trim().replace(/\\/g, "/");
  if (!s) return null;
  s = s.replace(/^https?:\/\/[^/]+/i, "");
  s = s.replace(/^\/?src\/content\/photos\//, "");
  s = s.replace(/^\/?photos\//, "");
  s = s.replace(/^\/+/, "");
  try {
    s = decodeURIComponent(s);
  } catch {
    /* лишаємо як є */
  }
  return path.join(MEDIA_DIR, s);
}

export function mediaKey(value) {
  const file = resolveMedia(value);
  return file ? path.normalize(file).toLowerCase() : null;
}

const cache = new Map();

export async function processImage(value, extra = {}) {
  const file = resolveMedia(value);
  if (!file) return null;
  if (!fs.existsSync(file)) {
    console.warn(`[фото] Файл не знайдено, пропускаю: ${value}`);
    return null;
  }
  const key = path.normalize(file).toLowerCase();
  if (!cache.has(key)) {
    cache.set(
      key,
      Image(file, OPTIONS)
        .then((m) => {
          const webp = m.webp || [];
          const avif = m.avif || [];
          const big = webp[webp.length - 1];
          const mid = webp.find((x) => x.width >= 960) || big;
          return {
            key,
            file,
            width: big.width,
            height: big.height,
            ratio: big.width / big.height,
            avif: avif.map((x) => x.srcset).join(", "),
            webp: webp.map((x) => x.srcset).join(", "),
            src: mid.url,
            large: big.url,
          };
        })
        .catch((err) => {
          console.warn(`[фото] Не вдалося обробити ${value}: ${err.message}`);
          return null;
        })
    );
  }
  const meta = await cache.get(key);
  return meta ? { ...meta, ...extra } : null;
}

// Окрема JPG-картинка 1200 px для прев'ю в месенджерах і соцмережах.
export async function processOg(meta) {
  if (!meta?.file) return null;
  try {
    const m = await Image(meta.file, {
      widths: [1200],
      formats: ["jpeg"],
      outputDir: OUTPUT_DIR,
      urlPath: "/img/",
      sharpJpegOptions: { quality: 80 },
      filenameFormat(id, src, width, format) {
        return `og-${id}-${width}.${format}`;
      },
    });
    return m.jpeg?.[0]?.url || null;
  } catch (err) {
    console.warn(`[фото] Прев'ю для соцмереж не створено: ${err.message}`);
    return null;
  }
}
