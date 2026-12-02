// Перегляд фото на весь екран: стрілки на клавіатурі, свайп на телефоні,
// клік по лівій/правій частині екрана, Esc або свайп униз закриває.
(function () {
  "use strict";
  var links = Array.prototype.slice.call(document.querySelectorAll(".gallery a[data-lb]"));
  if (!links.length || typeof HTMLDialogElement !== "function") return;

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var items = links.map(function (a) {
    var img = a.querySelector("img");
    var webp = a.querySelector('source[type="image/webp"]');
    var cap = a.closest("figure") && a.closest("figure").querySelector(".cap-text");
    return {
      href: a.href,
      srcset: webp ? webp.getAttribute("srcset") : "",
      alt: img ? img.alt : "",
      w: img ? Number(img.getAttribute("width")) || 1 : 1,
      h: img ? Number(img.getAttribute("height")) || 1 : 1,
      caption: cap ? cap.textContent.trim() : ""
    };
  });

  var dlg = document.createElement("dialog");
  dlg.className = "lb";
  dlg.setAttribute("aria-label", "Перегляд фото");
  dlg.innerHTML =
    '<div class="lb__bar"><span class="lb__count"></span>' +
    '<button type="button" class="lb__close">Закрити</button></div>' +
    '<div class="lb__stage"><img class="lb__img" alt=""></div>' +
    '<button type="button" class="lb__nav lb__prev" aria-label="Попереднє фото"><span>←</span></button>' +
    '<button type="button" class="lb__nav lb__next" aria-label="Наступне фото"><span>→</span></button>' +
    '<p class="lb__cap"></p>';
  document.body.appendChild(dlg);

  var img = dlg.querySelector(".lb__img");
  var count = dlg.querySelector(".lb__count");
  var cap = dlg.querySelector(".lb__cap");
  var index = 0;
  var n = items.length;

  if (n < 2) {
    dlg.querySelector(".lb__prev").hidden = true;
    dlg.querySelector(".lb__next").hidden = true;
  }

  function sizesFor(it) {
    return "min(94vw, " + ((it.w / it.h) * 82).toFixed(1) + "vh)";
  }

  function preload(i) {
    var it = items[(i + n) % n];
    var p = new Image();
    p.sizes = sizesFor(it);
    if (it.srcset) p.srcset = it.srcset;
    p.src = it.href;
  }

  function show(i) {
    index = (i + n) % n;
    var it = items[index];
    img.classList.add("is-loading");
    img.onload = function () { img.classList.remove("is-loading"); };
    img.removeAttribute("srcset");
    img.width = it.w;
    img.height = it.h;
    img.sizes = sizesFor(it);
    if (it.srcset) img.srcset = it.srcset;
    img.src = it.href;
    img.alt = it.alt;
    count.textContent = pad(index + 1) + " / " + pad(n);
    cap.textContent = it.caption;
    if (n > 1) { preload(index + 1); preload(index - 1); }
  }

  function open(i) {
    show(i);
    document.documentElement.classList.add("lb-open");
    dlg.showModal();
  }

  dlg.addEventListener("close", function () {
    document.documentElement.classList.remove("lb-open");
    if (links[index]) links[index].focus({ preventScroll: true });
  });

  links.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      open(i);
    });
  });

  dlg.querySelector(".lb__close").addEventListener("click", function () { dlg.close(); });
  dlg.querySelector(".lb__prev").addEventListener("click", function () { show(index - 1); });
  dlg.querySelector(".lb__next").addEventListener("click", function () { show(index + 1); });
  img.addEventListener("click", function () { if (n > 1) show(index + 1); });

  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
  });

  var sx = 0, sy = 0, tracking = false;
  dlg.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    tracking = true;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  dlg.addEventListener("touchend", function (e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      show(index + (dx < 0 ? 1 : -1));
    } else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
      dlg.close();
    }
  }, { passive: true });
})();
