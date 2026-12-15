# Cedar Creek Animal Hospital — concept demo

A complete veterinary clinic website with a scripted AI receptionist concept, built by
**Adyn Studio** as the proof asset for pitching independent US clinics on a
website + AI receptionist at $197/month.

Everything here is static: no build step, no framework, no external requests.

```
index.html               the site (one page, English, US market)
styles.css               all styles, including the widget
app.js                   widget logic: receptionist engine, booking flow, motion
photos/                  three images, AI-generated for this demo
fonts/                   self-hosted Fraunces + Inter (woff2)
index.standalone.html    same site with CSS, JS, fonts and photos inlined (~2.4 MB)
```

Open `index.html` in a browser. Append `?demo=chat` to open the widget mid-conversation
and `?demo=booked` to run the full booking flow and land on the captured-lead card.

---

## What is real vs. mocked

**Real, working code**

- The full site: responsive layout (390 / 768 / 1440 checked), sticky header, mobile menu,
  scroll reveals, hover states, keyboard and screen-reader basics.
- The receptionist widget: intent matching, slot filling, emergency triage, appointment
  slot proposal, lead capture (pet name, species, reason, slot, phone, owner), and a
  summary card at the end of the booking flow.
- The booking conversation genuinely collects and validates a phone number, and refuses
  to finish without one.

**Mocked, and clearly labelled in the page**

- **The clinic.** Cedar Creek Animal Hospital, its address, staff, hours, reviews and
  prices are fictional. The footer says so, and a "Concept demo · Adyn Studio" badge
  sits on every screen. Reviews carry a "sample reviews, shown for layout" caption.
- **The receptionist's answers.** The widget is a deterministic scripted engine, not a
  language model: keyword intents plus a small state machine. It reads like a good
  receptionist for the questions it knows, and falls back to "call us" for anything else.
  It never claims to be human.
- **Availability.** The four slots are hard-coded. Nothing is checked against a calendar.
- **Lead delivery.** The summary card says the team will text a confirmation. Nothing is
  sent anywhere. The widget footer says "Demo mode · nothing is sent to a real clinic".
- **Phone numbers.** All numbers use the 555-01xx range reserved for fiction.
- **Photography.** The three images are AI-generated for this demo, not stock photos of a
  real clinic. They are good enough for a pitch; a paying client's site should use the
  client's own photos.

---

## Deploying this for a paying client

**1. Hosting and domain (about 30 minutes)**
Drag `index.standalone.html` (or the folder) onto Vercel or Netlify — free tier, HTTPS,
custom domain. Or put the folder on any static host. No server needed for the site itself.

**2. Content**
Swap the clinic name, address, phone, hours, services, prices and photos for the client's
real ones. Every one of those lives in `index.html` and in the `CLINIC` object at the top of
`app.js`, so a rebrand is a find-and-replace, not a rebuild.

**3. The bot's brain (the part that makes it worth $197/month)**
Replace the scripted engine with a real model call. The seam is `handle()` in `app.js`:
it takes the visitor's text and returns a reply. Point that at a serverless function that
calls Gemini (Google AI Studio has a free tier) or OpenAI with:

- a system prompt built from the clinic's services, hours, prices and policies;
- a tool/function for "check availability" against their calendar;
- a tool for "book slot" and one for "take a message / escalate to staff".

Keep the emergency rule as a hard-coded keyword gate in front of the model. It must never
depend on the model noticing.

Two cost notes worth telling the client: the free Gemini tier can train on the data and has
rate limits, so a clinic handling real clients should be on a paid key (typically $5–20/month
per clinic at this volume); and PHI-adjacent chat logs should stay in the clinic's own
account, not a shared one.

**4. Booking and lead delivery**
- Simplest: the bot writes the request to the clinic's inbox (email or SMS) and a human
  confirms. This is what the demo mimics, and it is honestly enough to sell.
- Better: connect the clinic's practice-management system (ezyVet, Covetrus, Vetspire,
  Shepherd) if it has an API, or Google Calendar plus a confirmation text.
- Keep a transcript of every conversation and show it in the clinic's dashboard. That is
  the proof the clinic is getting value.

**5. Before going live for a client**
- Replace the concept badge and the demo-mode footer line.
- Real photos of the clinic, staff and patients.
- Privacy policy and a consent line on the chat ("we'll text you to confirm").
- Test the emergency path with the clinic's real after-hours instructions.
- Set the phone numbers, and make sure the emergency numbers are the real ones.

---

## Why it is built this way

The demo has to survive a practice owner looking at it on a phone between appointments.
So: one confident hero, real photography, restrained motion (small reveals, hover lifts,
a header that tightens on scroll), and no effects that make the page feel like a template.
Typography is Fraunces for display and Inter for text, both self-hosted so nothing blocks
on a font CDN. Everything else is plain HTML, CSS and about 600 lines of JavaScript.
