import { HtmlBasePlugin } from "@11ty/eleventy";
import { picture, gallery, pad } from "./lib/render.js";

export default function (eleventyConfig) {
  // src/content — це дані для CMS, а не сторінки
  eleventyConfig.ignores.add("src/content/**");
  eleventyConfig.addWatchTarget("./src/content/");
  eleventyConfig.addWatchTarget("./lib/");

  // правильні адреси, якщо сайт живе не в корені домену (username.github.io/repo/)
  eleventyConfig.addPlugin(HtmlBasePlugin);

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  // Відео копіюються як є (фото, навпаки, стискаються в lib/images.js)
  eleventyConfig.addPassthroughCopy({ "src/content/photos/**/*.{mp4,MP4,m4v,webm}": "photos" });

  eleventyConfig.addFilter("picture", (meta, sizes, eager) => picture(meta, { sizes, eager }));
  eleventyConfig.addFilter("gallery", (items, mode) => gallery(items, mode));
  eleventyConfig.addFilter("pad", pad);
  // 1 кадр, 3 кадри, 12 кадрів
  eleventyConfig.addFilter("plural", (n, one, few, many) => {
    const a = Math.abs(n) % 100, b = a % 10;
    const word = a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
    return `${n} ${word}`;
  });
  eleventyConfig.addFilter("startsWith", (s, prefix) => String(s || "").startsWith(prefix));
}

export const config = {
  dir: {
    input: "src",
    output: "_site",
    includes: "_includes",
    data: "_data",
  },
  // Для GitHub Pages адресу підставляє сам робочий процес (.github/workflows/deploy.yml)
  pathPrefix: process.env.PATH_PREFIX || "/",
  templateFormats: ["njk"],
  htmlTemplateEngine: "njk",
};
