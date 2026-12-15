/* ============================================================
   Cedar Creek Animal Hospital — AI receptionist (concept demo)
   Adyn Studio

   This widget is a self-contained, scripted receptionist engine:
   intent matching + slot filling, no network calls. In production
   the same interface is wired to an LLM with the clinic's FAQ,
   services and live calendar. See README.md.
   ============================================================ */
(function () {
  "use strict";

  var CLINIC = {
    name: "Cedar Creek Animal Hospital",
    phone: "(208) 555-0142",
    phoneRaw: "+12085550142",
    erName: "Blue Ridge 24-Hour Emergency",
    erPhone: "(208) 555-0199",
    address: "1420 Willow Lane, Boise, Idaho 83702",
    hours: {
      weekday: "Monday to Friday, 7:30 am to 7:00 pm",
      sat: "Saturday, 8:00 am to 5:00 pm",
      sun: "Sunday, 9:00 am to 3:00 pm"
    }
  };

  /* ---------------- slots ---------------- */
  var SLOTS = [
    { id: "t1", label: "Today · 3:40 pm", when: "today at 3:40 pm", doc: "Dr. Ellison" },
    { id: "t2", label: "Today · 5:10 pm", when: "today at 5:10 pm", doc: "Dr. Raman" },
    { id: "t3", label: "Tomorrow · 9:20 am", when: "tomorrow at 9:20 am", doc: "Dr. Marsh" },
    { id: "t4", label: "Tomorrow · 2:40 pm", when: "tomorrow at 2:40 pm", doc: "Dr. Ellison" }
  ];

  var state = {
    open: false,
    greeted: false,
    busy: false,
    pending: null,      // what we're waiting for
    lead: {},           // collected fields
    lastIntent: null,
    fast: false         // used by the screenshot script
  };

  var el = {
    chat: document.getElementById("chat"),
    body: document.getElementById("chatBody"),
    chips: document.getElementById("chatChips"),
    form: document.getElementById("chatForm"),
    input: document.getElementById("chatInput"),
    launcher: document.getElementById("launcher"),
    close: document.getElementById("chatClose")
  };

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function now() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    var ap = h >= 12 ? "pm" : "am";
    h = h % 12; if (h === 0) h = 12;
    return h + ":" + (m < 10 ? "0" + m : m) + " " + ap;
  }
  function scrollDown() {
    requestAnimationFrame(function () {
      el.body.scrollTop = el.body.scrollHeight + 400;
    });
  }
  function delayFor(text) {
    if (state.fast) return 220;
    return Math.min(1400, 420 + text.length * 9);
  }

  /* ---------------- rendering ---------------- */
  function addMsg(role, html, opts) {
    opts = opts || {};
    var wrap = document.createElement("div");
    wrap.className = "msg" + (role === "me" ? " msg--me" : "");
    if (role !== "me") {
      var av = document.createElement("span");
      av.className = "msg__av";
      av.textContent = "B";
      wrap.appendChild(av);
    }
    var b = document.createElement("div");
    b.className = "msg__b";
    b.innerHTML = html + '<div class="msg__time">' + (opts.time || now()) + "</div>";
    wrap.appendChild(b);
    el.body.appendChild(wrap);
    scrollDown();
    return wrap;
  }

  function addTyping() {
    var wrap = document.createElement("div");
    wrap.className = "msg";
    wrap.id = "typingRow";
    wrap.innerHTML = '<span class="msg__av">B</span><div class="typing"><i></i><i></i><i></i></div>';
    el.body.appendChild(wrap);
    scrollDown();
    return wrap;
  }
  function removeTyping() {
    var t = document.getElementById("typingRow");
    if (t) t.remove();
  }

  function setChips(chips) {
    el.chips.innerHTML = "";
    (chips || []).forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (c.hot ? " chip--hot" : "");
      b.textContent = c.label;
      b.addEventListener("click", function () {
        userSay(c.send || c.label);
      });
      el.chips.appendChild(b);
    });
  }

  /* ---------------- conversation ---------------- */
  function userSay(text) {
    if (state.busy) return;
    text = String(text).trim();
    if (!text) return;
    el.input.value = "";
    addMsg("me", esc(text));
    handle(text);
  }

  function botSay(html, chips, extraDelay) {
    state.busy = true;
    setChips([]);
    addTyping();
    var wait = (extraDelay == null ? delayFor(stripTags(html)) : extraDelay);
    setTimeout(function () {
      removeTyping();
      addMsg("bot", html);
      setChips(chips || []);
      state.busy = false;
    }, wait);
  }
  function stripTags(h) {
    return String(h).replace(/<[^>]+>/g, " ");
  }

  /* ---------------- intent detection ---------------- */
  var RX = {
    emergency: /\b(emergency|bleeding|blood|seizure|seizing|poison|poisoned|toxic|ate chocolate|xylitol|antifreeze|lily|grapes|raisin|bloat|swollen belly|distend|can'?t breathe|difficult breathing|labou?red breathing|hit by (a )?car|collapsed|collapse|unconscious|pale gums|heat ?stroke|not eating for days|straining to (pee|urinate)|blocked|broken leg|open wound|vomit(ing)? blood)\b/i,
    book: /\b(book|booking|appointment|schedule|reserve|availability|available|opening|slot|see (the|a) (vet|doctor)|come in|walk[- ]?in|fit (me|him|her) in|check ?up)\b/i,
    hours: /\b(hours|open|opening|close|closing|closed|what time|weekend|saturday|sunday|monday|holiday|tonight|late)\b/i,
    location: /\b(where|address|located|location|directions|parking|park|map|how do i get)\b/i,
    price: /\b(price|prices|pricing|cost|costs|how much|fee|fees|estimate|expensive|afford|charge)\b/i,
    insurance: /\b(insurance|trupanion|nationwide|healthy ?paws|fetch|carecredit|payment plan|payment|financ)\b/i,
    services: /\b(services?|what do you (do|offer)|offer|treat|do you do)\b/i,
    dental: /\b(dental|teeth|tooth|tartar|breath|cleaning)\b/i,
    spay: /\b(spay|neuter|neuter|neutering|fix him|fix her)\b/i,
    vaccines: /\b(vaccine|vaccines|vaccination|shot|shots|rabies|bordetella|distemper|lepto)\b/i,
    newpatient: /\b(new patient|first (visit|time)|records|transfer|switch vet|sign up|register)\b/i,
    groom: /\b(groom|grooming|nail|nails|bath|board|boarding|kennel|daycare)\b/i,
    thanks: /\b(thanks|thank you|thx|appreciate)\b/i,
    greet: /^(hi|hey|hello|good (morning|afternoon|evening))\b[\s!,.?]*(there|bella)?[\s!,.?]*$/i,
    symptom: /\b(limp|limping|lame|scratch|scratching|itch|itchy|vomit|vomiting|threw up|diarrhea|ear|ears|cough|coughing|sneez|sneezing|not eating|won'?t eat|off (his|her) food|lump|bump|hair loss|scoot|anal gland|eye|eyes|swell|swollen|cut|wound|tick|flea|worm|pee|peeing|urine|drinking|weight)\b/i,
    yes: /^(yes|yeah|yep|yup|sure|ok|okay|please|sounds good|that works|perfect|great)\b/i,
    no: /^(no|nope|not really|nah)\b/i,
    human: /\b(human|real person|receptionist|front desk|staff|someone|talk to someone|call me)\b/i
  };

  function has(rx, t) { return rx.test(t); }

  function detectSpecies(t) {
    if (/\b(dog|puppy|pup|lab|retriever|bulldog|terrier|shepherd|husky|poodle|beagle|dachshund|corgi|golden|mix)\b/i.test(t)) return "Dog";
    if (/\b(cat|kitten|kitty|tabby|siamese|persian|maine coon|ragdoll|bengal)\b/i.test(t)) return "Cat";
    if (/\b(rabbit|bunny|hamster|guinea|bird|parrot|reptile|tortoise)\b/i.test(t)) return "Exotic";
    return null;
  }

  function cleanName(t) {
    var s = t.replace(/^(my name is|i'?m|this is|it'?s|call me)\s+/i, "")
      .replace(/[.,!]/g, "")
      .trim();
    var words = s.split(/\s+/).slice(0, 3);
    return words.map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(" ");
  }

  function phoneFrom(t) {
    var digits = (t.match(/\d/g) || []).join("");
    if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
    if (digits.length !== 10) return null;
    return "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
  }

  /* ---------------- answers ---------------- */
  function hoursAnswer() {
    return "We're open <strong>" + CLINIC.hours.weekday + "</strong>, " +
      CLINIC.hours.sat + ", and " + CLINIC.hours.sun +
      ". Same-day urgent visits are usually available if you call before 6 pm.";
  }

  function priceAnswer(t) {
    if (has(RX.dental, t)) {
      return "A full dental cleaning at Cedar Creek runs <strong>$395 to $650</strong>, and that includes anesthesia, dental x-rays and polishing. The exact number depends on your pet's weight and how much tartar there is, and you'll see the estimate before we start.";
    }
    if (has(RX.spay, t)) {
      return "Spay and neuter is <strong>$285 to $520</strong> depending on weight, and it includes pain medication and the follow-up check.";
    }
    if (has(RX.vaccines, t)) {
      return "Core vaccines are <strong>$28 to $42 each</strong>, and the wellness exam is $65. Puppy and kitten series get a bundled price.";
    }
    return "Most visits start with a <strong>$65 wellness exam</strong>. Dental cleaning is $395 to $650, spay or neuter $285 to $520, digital x-rays $145 to $240, and a same-day urgent exam is $95. You always get a written estimate before we treat.";
  }

  function emergencyAnswer() {
    var html = '<div class="alertbox"><strong>That sounds urgent — please call us now.</strong>' +
      'Call <strong>' + CLINIC.phone + '</strong> and press 1 for the urgent line. If we are closed or the line is busy, go straight to ' +
      CLINIC.erName + ' at <strong>' + CLINIC.erPhone + '</strong>. Do not wait for an appointment.</div>';
    return { text: html, chips: [{ label: "Call " + CLINIC.phone, send: "call now" }, { label: "What counts as an emergency?", send: "what counts as an emergency" }] };
  }

  /* ---------------- booking flow ---------------- */
  function askReason() {
    state.pending = "reason";
    botSay("I can get that sorted. <strong>What's going on with your pet?</strong> A symptom, a check-up, or something else.", [
      { label: "Limping", send: "he's limping" },
      { label: "Annual check-up", send: "annual check-up" },
      { label: "Itchy skin", send: "itching and scratching" },
      { label: "Dental", send: "his teeth look bad" }
    ]);
  }

  function offerSlots(introOverride) {
    state.pending = "slot";
    var lead = state.lead;
    var intro = "Thanks — that's the kind of thing we want to see this week. ";
    if (lead.petName) {
      intro = "Got it, noted for " + esc(lead.petName) + ". ";
    }
    if (introOverride) intro = introOverride;
    botSay(intro + "Here's what's open with a vet:", SLOTS.map(function (s) {
      return { label: s.label, send: s.label };
    }));
  }

  function askPetName() {
    state.pending = "petname";
    botSay("Perfect, I've noted <strong>" + esc(state.lead.slot) + "</strong> with " + esc(state.lead.doc) +
      ". <strong>What's your pet's name?</strong>", [
      { label: "It's for a cat", send: "it's for my cat" },
      { label: "It's for a dog", send: "it's for my dog" }
    ]);
  }

  function askPhone() {
    state.pending = "phone";
    botSay("Got it — " + esc(state.lead.petName) + ". <strong>What's the best mobile number</strong> for the visit?", [
      { label: "Use the number on file", send: "the number on file" },
      { label: "Call me instead", send: "please call me" }
    ]);
  }

  function askOwnerName() {
    state.pending = "ownername";
    botSay("Thanks. And <strong>who should I put the visit under?</strong>", [
      { label: "Skip", send: "skip" }
    ]);
  }

  function confirmBooking() {
    state.pending = null;
    var l = state.lead;
    var rows = "";
    function row(k, v) { if (v) rows += "<dt>" + k + "</dt><dd>" + esc(v) + "</dd>"; }
    row("Pet", (l.petName || "—") + (l.species ? " · " + l.species : ""));
    row("Reason", l.reason || "—");
    row("When", l.slot || "—");
    row("Vet", l.doc || "—");
    row("Phone", l.phone || "—");
    row("Owner", l.owner || "—");

    var html = '<div class="summary"><div class="summary__t">' +
      '<svg viewBox="0 0 24 24" fill="none"><path d="M20 6 9 17l-5-5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      'Visit requested</div><dl>' + rows + '</dl>' +
      '<div class="summary__note">Demo only: this slot is not held and no text has been sent. In a live clinic, this is where Bella would hold the slot and the team would text a confirmation.</div></div>';

    botSay(html + "<br>Anything else I can help with before you come in?", [
      { label: "What should I bring?", send: "what should i bring" },
      { label: "Where do I park?", send: "parking" },
      { label: "That's all, thanks", send: "thanks that's all" }
    ]);
  }

  /* ---------------- main handler ---------------- */
  function handle(raw) {
    var t = raw.trim();
    var low = t.toLowerCase();
    var lead = state.lead;

    /* Emergency always wins, even mid-booking. */
    if (has(RX.emergency, low) && !/what counts as an? emergency/i.test(low)) {
      var e = emergencyAnswer();
      botSay(e.text, e.chips);
      return;
    }
    if (/what counts as an? emergency/i.test(low)) {
      botSay("Anything with breathing, a distended belly, uncontrolled bleeding, a seizure lasting more than two minutes, a suspected poisoning, a blocked tom cat, or a pet that cannot stand. Call us first — we would rather see you for nothing than have you wait.", [
        { label: "Call the clinic", send: "call now" }
      ]);
      return;
    }
    if (/^(call now|call the clinic)$/i.test(low)) {
      botSay("Calling is the right move: <strong>" + CLINIC.phone + "</strong>. If it is after hours, " + CLINIC.erName + " at " + CLINIC.erPhone + " is open all night.");
      return;
    }

    /* Mid-booking answers first, so a name like "Bella" isn't read as an intent. */
    if (state.pending === "reason") {
      lead.reason = t;
      var sp = detectSpecies(t);
      if (sp) lead.species = sp;
      if (!lead.petName && /\b(named|his name is|her name is|called)\b/i.test(t)) {
        var m = t.match(/\b(?:named|called|name is)\s+([A-Za-z]{2,15})/i);
        if (m) lead.petName = cleanName(m[1]);
      }
      offerSlots();
      return;
    }
    if (state.pending === "slot") {
      var picked = SLOTS.filter(function (s) { return low.indexOf(s.label.split("·")[0].trim().toLowerCase()) > -1; })[0];
      if (!picked) {
        picked = SLOTS.filter(function (s) { return low.indexOf(s.label.split("·")[1].trim().toLowerCase()) > -1; })[0];
      }
      if (!picked) {
        var n = low.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
        if (n) {
          picked = SLOTS.filter(function (s) { return s.label.toLowerCase().indexOf(n[1] + (n[2] ? ":" + n[2] : "") + " " + n[3]) > -1; })[0];
        }
      }
      if (!picked) {
        if (has(RX.yes, low) || /any|whatever|first|earliest|soonest/i.test(low)) picked = SLOTS[0];
      }
      if (!picked) {
        botSay("I can do any of these with a vet:", SLOTS.map(function (s) { return { label: s.label, send: s.label }; }));
        return;
      }
      lead.slot = picked.when;
      lead.doc = picked.doc;
      askPetName();
      return;
    }
    if (state.pending === "petname") {
      var sp2 = detectSpecies(t);
      if (sp2 && /^(it'?s for (my|a) )?(dog|cat|kitten|puppy)/i.test(t)) {
        lead.species = sp2;
        askPetName();
        return;
      }
      if (/\d/.test(t) || /^(yes|no|yeah|yep|ok|okay|sure)\b/i.test(t)) {
        botSay("Just the name is fine — what should I call them?");
        return;
      }
      lead.petName = cleanName(t.split(/[,.]/)[0]);
      if (sp2) lead.species = sp2;
      askPhone();
      return;
    }
    if (state.pending === "phone") {
      if (/number on file/i.test(low)) {
        lead.phone = "(208) 555-0142";
        askOwnerName();
        return;
      }
      var ph = phoneFrom(t);
      if (!ph) {
        botSay("That doesn't look like a full number — could you send it as <strong>208 555 0142</strong>?");
        return;
      }
      lead.phone = ph;
      askOwnerName();
      return;
    }
    if (state.pending === "ownername") {
      lead.owner = /^skip$/i.test(low) ? null : cleanName(t);
      confirmBooking();
      return;
    }

    /* Standalone intents */
    if (has(RX.human, low) && !has(RX.book, low)) {
      botSay("Of course. Call <strong>" + CLINIC.phone + "</strong> and you'll get a person — the front desk answers from 7:30 am. Or leave your number here and the team will call you back.", [
        { label: "Book online instead", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.symptom, low) && !lead.reason) {
      lead.reason = t;
      var sps = detectSpecies(low);
      if (sps) lead.species = sps;
      var triage = "That's something our vets see every week. ";
      if (/limp|lame/i.test(low)) triage = "A limp that's getting worse is worth a look within a day, especially if he's not putting weight on it. ";
      else if (/vomit|threw up|diarrhea/i.test(low)) triage = "If it's repeated, or he can't keep water down, we'd rather see him today than tomorrow. ";
      else if (/itch|scratch|skin|ear|eyes/i.test(low)) triage = "Skin and ears are the most common thing we treat, and most cases are sorted in one visit. ";
      else if (/not eating|won'?t eat/i.test(low)) triage = "A day off food is common, two days is not — let's get him looked at. ";
      offerSlots(triage);
      return;
    }
    if (has(RX.book, low)) {
      var sp3 = detectSpecies(low);
      if (sp3) lead.species = sp3;
      if (lead.reason) { offerSlots(); return; }
      askReason();
      return;
    }
    if (has(RX.price, low)) {
      botSay(priceAnswer(low), [
        { label: "Book a visit", send: "book an appointment" },
        { label: "Do you take insurance?", send: "insurance" }
      ]);
      return;
    }
    if (has(RX.hours, low) && !has(RX.book, low)) {
      var extra = "";
      if (/sunday/i.test(low)) extra = " Sundays are short and fill fast, so I'd book ahead.";
      if (/saturday/i.test(low)) extra = " Saturday mornings go first, so tell me if you want one.";
      botSay(hoursAnswer() + extra, [
        { label: "Book a visit", send: "book an appointment" },
        { label: "Where are you?", send: "where are you located" }
      ]);
      return;
    }
    if (has(RX.location, low)) {
      botSay("We're at <strong>" + CLINIC.address + "</strong> — two minutes off the Connector, with free parking right at the door and a separate quieter entrance for cats.", [
        { label: "Book a visit", send: "book an appointment" },
        { label: "What are your hours?", send: "hours" }
      ]);
      return;
    }
    if (has(RX.insurance, low)) {
      botSay("Yes — we file claims for Trupanion, Nationwide, Healthy Paws and Fetch directly, so you usually don't pay the full amount up front. We also take CareCredit for anything over $200.", [
        { label: "Book a visit", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.newpatient, low)) {
      botSay("New patients are easy: book any slot, and if you send vaccine records ahead (or the name of your last clinic) we'll request them for you. First visits are 45 minutes so there's time for every question.", [
        { label: "Book my first visit", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.dental, low) && !has(RX.price, low)) {
      botSay("Dentistry is one of the things we do best. A cleaning is <strong>$395 to $650</strong> with dental x-rays and anesthesia included, and Dr. Marsh does the dental work himself. Most dogs and cats need one every 12 to 18 months.", [
        { label: "Book a dental", send: "book an appointment" },
        { label: "How much is it?", send: "how much is a dental cleaning" }
      ]);
      return;
    }
    if (has(RX.vaccines, low) && !has(RX.price, low)) {
      botSay("Core vaccines are <strong>$28 to $42 each</strong>, and we'll tell you exactly which ones your pet is due for. Bring any records you have and we'll fill the gaps.", [
        { label: "Book a vaccine visit", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.spay, low) && !has(RX.price, low)) {
      botSay("Spay and neuter is <strong>$285 to $520</strong> by weight, with pain medication and the follow-up included. Usually we book two to three weeks out.", [
        { label: "Book a consult", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.groom, low)) {
      botSay("We don't groom or board here — we're a medical hospital only. Nail trims ($18) we can do during a visit. For grooming, Paws & Polish on State Street is who we send people to.", [
        { label: "Book a visit", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.services, low)) {
      botSay("We're a full-service hospital: wellness exams, vaccines, dentistry, spay and neuter, soft-tissue surgery, digital x-ray and ultrasound, an in-house lab, and same-day urgent care. All under one roof, with one medical record.", [
        { label: "See prices", send: "prices" },
        { label: "Book a visit", send: "book an appointment" }
      ]);
      return;
    }
    if (/what should i bring/i.test(low)) {
      botSay("Bring any vaccine records (a photo is fine), any medication in its original box, and a list of questions. If your pet gets nervous in the car, come 10 minutes early and we'll let you wait in the quiet room.", [
        { label: "Parking?", send: "parking" }
      ]);
      return;
    }
    if (/parking/i.test(low)) {
      botSay("Free parking in the lot at the door, plus four spots reserved for nervous pets right by the cat entrance on the north side.", []);
      return;
    }
    if (has(RX.thanks, low)) {
      botSay("Anytime. I'm here all night if something comes up. In a live clinic, the team would read this conversation in the morning.", [
        { label: "Book a visit", send: "book an appointment" }
      ]);
      return;
    }
    if (has(RX.greet, low)) {
      botSay("Hi! I'm Bella, the virtual receptionist at " + CLINIC.name + ". I can help with hours, prices, services, or starting a visit request.", [
        { label: "Book a visit", send: "book an appointment" },
        { label: "Prices", send: "how much does a visit cost" },
        { label: "Hours", send: "what are your hours" }
      ]);
      return;
    }

    /* Fallback: keep it useful, not apologetic. */
    botSay("I can help with hours, prices, services, directions or booking a visit. If your question is medical and it's urgent, call <strong>" + CLINIC.phone + "</strong> and press 1.", [
      { label: "Book a visit", send: "book an appointment" },
      { label: "Prices", send: "how much does a visit cost" },
      { label: "Hours", send: "what are your hours" }
    ]);
  }

  /* ---------------- open / close ---------------- */
  function openChat() {
    if (state.open) return;
    state.open = true;
    el.chat.setAttribute("data-open", "true");
    el.chat.setAttribute("aria-hidden", "false");
    document.body.classList.add("chat-open");
    if (!state.greeted) {
      state.greeted = true;
      setTimeout(function () {
        addTyping();
        setTimeout(function () {
          removeTyping();
          addMsg("bot", "Hi! I'm <strong>Bella</strong>, Cedar Creek's receptionist. I can answer questions about hours, prices and services, and start a visit request. This is a demo, so nothing is booked or sent. What's going on with your pet?");
          setChips([
            { label: "Book a visit", send: "book an appointment" },
            { label: "Hours & location", send: "what are your hours" },
            { label: "Prices", send: "how much does a visit cost" },
            { label: "Emergency?", send: "emergency", hot: true }
          ]);
        }, state.fast ? 200 : 650);
      }, state.fast ? 120 : 380);
    }
    setTimeout(function () { if (window.innerWidth > 760) el.input.focus(); }, 240);
  }

  function closeChat() {
    state.open = false;
    el.chat.setAttribute("data-open", "false");
    el.chat.setAttribute("aria-hidden", "true");
    document.body.classList.remove("chat-open");
  }

  /* ---------------- wiring ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-open-chat]"), function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      openChat();
    });
  });
  if (el.close) el.close.addEventListener("click", closeChat);
  if (el.form) {
    el.form.addEventListener("submit", function (e) {
      e.preventDefault();
      userSay(el.input.value);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.open) closeChat();
  });

  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", open ? "false" : "true");
      burger.setAttribute("aria-expanded", open ? "false" : "true");
    });
    nav.addEventListener("click", function () { nav.setAttribute("data-open", "false"); });
  }

  /* ---------------- demo scripting (screenshots) ---------------- */
  var demo = {
    open: openChat,
    fast: function () { state.fast = true; },
    send: userSay,
    /* Runs a short, realistic conversation and stops with the widget
       asking for the pet's name, so a screenshot shows a live thread. */
    script: function () {
      state.fast = true;
      openChat();
      run(["Hi, my dog has been limping since yesterday and it's getting worse"]);
    },
    /* Full booking flow, ending on the captured-lead summary card. */
    booked: function () {
      state.fast = true;
      openChat();
      run(["Hi, my dog has been limping since yesterday and it's getting worse",
           "3:40 pm works",
           "Milo, he's a four year old lab mix",
           "208 555 0134",
           "Dana Whitfield"]);
    }
  };

  function run(steps) {
    var i = 0;
    function next() {
      if (i >= steps.length) return;
      userSay(steps[i++]);
      setTimeout(next, 1500);
    }
    setTimeout(next, 1600);
  }

  window.AdynDemo = demo;

  if (/[?&]demo=booked/.test(location.search)) {
    setTimeout(function () { demo.booked(); }, 250);
  } else if (/[?&]demo=chat/.test(location.search)) {
    setTimeout(function () { demo.script(); }, 250);
  }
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
