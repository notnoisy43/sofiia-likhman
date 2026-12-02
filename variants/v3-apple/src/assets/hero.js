// Кадри на головній змінюються раз на 5 секунд. Якщо в системі ввімкнено
// «зменшити рух» або вкладка неактивна, кадр стоїть.
(function () {
  "use strict";
  var screen = document.querySelector("[data-screen]");
  if (!screen) return;
  var frames = screen.querySelectorAll(".screen__frame");
  if (frames.length < 2) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var i = 0;
  setInterval(function () {
    if (document.hidden) return;
    frames[i].classList.remove("is-on");
    i = (i + 1) % frames.length;
    frames[i].classList.add("is-on");
  }, 5000);
})();
