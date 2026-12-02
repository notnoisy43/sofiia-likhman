// Збирає весь вміст сайту з папки src/content (її редагує Pages CMS)
// і готує фото. Помилки у вмісті не ламають сайт: проблемне фото чи серія
// просто пропускаються, а в журналі збірки з'являється попередження.
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import yaml from "js-yaml";
import MarkdownIt from "markdown-it";
import { processImage, processOg, mediaKey, resolveMedia, MEDIA_DIR } from "../../lib/images.js";
import { picture, pad } from "../../lib/render.js";
import { slugify } from "../../lib/translit.js";

const CONTENT = path.join(process.cwd(), "src", "content");

const md = new MarkdownIt({ html: true, linkify: true, typographer: true });
md.set({ quotes: "«»„“" });

function warn(msg) {
  console.warn(`[сайт] ${msg}`);
}

function readYaml(file) {
  try {
    return yaml.load(fs.readFileSync(file, "utf8")) || {};
  } catch (e) {
    warn(`Не вдалося прочитати ${path.relative(process.cwd(), file)}: ${e.message}`);
    return {};
  }
}

function readMd(file) {
  try {
    const { data, content } = matter(fs.readFileSync(file, "utf8"));
    return { data: data || {}, body: (content || "").trim() };
  } catch (e) {
    warn(`Не вдалося прочитати ${path.relative(process.cwd(), file)}: ${e.message}`);
    return { data: {}, body: "" };
  }
}

function str(v) {
  return v === undefined || v === null ? "" : String(v).trim();
}

function orderOf(v) {
  if (v === "" || v === null || v === undefined) return Infinity;
  const n = Number(v);
  return Number.isFinite(n) ? n : Infinity;
}

function asList(v) {
  if (Array.isArray(v)) return v;
  if (v === undefined || v === null || v === "") return [];
  return [v];
}

// Markdown -> HTML; картинки, вставлені в текст через редактор, теж стискаємо.
async function render(text) {
  if (!text) return "";
  let html = md.render(text);
  const tags = [...html.matchAll(/<img\s[^>]*?src="([^"]+)"[^>]*>/g)];
  for (const [tag, src] of tags) {
    if (/^https?:/i.test(src)) continue;
    const alt = (tag.match(/alt="([^"]*)"/) || [])[1] || "";
    const meta = await processImage(src);
    if (meta) {
      html = html.replace(tag, picture(meta, { alt, sizes: "(min-width: 760px) 40rem, 92vw" }));
    } else {
      html = html.replace(tag, "");
    }
  }
  return html;
}

// Відео з CMS: файл mp4/webm у папці фото. На сайт копіюється як є
// (див. eleventy.config.js), тож тут лише перевіряємо, що файл існує.
const VIDEO_TYPES = { ".mp4": "video/mp4", ".m4v": "video/mp4", ".webm": "video/webm" };
function videoOf(value) {
  const file = resolveMedia(typeof value === "string" ? value : "");
  if (!file) return null;
  const type = VIDEO_TYPES[path.extname(file).toLowerCase()];
  if (!type) {
    warn(`Відео має бути у форматі MP4 або WebM, пропускаю: ${value}`);
    return null;
  }
  if (!fs.existsSync(file)) {
    warn(`Відео не знайдено, пропускаю: ${value}`);
    return null;
  }
  const rel = path.relative(MEDIA_DIR, file).split(path.sep).map(encodeURIComponent).join("/");
  return { url: `/photos/${rel}`, type };
}

async function loadVideos(list, title) {
  const out = [];
  for (const v of asList(list)) {
    const item = typeof v === "string" ? { file: v } : v || {};
    const video = videoOf(item.file);
    if (!video) continue;
    const poster = str(item.poster) ? await processImage(item.poster, { alt: "" }) : null;
    out.push({ ...video, poster: poster ? poster.src : "", caption: str(item.caption), title });
  }
  return out;
}

async function loadPhotos(list, label) {
  const sources = asList(list)
    .map((p) => (typeof p === "string" ? p : p?.image || p?.src))
    .filter(Boolean);
  return (
    await Promise.all(sources.map((src, i) => processImage(src, { alt: `${label}, фото ${i + 1}`, caption: "" })))
  ).filter(Boolean);
}

const DEFAULT_SETTINGS = {
  name: "Софія Ліхман",
  city: "",
  description: "",
  instagram: "likhmansofiia",
  telegram: "",
  email: "",
  shoot_types: [],
  web3forms_key: "",
  captcha: true,
};

async function loadSeries() {
  const dir = path.join(CONTENT, "series");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(md|markdown)$/i.test(f)) : [];

  const raw = files
    .map((file) => {
      const { data, body } = readMd(path.join(dir, file));
      return { file, data, body, title: str(data.title) || path.parse(file).name };
    })
    .filter((s) => s.data.draft !== true);

  raw.sort((a, b) => {
    const oa = orderOf(a.data.order);
    const ob = orderOf(b.data.order);
    if (oa !== ob) return oa - ob;
    const ya = parseInt(a.data.year, 10) || 0;
    const yb = parseInt(b.data.year, 10) || 0;
    if (ya !== yb) return yb - ya;
    return a.title.localeCompare(b.title, "uk");
  });

  const prepared = await Promise.all(
    raw.map(async (s) => {
      const captions = new Map();
      for (const c of asList(s.data.captions)) {
        if (c && typeof c === "object" && c.image && str(c.caption)) {
          captions.set(mediaKey(c.image), str(c.caption));
        }
      }
      const sources = asList(s.data.photos)
        .map((p) => (typeof p === "string" ? p : p?.image || p?.src))
        .filter(Boolean);

      const photos = (
        await Promise.all(
          sources.map((src, i) =>
            processImage(src, {
              alt: `${s.title}, фото ${i + 1}`,
              caption: captions.get(mediaKey(src)) || "",
            })
          )
        )
      ).filter(Boolean);

      const videos = await loadVideos(s.data.videos, s.title);

      if (!photos.length && !videos.length) {
        warn(`Серія «${s.title}» без фото, на сайті її не буде.`);
        return null;
      }

      let cover = photos[0] || null;
      if (str(s.data.cover)) {
        cover = (await processImage(s.data.cover, { alt: s.title })) || cover;
      }

      return {
        title: s.title,
        customSlug: str(s.data.slug).toLowerCase(),
        year: str(s.data.year),
        place: str(s.data.place),
        category: str(s.data.category),
        html: await render(s.body),
        photos,
        videos,
        cover,
      };
    })
  );

  const series = prepared.filter(Boolean);
  const used = new Set();
  series.forEach((s, i) => {
    s.num = i + 1;
    s.numStr = pad(i + 1);
    let slug = /^[a-z0-9-]+$/.test(s.customSlug) ? s.customSlug : slugify(s.title);
    if (!slug) slug = `seriia-${s.numStr}`;
    let unique = slug;
    let k = 2;
    while (used.has(unique)) unique = `${slug}-${k++}`;
    used.add(unique);
    s.slug = unique;
    s.url = `/portfolio/${unique}/`;
    s.metaLine = [s.year, s.place, s.category].filter(Boolean).join(" · ");
    delete s.customSlug;
  });
  series.forEach((s, i) => {
    const link = (x) => (x ? { title: x.title, url: x.url, numStr: x.numStr } : null);
    s.prev = link(series[i - 1]);
    s.next = link(series[i + 1]);
  });
  return series;
}

// Резюме: усі поля необов'язкові, порожні розділи просто не показуються.
function loadResume() {
  const r = readYaml(path.join(CONTENT, "resume.yml"));
  const list = (v) => asList(v).map(str).filter(Boolean);
  return {
    tagline: str(r.tagline),
    rolesTitle: str(r.roles_title),
    roles: list(r.roles),
    location: str(r.location),
    education: asList(r.education)
      .filter((e) => e && typeof e === "object")
      .map((e) => ({ years: str(e.years), place: str(e.place), text: str(e.text) }))
      .filter((e) => e.place || e.text),
    experience: asList(r.experience)
      .filter((e) => e && typeof e === "object")
      .map((e) => ({ year: str(e.year), title: str(e.title), items: list(e.items) }))
      .filter((e) => e.title || e.items.length),
    skills: list(r.skills),
  };
}

async function loadHome(series) {
  const home = readYaml(path.join(CONTENT, "home.yml"));
  const where = new Map();
  for (const s of series) {
    for (const p of s.photos) if (!where.has(p.key)) where.set(p.key, { s, p });
  }
  const short = (s) => ({ title: s.title, url: s.url, numStr: s.numStr, year: s.year });

  const picked = [];
  for (const src of asList(home.photos)) {
    const value = typeof src === "string" ? src : src?.image;
    const found = where.get(mediaKey(value));
    if (found) {
      picked.push({ photo: found.p, series: short(found.s) });
    } else {
      const meta = await processImage(value, { alt: "" });
      if (meta) picked.push({ photo: meta, series: null });
    }
  }
  if (picked.length) return picked;
  // Якщо на головній нічого не вибрано, показуємо обкладинки серій.
  return series.filter((s) => s.cover).map((s) => ({ photo: s.cover, series: short(s) }));
}

export default async function () {
  const settings = { ...DEFAULT_SETTINGS, ...readYaml(path.join(CONTENT, "settings.yml")) };
  settings.instagram = str(settings.instagram).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
  settings.shoot_types = asList(settings.shoot_types).map(str).filter(Boolean);
  settings.web3forms_key = str(settings.web3forms_key);
  settings.telegram = str(settings.telegram).replace(/^@/, "").replace(/^https?:\/\/(www\.)?t\.me\//, "").replace(/\/.*$/, "");

  const series = await loadSeries();
  const home = await loadHome(series);

  const aboutFile = readMd(path.join(CONTENT, "about.md"));
  const about = {
    photo: str(aboutFile.data.photo) ? await processImage(aboutFile.data.photo, { alt: settings.name }) : null,
    html: await render(aboutFile.body),
    backstageTitle: str(aboutFile.data.backstage_title) || "Я за роботою",
    backstageVideos: await loadVideos(aboutFile.data.backstage_video, "Бекстейдж"),
    backstagePhotos: await loadPhotos(aboutFile.data.backstage_photos, `${settings.name} за роботою`),
  };
  const resume = loadResume();
  const reviews = asList(readYaml(path.join(CONTENT, "reviews.yml")).reviews)
    .filter((r) => r && typeof r === "object" && str(r.text))
    .map((r) => ({ text: str(r.text), name: str(r.name), what: str(r.what) }));
  const bookingFile = readMd(path.join(CONTENT, "booking.md"));
  const booking = { html: await render(bookingFile.body) };

  const url = str(process.env.SITE_URL).replace(/\/+$/, "");
  // прев'ю посилання: фото Софії зі сторінки «Про мене», інакше перше вибране фото
  const ogSource = about.photo || home[0]?.photo || series.find((x) => x.cover)?.cover;
  const ogPath = ogSource ? await processOg(ogSource) : null;

  // Широкі кадри для «екрана» вгорі головної: спершу з вибраних фото, потім обкладинки.
  const heroFrames = [...home.map((h) => h.photo), ...series.map((x) => x.cover)]
    .filter((p, i, all) => p && p.ratio > 1.3 && all.findIndex((q) => q && q.key === p.key) === i)
    .slice(0, 6)
    .map((photo) => ({ photo }));

  const categories = [...new Set(series.map((s) => s.category).filter(Boolean))];

  return {
    settings,
    series,
    home,
    heroFrames,
    about,
    resume,
    reviews,
    booking,
    categories,
    url,
    ogImage: url && ogPath ? url + ogPath : "",
    year: new Date().getFullYear(),
    build: Date.now().toString(36),
  };
}
