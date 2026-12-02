// Надсилання заявки через Web3Forms без перезавантаження сторінки.
// Якщо JavaScript вимкнено, форма надішлеться звичайним способом
// і людина потрапить на сторінку «Дякую».
(function () {
  "use strict";
  var form = document.querySelector("form.form");
  if (!form || !window.fetch) return;

  var status = form.querySelector(".form__status");
  var button = form.querySelector('button[type="submit"]');
  var done = document.querySelector(".form-done");
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function say(text, isError) {
    status.textContent = text;
    status.classList.toggle("is-error", !!isError);
  }

  function finish() {
    form.hidden = true;
    done.hidden = false;
    done.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    // бот поставив галочку в прихованому полі: робимо вигляд, що все гаразд
    if (form.botcheck && form.botcheck.checked) { finish(); return; }

    var data = new FormData(form);
    data.delete("redirect");
    data.delete("botcheck");

    if (form.getAttribute("data-captcha") === "on" && form.querySelector(".h-captcha")) {
      var token = data.get("h-captcha-response");
      if (!token) { say("Будь ласка, позначте «Я не робот».", true); return; }
    }

    var name = String(data.get("Ім'я") || "").trim();
    var contact = String(data.get("Контакт") || "").trim();
    data.set("subject", "Нова заявка з сайту" + (name ? ": " + name : ""));
    // якщо контакт — це email, на лист можна буде просто натиснути «Відповісти»
    if (EMAIL.test(contact)) data.set("replyto", contact);

    var payload = {};
    data.forEach(function (value, key) { payload[key] = value; });

    button.disabled = true;
    say("Надсилаю…");

    fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (res.ok && json.success) {
            form.reset();
            say("");
            finish();
          } else {
            throw new Error((json.body && json.body.message) || json.message || res.status);
          }
        });
      })
      .catch(function (err) {
        if (window.console) console.warn("Форма:", err);
        say("Не вдалося надіслати. Спробуйте ще раз або напишіть мені в Instagram.", true);
      })
      .then(function () {
        button.disabled = false;
        if (window.hcaptcha && typeof window.hcaptcha.reset === "function") {
          try { window.hcaptcha.reset(); } catch (_) { /* нічого */ }
        }
      });
  });
})();
