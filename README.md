# Cedar Creek Animal Hospital — concept demo

A complete veterinary clinic website, built by **Adyn Studio** as the proof asset for
pitching independent US clinics on a website build plus a monthly website plan.

Everything here is static: no build step, no framework, no bundler.

```
index.html               the site (one page, English, US market)
styles.css               all styles
app.js                   the visit request form, plus scroll reveals and header motion
photos/                  four images, AI-generated for this demo
fonts/                   self-hosted Fraunces + Inter (woff2)
```

Open `index.html` in a browser, or serve the folder with any static host.

---

## What is real vs. mocked

**Real, working code**

- The full site: responsive layout (390 / 768 / 1440 checked), sticky header, mobile menu,
  scroll reveals, hover states, keyboard and screen-reader basics.
- **The visit request form** (`#request`). It collects a name, pet name, phone, email, what
  the pet needs and a preferred day, validates them, and posts to a form endpoint
  (`https://api.web3forms.com/submit`, free tier, no server of ours). On success the visitor
  sees a confirmation naming where the request went. On failure they get an email address to
  fall back on. Without JavaScript the form still posts, to the endpoint's own thank-you page.
- Requests are delivered to **adyn.studio@gmail.com**. The access key lives in a hidden field
  in `index.html`; it is a public key, meant to be visible in client-side code.

**Mocked, and clearly labelled in the page**

- **The clinic.** Cedar Creek Animal Hospital, its address, staff, hours, prices, reviews and
  availability are fictional. The footer says so, and a "Concept demo · Adyn Studio" badge
  sits on every screen. Reviews carry a "sample reviews, written for layout only" caption.
- **The phone number.** (208) 555-0142 is in the 555-01xx range reserved for fiction. It is
  labelled "sample" everywhere it appears and is not a working line. The site sends people to
  the request form instead.
- **The AI receptionist.** It is real and it is on the page: the "Ask Bella" button opens a
  chat that answers questions about this fictional clinic from the facts in `index.html`
  (hours, services, price ranges, what to bring, urgent care). It is a concept demo, and the
  assistant says so if asked. It cannot book, and it says so: it points to the request form.
  For anything urgent it says "call a vet now" and gives no advice.

## How the assistant works

GitHub Pages is static, so the model key cannot live in the page. The page posts to a small
Google Apps Script web app deployed under **adyn.studio@gmail.com**, which holds the key in its
Script Properties (never in this repo, never in the page) and calls Gemini. The browser only
ever talks to that proxy URL.

- `app.js` — the widget, and the only place the proxy URL appears.
- Server-side: a tight system prompt built from the facts above, replies capped at one or two
  sentences, 200 output tokens, 15 answers per browser per day and 250 per day in total, so a
  stranger cannot run up the key. Nothing about a visitor is stored beyond a daily counter.
- To change the clinic facts the assistant knows, edit the prompt in the Apps Script project,
  not this repo. To point the widget at a different proxy, change `ENDPOINT` in `app.js`.
- On a paying client's site this becomes their own proxy (or their practice software's API)
  with their own key, and their own facts in the prompt.
- **Photography.** The four images are AI-generated for this demo, not stock photos of a real
  clinic. A paying client's site should use the client's own photos.

---

## Deploying this for a paying client

**1. Hosting and domain (about 30 minutes)**
Drop the folder on Vercel, Netlify or Cloudflare Pages — free tier, HTTPS, custom domain. Or
put it on any static host. No server is needed for the site itself.

**2. Content**
Swap the clinic name, address, phone, hours, services and prices for the client's real ones.
Every one of those lives in `index.html`, so a rebrand is a find-and-replace, not a rebuild.

**3. The request form**
Create a free Web3Forms access key on the **client's** email (web3forms.com, 250 submissions a
month, no card) and paste it into the `access_key` field in `index.html`. Change the
`subject` and `from_name` fields to the clinic's name. If the clinic already has practice
software with an API (ezyVet, Covetrus, Vetspire, Shepherd), point the form at that instead so
requests land on their schedule rather than in an inbox.

**4. Before going live for a client**
- Replace the concept badge, the "concept demo" eyebrow and the demo notes in the footer.
- Real photos of the clinic, staff and patients.
- The real phone number, in every place the sample number appears.
- A privacy line near the form saying what happens to the details submitted.
- Delete the receptionist section if the clinic is not buying that work.

---

## Why it is built this way

The demo has to survive a practice owner looking at it on a phone between appointments. So:
one confident hero, real photography, restrained motion (small reveals, hover lifts, a header
that tightens on scroll), and no effects that make the page feel like a template. Typography is
Fraunces for display and Inter for text, both self-hosted so nothing blocks on a font CDN.

And every control on the page does something. A demo whose buttons go nowhere reads as fake,
which is the opposite of what it is for.
