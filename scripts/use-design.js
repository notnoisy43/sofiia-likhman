// Перемикає дизайн сайту на один зі збережених варіантів у папці variants/.
// Вміст (фото, тексти в src/content) не змінюється.
// Запуск: npm run design -- v1-svitlyi   (або v2-kinozal, v3-apple)
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dir = path.join(root, "variants");
const names = fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, "src")));
const name = process.argv[2];

if (!name || !names.includes(name)) {
  console.log(`Вкажіть варіант: npm run design -- <назва>\nДоступні: ${names.join(", ")}`);
  process.exit(name ? 1 : 0);
}

const from = path.join(dir, name);
// шаблони сторінок і частини оформлення
fs.rmSync(path.join(root, "src", "_includes"), { recursive: true, force: true });
fs.cpSync(path.join(from, "src", "_includes"), path.join(root, "src", "_includes"), { recursive: true });
fs.rmSync(path.join(root, "src", "assets"), { recursive: true, force: true });
fs.cpSync(path.join(from, "src", "assets"), path.join(root, "src", "assets"), { recursive: true });
// сторінки, яких у варіанті немає (наприклад, «Дякую» після форми), прибираються
for (const f of fs.readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".njk"))) {
  fs.rmSync(path.join(root, "src", f));
}
for (const f of fs.readdirSync(path.join(from, "src")).filter((f) => f.endsWith(".njk"))) {
  fs.copyFileSync(path.join(from, "src", f), path.join(root, "src", f));
}
fs.copyFileSync(path.join(from, "lib", "render.js"), path.join(root, "lib", "render.js"));
fs.copyFileSync(path.join(from, "eleventy.config.js"), path.join(root, "eleventy.config.js"));
console.log(`Дизайн «${name}» увімкнено. Перезапустіть npm start, якщо він працює.`);
