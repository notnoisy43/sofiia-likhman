// Українська транслітерація (за правилами КМУ 2010) для адрес сторінок:
// «Осінь у Карпатах» -> osin-u-karpatakh
const MAP = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ж: "zh",
  з: "z", и: "y", і: "i", ї: "i", й: "i", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts",
  ч: "ch", ш: "sh", щ: "shch", ь: "", ю: "iu", я: "ia",
  // інші кириличні літери, якщо раптом трапляться
  ы: "y", э: "e", ё: "io", ъ: "",
};
const WORD_START = { є: "ye", ї: "yi", й: "y", ю: "yu", я: "ya" };

export function slugify(input) {
  const text = String(input || "")
    .toLowerCase()
    .replace(/зг/g, "zgh")
    .replace(/['’ʼ`]/g, "");
  let out = "";
  let prevIsLetter = false;
  for (const ch of text) {
    const isCyr = ch in MAP;
    if (isCyr) {
      out += !prevIsLetter && WORD_START[ch] ? WORD_START[ch] : MAP[ch];
      prevIsLetter = true;
    } else {
      out += ch;
      prevIsLetter = /[a-z0-9]/.test(ch);
    }
  }
  return out
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}
