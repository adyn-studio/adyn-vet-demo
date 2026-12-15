/* ============================================================
   Cedar Creek Animal Hospital - concept demo
   Adyn Studio

   Two things live here:

   1. The visit request form. It posts to a form endpoint (no
      server of ours), and on success swaps the form for a
      confirmation that says where the request actually went.
   2. The page motion: scroll reveals, sticky header, gentle
      hero parallax.

   There is no chat on this site. The receptionist is a written
   concept in the page copy, not a widget.
   ============================================================ */
(function () {
  "use strict";

  var form = document.getElementById("requestForm");
  if (!form) return;

  var fields = document.getElementById("requestFields");
  var done = document.getElementById("requestDone");
  var status = document.getElementById("requestStatus");
  var list = document.getElementById("requestDoneList");
  var button = form.querySelector('button[type="submit"]');
  var day = document.getElementById("rf-day");

  function isoLocal(d) {
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }

  /* Preferred day: nothing in the past, and a sensible default. */
  if (day) {
    var today = new Date();
    var soon = new Date();
    soon.setDate(soon.getDate() + 1);
    day.min = isoLocal(today);
    if (!day.value) day.value = isoLocal(soon);
  }

  function row(key, value) {
    value = (value == null ? "" : String(value)).trim();
    if (!value) return;
    var dt = document.createElement("dt");
    var dd = document.createElement("dd");
    dt.textContent = key;
    dd.textContent = value;
    list.appendChild(dt);
    list.appendChild(dd);
  }

  function readableDay(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!m) return value;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric", year: "numeric"
    });
  }

  function showDone(data) {
    var pet = String(data.get("pet") || "").trim();
    var who = String(data.get("name") || "").trim();
    row("Name", who && pet ? who + " (" + pet + ")" : who || pet);
    row("Phone", data.get("phone"));
    row("Email", data.get("email"));
    row("Needed", data.get("need"));
    row("Preferred day", readableDay(data.get("preferred_day")));
    fields.hidden = true;
    done.hidden = false;
    var h = done.querySelector("h3");
    if (h) h.focus();
    done.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function fail(message) {
    button.disabled = false;
    button.textContent = "Send request";
    status.className = "reqform__status is-error";
    status.innerHTML = message;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.textContent = "";
    status.className = "reqform__status";
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    var data = new FormData(form);
    button.disabled = true;
    button.textContent = "Sending...";

    fetch(form.action, {
      method: "POST",
      body: data,
      headers: { Accept: "application/json" }
    }).then(function (res) {
      return res.json().catch(function () { return null; });
    }).then(function (json) {
      if (!json || json.success !== true) {
        throw new Error((json && json.message) || "not accepted");
      }
      showDone(data);
    }).catch(function () {
      fail('That did not send. Try once more, or email ' +
        '<a href="mailto:adyn.studio@gmail.com">adyn.studio@gmail.com</a> and it will still reach us.');
    });
  });
})();

/* ---------- motion: reveal, sticky header, gentle hero parallax ---------- */
(function () {
  var els = [].slice.call(document.querySelectorAll(".rv"));
  if (!("IntersectionObserver" in window)) {
    els.forEach(function (e) { e.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    els.forEach(function (e) { io.observe(e); });
    setTimeout(function () { els.forEach(function (e) { e.classList.add("in"); }); }, 1400);
  }

  var hdr = document.querySelector(".hdr");
  var fig = document.querySelector(".hero__fig img");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || 0;
      if (hdr) hdr.classList.toggle("is-stuck", y > 24);
      if (fig && y < 900) fig.style.transform = "translateY(" + (-y * 0.035).toFixed(1) + "px) scale(1.02)";
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

/* ---------- Bella: the live assistant ----------
   The page is static, so the model key cannot live here. This talks to a
   small server-side proxy that holds the key; the browser only ever sees
   that proxy's URL. See README.md. */
(function () {
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbw7aiWplE7m9jpU2Z-2Uc0oKlFeKbecb2xsTJtbkJv4edDoLNmadQgiSmUakFr0EBZo4w/exec";

  var root = document.getElementById("chat");
  var panel = document.getElementById("chatPanel");
  var openBtn = document.getElementById("chatOpen");
  var closeBtn = document.getElementById("chatClose");
  var log = document.getElementById("chatLog");
  var form = document.getElementById("chatForm");
  var input = document.getElementById("chatInput");
  var sendBtn = form ? form.querySelector("button") : null;
  if (!root || !panel || !form) return;

  var history = [];
  var busy = false;
  var sid = (function () {
    try {
      var k = "cc_chat_sid", v = localStorage.getItem(k);
      if (!v) {
        v = "s" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(k, v);
      }
      return v;
    } catch (e) {
      return "s" + Math.random().toString(36).slice(2, 10);
    }
  })();

  function bubble(text, who, extra) {
    var p = document.createElement("p");
    p.className = "chat__msg chat__msg--" + who + (extra ? " " + extra : "");
    p.textContent = text;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  function open() {
    panel.hidden = false;
    openBtn.setAttribute("aria-expanded", "true");
    root.setAttribute("data-open", "true");
    setTimeout(function () { input.focus(); }, 60);
  }

  function close() {
    panel.hidden = true;
    openBtn.setAttribute("aria-expanded", "false");
    root.setAttribute("data-open", "false");
    openBtn.focus();
  }

  openBtn.addEventListener("click", function () {
    if (panel.hidden) open(); else close();
  });
  if (closeBtn) closeBtn.addEventListener("click", close);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) close();
  });
  document.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.hasAttribute && t.hasAttribute("data-chat-open")) {
        e.preventDefault();
        open();
        return;
      }
      t = t.parentNode;
    }
  });

  function fail() {
    bubble("I could not reach the assistant just now. The request form below still works, or email adyn.studio@gmail.com.", "in", "chat__msg--err");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim().slice(0, 300);
    if (!text || busy) return;
    input.value = "";
    bubble(text, "out");
    var thinking = bubble("...", "in", "chat__msg--typing");
    busy = true;
    if (sendBtn) sendBtn.disabled = true;

    /* After two seconds say what is happening, so nobody stares at dots. */
    var slowTimer = setTimeout(function () {
      thinking.textContent = "Still thinking, one moment...";
      thinking.className = "chat__msg chat__msg--in chat__msg--typing";
    }, 2000);

    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      clearTimeout(slowTimer);
      thinking.remove();
      busy = false;
      if (sendBtn) sendBtn.disabled = false;
      fail();
    }, 60000);

    fetch(ENDPOINT, {
      method: "POST",
      body: JSON.stringify({ message: text, history: history.slice(-8), sid: sid })
    }).then(function (r) {
      return r.json();
    }).then(function (data) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(slowTimer);
      thinking.remove();
      busy = false;
      if (sendBtn) sendBtn.disabled = false;
      var reply = (data && data.reply) ? String(data.reply) : "That one did not come back. Try again, or use the request form.";
      var handoff = data && data.handoff;
      bubble(reply, "in", handoff === "urgent" ? "chat__msg--urgent" : "");
      history.push({ role: "user", text: text }, { role: "model", text: reply });
      if (history.length > 16) history = history.slice(-16);
    }).catch(function () {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(slowTimer);
      thinking.remove();
      busy = false;
      if (sendBtn) sendBtn.disabled = false;
      fail();
    });
  });
})();
