// Фільтр серій за категорією на сторінці «Портфоліо».
(function () {
  "use strict";
  var buttons = document.querySelectorAll(".filter");
  var rows = document.querySelectorAll(".lineup__item");
  if (!buttons.length) return;

  Array.prototype.forEach.call(buttons, function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-filter");
      Array.prototype.forEach.call(buttons, function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      Array.prototype.forEach.call(rows, function (row) {
        row.hidden = !!value && row.getAttribute("data-category") !== value;
      });
    });
  });
})();
