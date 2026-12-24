# Website_creator — complete template (Packs A + B + C + D)

Fresh code from scratch. Blank reusable template: placeholder content only,
no real business name, logo, footage, contact details or API keys anywhere.

## Pack A (foundation)

- `index.html` — homepage: thin header, looping background video area with
  overlay eyebrow/headline/subtext, four bottom buttons
  (Projects / Just Feedback / Gallery / Get in Touch), top-right menu listing
  all 11 pages. Two headers: laptop banner (round logo left + business name),
  phone either the same banner or a rectangular logo-as-header strip —
  owner chooses in Business Details. All colours, fonts and the logo come
  from `data.json`; nothing is hard-coded.
- `data.json` — business details, homepage settings, the 11-page registry
  (menu labels incl. Our Craft, Behind the Tools, Accreditations,
  "Just boring / small print" on two lines, Questions People Ask,
  Areas We Cover; renameable labels, hideable pages) and per-page SEO
  title/description/share picture with proper Google titles
  (Contact / Services / About / Terms and Privacy). Gallery YouTube fields
  ship empty.
- `core.js` — renders header, menu and homepage from `data.json`, applies
  branding as CSS variables, hides hidden pages from menu and buttons,
  sets the page title/meta from the SEO fields, and renders an admin
  Preview draft when opened with `?preview=1`.
- `admin/index.html` — opens with the token box only. After unlocking:
  time-of-day greeting and cards (title + simple explanation), one per
  page plus Business Details, SEO and Business Cards.
- `admin/core.js` — shared core: token in sessionStorage only, load
  `data.json`, merge-save only the edited slice via the GitHub Contents API
  (owner/repository from Business Details, so it works on a custom domain),
  image upload as a repository file with replace-deletes-old, Preview of
  the unsaved draft (any page, not only the homepage). Note: image uploads
  go live immediately, separately from Save; abandoning a draft does not
  undo an upload.
- `admin/business-details.html` — working slice: name, short name, tagline,
  logo upload, phone header style, colours, fonts, phone, email, address,
  company number, GitHub owner/repository. Preview + Save. Every field
  explained in plain English.
- `admin/homepage.html` — working slice: background video link, overlay
  words/size/colour/font/position, choice of the four buttons.
  Preview + Save. Every field explained.
- `.nojekyll` — so GitHub Pages serves the files as-is.

## Pack B (Projects, Just Feedback, Gallery, Get in Touch)

- `projects.html` — photos only, one photo at a time per project with
  swipe/scroll left-right carousel (plus arrow buttons and a photo counter),
  title + full story, order from admin, no date label, no videos.
- `just-feedback.html` — literally just feedback: words, who said it, their
  business, optional business logo on top. No logo means no blank box.
  No project descriptions, photos or videos.
- `gallery.html` — videos only, auto-pulled from YouTube using the owner's
  channel + API key from admin. Both ship empty in the blank template, so
  the page shows a friendly placeholder message, never an error. No manual
  video items, no title editing (titles come from YouTube).
- `get-in-touch.html` — Project & Tender Enquiry / Careers & Subcontractors
  switch on one form; careers mode adds a Position / Trade Role field and
  can send to a separate careers email. Static site, so sending composes an
  email in the visitor's own mail app (mailto). All labels editable.
- `site.css` — shared inner-page styles (header, menu, footer, carousel,
  feedback cards, video grid, form). Branding arrives as CSS variables
  from `data.json`.
- `core.js` extended — footer on inner pages only (never the homepage),
  showing business details from `data.json` with no blanks for empty
  fields; renderers for the four Pack B pages.
- `admin/projects.html` — working slice: heading/intro/font/colours/size,
  add/edit/delete/reorder projects, multiple photos per project uploaded
  as repository files; replace erases the old file, erase/delete removes
  the file. Preview (including just-picked photos) + Save.
- `admin/just-feedback.html` — working slice: heading/intro/font/colours/
  size, add/edit/delete/reorder entries, optional business logo upload as
  a repository file (replace/erase deletes the old file). Preview + Save.
- `admin/gallery.html` — working slice: heading/intro/font/colours/size,
  YouTube channel + API key fields with plain-English explanation that the
  key is owner-changeable, never hard-coded, and should be restricted in
  Google to the owner's site + YouTube Data API. Preview + Save.
- `admin/get-in-touch.html` — working slice: heading/intro/font/colours/
  size, both switch-button wordings, project + careers emails, every form
  label, both message-box hints, send-button words, email subject prefix.
  Preview + Save.
- `data.json` — new `projects`, `feedback`, `gallery` (extended) and
  `contact` sections with clearly replaceable placeholder examples
  ("Example Project One", "Example Customer", …). Pack A data untouched.

## Pack C (Our Craft, Behind the Tools, Accreditations, Legal, Questions, Areas, SEO)

- `our-craft.html` — Services page (menu name Our Craft, Google title
  Services): services list with title, description and optional photo per
  service; no photo means no blank box.
- `behind-the-tools.html` — About page (menu name Behind the Tools, Google
  title About): story, optional main photo, optional team list (name, role,
  a few words, optional photo). No team means no team section.
- `accreditations.html` — name, checkable number, expiry and optional logo
  per accreditation. Ships with an empty list on purpose (no fake
  credentials in the blank template) and a friendly placeholder message;
  owners with nothing to show hide the page instead.
- `legal.html` — proper Terms of Service + Privacy Policy sections with
  decent, clearly replaceable example wording; only the two-line menu label
  ("Just boring" / "small print") is playful.
- `questions.html` — Questions People Ask: question/answer list with
  example free-quotes / insured / timescales answers to replace.
- `areas.html` — Areas We Cover: town + postcode-area list for local
  search, with clearly marked example towns.
- `core.js` extended — renderers for the six Pack C pages; every heading,
  intro, font, colour and size comes from `data.json`, empty lists show an
  editable friendly message, optional images/fields show nothing when empty.
- `admin/our-craft.html`, `admin/behind-the-tools.html`,
  `admin/accreditations.html`, `admin/questions.html`, `admin/areas.html` —
  working slices: heading/intro/font/colours/size, add/edit/delete/reorder
  list entries, image uploads as repository files (replace erases the old
  file, erase/delete removes it). Preview (including just-picked images)
  + Save, plain-English explained fields.
- `admin/legal.html` — working slice: headings plus both full wordings,
  blank line = new paragraph. Preview + Save.
- `admin/seo.html` — working SEO slice: every page listed by name (hidden
  pages marked hidden, so they can be brought back) with Google title,
  description and share-picture boxes underneath, each explained in the
  placeholder AND in small help text that stays visible. No keywords box.
  Share pictures upload as repository files. This card is the one door for
  menu-label renaming (including the optional second menu line) and
  hide/unhide per page — homepage cannot be hidden — so menu, Google
  wording and sitemap can never disagree. Preview + Save.
- Create SEO Sitemap button — builds `sitemap.xml` by itself from visible
  pages only (hidden excluded) using the site-domain field, saves the SEO
  settings, then writes `sitemap.xml` into the repository via
  `admin/core.js` (`buildSitemap` / `saveSitemap`, pure logic testable in
  Node). The exact sitemap contents are shown in the card before/after.
- `data.json` — new `craft`, `about`, `accreditations`, `legal`,
  `questions`, `areas` and `seo` (site domain) sections; Packs A+B data
  untouched, `meta.pack` now C.


## How to test locally

```bash
cd Website_creator
python3 -m http.server 8000
```

Open `http://localhost:8000/` for the homepage, `/projects.html`,
`/just-feedback.html`, `/gallery.html`, `/get-in-touch.html`,
`/our-craft.html`, `/behind-the-tools.html`, `/accreditations.html`,
`/legal.html`, `/questions.html`, `/areas.html` for the Pack B/C pages and `http://localhost:8000/admin/` for the admin. Pages render from
`data.json` with no build step. Admin Preview works locally; admin Save and
image upload need a real GitHub repository, a token with write access to it,
and the owner/repository fields filled in Business Details — they cannot be
tested against a local folder. The Gallery YouTube pull needs a real
channel + restricted API key entered in admin before it can be tested.

## Pack D (Business Cards — final pack)

- `cards/templates.js` — ONE shared file holding all 20 digital-card
  layouts, sealed with a fallback layout if a template id is unknown or
  broken. Every layout renders from the card data only: profile picture,
  business logo, name, role, business name, slogan, personal tagline,
  description, phone/email as tappable icons only (never written out),
  website/social links, colours, fonts and text sizes. Nothing about any
  person is hard-coded. Also holds the slug builder (company + person),
  the vCard builder and the share-preview page builder, all testable in
  Node without a browser.
- `card.html` — the public card page (`card.html?c=<slug>`). Loads the
  per-card file `cards/<slug>.json`, renders the chosen layout as a
  portrait phone page, sets share tags from the card data, and shows
  exactly two buttons: **Save** (full contact as a vCard in one tap) and
  **Share** (the living-card link through the phone share menu, copy-link
  fallback — never a static image).
- `cards/<slug>/index.html` — written by admin on every Save: the clean
  stable link naming company + person. Its WhatsApp/Facebook preview
  (title + that person's own preview picture/logo mark) is baked in,
  because crawlers do not run JavaScript; human visitors are forwarded
  straight to the living card. Renaming the displayed name never changes
  the slug, so a printed NFC card keeps working.
- `admin/business-cards.html` — working slice: unlimited cards list with
  Get/copy link, Edit and Delete per card (Delete erases the card file,
  its share-preview page and its list entry, after a confirm). New card
  auto-creates its own `cards/<slug>.json` file in the repository.
  Optional auto-personalise from Business Details. Full configuration
  with plain-English explanations, template picker showing all 20 layouts
  as live mini previews with the one in use starred ★, Preview of the
  full card before saving, images as repository files with
  replace-erases-old. Save rewrites the share preview.
- `admin/core.js` extended — `saveJsonFile` for per-card files (delete of
  arbitrary repository files already existed).
- `data.json` — new `cards` registry (empty list in the blank template,
  plus template defaults); Packs A+B+C data untouched, `meta.pack` now D.

## Owner setup (once)

1. Put these files in your own GitHub repository and turn on GitHub Pages
   (Settings → Pages → deploy from branch `main`, root folder), or point
   your own domain at it.
2. Make a GitHub token that can write to that one repository only
   (fine-grained token, contents read/write). Keep it in your password
   manager. Never put the token in code, and never send it in chat.
3. Open `/admin/`, unlock with the token, open **Business Details** and
   fill in your business details plus the GitHub owner and repository
   name — Save needs those two fields to know where to publish, and they
   are what makes saving work on your own domain too.
4. Fill each page card with your own words and pictures. Preview before
   you Save; Save publishes only that card's slice.
5. Open the **SEO** card: type your website address (domain), check every
   page's Google title and description, hide any page you do not want,
   then press **Create SEO Sitemap**. Press it again after renaming or
   hiding pages. Submitting the sitemap to Google is your own step.
6. Gallery: paste your YouTube channel and your own restricted YouTube
   API key in the Gallery card (restrict it in Google to your site and
   the YouTube Data API). The blank template ships with no key.
7. Business Cards: make a card per person, pick a layout, Preview, Save,
   then Get/copy link and write that link to the printed NFC card. Test
   the tap, Save and Share on a real iPhone and a real Android phone
   before printing a batch.

## What is NOT in / honest limits

- No labelled stubs remain: all 11 website pages, every admin card and
  the 20 business-card layouts are built.
- Contact form sending (Fix 6) is the owner's choice in the Get in
  Touch admin card: FormSubmit (recommended — free third-party service,
  enquiry posts straight to the project/careers inbox, visitor needs no
  email app, spam protection included; the first enquiry to a new
  address triggers a one-time activation email the owner must click, so
  send a test enquiry after switching it on) or the visitor's email app
  (mailto — nothing sends if they have no email app set up). Sites saved
  before Fix 6 keep the mailto behaviour until the owner changes it.
- The sitemap is created on demand from the SEO card; it does not rebuild
  itself automatically when pages are renamed/hidden.
- Save (vCard) behaviour differs between iPhone and Samsung/Android and
  has not been tested on real devices in this build — test the saved
  contact itself, not only the button, before printing NFC cards.
- WhatsApp share previews need the live public URL (and the domain set
  in the SEO card so the preview picture address is complete); they
  cannot be verified from a local folder.
- Admin Save/Delete and image upload need a real GitHub repository, a
  token with write access, and the owner/repository fields filled in
  Business Details — they cannot be tested against a local folder.
  Image uploads go live immediately, separately from Save; abandoning a
  draft does not undo an upload.
- Homepage background (Fix 5): the Home Landing Page card offers an
  uploaded MP4/WebM video file (recommended — native silent loop, fills
  any screen, no YouTube buttons or branding; keep it short, landscape
  and under about 15MB, hard upload limit 25MB, stored under
  `assets/video/`, replace erases the old file) or a YouTube link
  (YouTube may still show its own buttons/branding, especially paused
  on iPhones). Uploads go live immediately, separately from Save.
- Custom domain wiring, search-engine submission and any upload to
  GitHub are outside the packs.
