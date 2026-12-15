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
