# 📷 Photo Portfolio — free, self-hosted, on GitHub Pages

A portfolio website for photographers that costs **nothing**: no hosting fee, no subscription, no accounts except GitHub.
Think Adobe Portfolio, but you own every file.

**What you get**

- 🖼 **Beautiful galleries** — grid, masonry, justified rows or slideshow, with captions and a fast, swipeable lightbox
- ⚡ **Automatic image optimisation** — drop in your JPEGs; they are resized, converted to WebP, rotated and stripped of GPS data
- 🔒 **Password-protected client galleries** — really encrypted (not just hidden), with a download button for your Google Drive ZIP
- 🎨 **6 polished templates** (Atelier, Noir, Mono, Vista, Gazette, Bloom) — switch any time without losing content
- ✏️ **Visual editor with live preview** (optional, runs on your computer) — or just edit text files in your browser on GitHub
- 📄 Home page builder, About, Contact (works without any server), Services, Journal, custom menu, social links
- 🔍 SEO & share previews (titles, descriptions, Open Graph/Twitter cards, sitemap, structured data)
- 📱 Looks great on phones, tablets and desktops

> **Try it first:** the repository ships with demo content (abstract placeholder pictures, no real people).
> The demo client gallery lives at `/client/client-demo-k7x2/` with the password `welcome-to-the-demo`
> (or open `/clients/` and type the code `client-demo-k7x2`).
> When you are ready for your own work, remove the demo content in one go — see [Step 4](#step-4--make-it-yours).

---

## Contents

1. [Quick start (≈ 10 minutes)](#1-quick-start)
2. [Adding photos & galleries](#2-adding-photos--galleries)
3. [Private client galleries](#3-private-client-galleries)
4. [Editing your site: four ways](#4-editing-your-site-four-ways)
5. [Home page, menu, pages, journal](#5-home-page-menu-pages-journal)
6. [Templates, colours, fonts](#6-templates-colours-fonts)
7. [Contact form](#7-contact-form)
8. [Your own domain, SEO & sharing](#8-your-own-domain-seo--sharing)
9. [Costs & limits](#9-costs--limits)
10. [Troubleshooting](#10-troubleshooting)
11. [For developers: structure & commands](#11-for-developers)
12. [Sharing this as a template](#12-sharing-this-as-a-template)

---

## 1. Quick start

You need a free [GitHub](https://github.com) account. That's it.

### Step 1 — Get your own copy

Click the green **“Use this template” → “Create a new repository”** button at the top of this page
(if you received a ZIP or a normal repo instead: create an empty repository on GitHub and upload/push these files).
Give it any name, e.g. `portfolio`.

<details><summary>I only have these files on my computer (no template button)</summary>

Create an empty **private** repository on GitHub (no README), then in a terminal inside this folder:

```bash
git init -b main
git add -A
git commit -m "My portfolio"
git remote add origin https://github.com/YOUR-GITHUB-NAME/portfolio.git
git push -u origin main
```
</details>

### Step 2 — Choose public or private  ⚠️ read this

| | Free GitHub account | GitHub Pro / Team (paid) |
|---|---|---|
| **Public** repo + Pages | ✅ works | ✅ works |
| **Private** repo + Pages | ❌ not available | ✅ works (the *website* is still public, the *code* is private) |

- ⚠️ Switching a repository from public to private on a free account **unpublishes the site** (you'd see the 404 page).
- **Without private client galleries** → a public repository is fine. Nobody sees anything that isn't on your website anyway.
- **With private client galleries** → your repository contains the original photos, the passwords and the Drive links of
  those galleries. Keep the repository **private**. On a free account this works with a second public “output” repository:
  [docs/private-source-public-site.md](docs/private-source-public-site.md) (10 minutes, still free).

### Step 3 — Turn on GitHub Pages

In your repository: **Settings → Pages → Build and deployment → Source: “GitHub Actions”**.

> The very first workflow run (started when the repository was created) usually fails with a red ✗ and a message like *“Creating Pages deployment failed … Ensure GitHub Pages has been enabled”* —
> GitHub Pages was not switched on yet. That's normal. After you set the source above, open **Actions → Publish website → Run workflow**
> (or simply save any change); it turns green.

### Step 4 — Make it yours

**Easiest:** use the visual editor in your browser — see [4A](#a-the-studio-in-your-browser--nothing-to-install-recommended)
(*Code → Codespaces → Create codespace*). You can pick a template, colours and fonts, edit all texts and add photos there.

Or, for a quick text change: on GitHub, open `content/site.yml`, click the ✏️ pencil icon, change the title, your name, e-mail, social links…
then **Commit changes**. (Every line has a comment explaining it.)

**Remove the demo content** (abstract placeholder pictures, demo galleries, sample journal post, made-up testimonials):

- *If you have the project on your computer:* run `npm run fresh`. It lists exactly what it will delete, asks you to confirm,
  and leaves your own files alone. Afterwards it creates an empty gallery called `my-first-gallery` for your first photos.
- *If you only use github.com:* open each of these folders/files and delete them with the “⋯ → Delete” menu:
  `content/galleries/golden-hour-weddings`, `travel-stories`, `portraits`, `client-demo-k7x2`, `content/media/hero-1.jpg`, `hero-2.jpg`,
  `hero-3.jpg`, `about.jpg`, `content/journal/hello-world.md` — then remove the picture lines from the home page sections in `site.yml`.
  (`content/.demo-content.json` lists them, too.)

### Step 5 — Watch it go live

Open the **Actions** tab: a workflow called *Publish website* starts. After 1–3 minutes it turns green and your site is live at

```
https://YOUR-GITHUB-NAME.github.io/YOUR-REPOSITORY-NAME/
```

(The exact address is shown in *Settings → Pages* and in the workflow run.)

**From now on: save a change → the site updates itself.** 🎉

---

## 2. Adding photos & galleries

Everything you own lives in the folder **`content/`**:

```
content/
├─ site.yml              ← main settings, menu, home page
├─ galleries/
│  ├─ golden-hour-weddings/      ← one folder = one gallery
│  │   ├─ gallery.yml            ← title, text, layout, captions (optional)
│  │   ├─ 01-first-light.jpg     ← your photos
│  │   └─ …
│  └─ travel-stories/ …
├─ pages/                ← About, Contact, Services … (one .md file per page)
├─ journal/              ← blog posts (optional)
└─ media/                ← logo, portrait, hero pictures
```

### Add a new gallery

1. On GitHub: **Add file → Create new file**, type `content/galleries/my-new-gallery/gallery.yml` and paste:
   ```yaml
   title: My New Gallery
   description: A few words about it.
   date: 2026-05-01
   location: Lisbon
   layout: masonry        # grid | masonry | justified | slideshow
   ```
2. Open the new folder → **Add file → Upload files** → drag your photos in → **Commit**.

That's all — the gallery appears in the menu drop-down and on the Portfolio page.
(With the [visual editor](#4-editing-your-site-four-ways) it's just “New gallery” + drag & drop.)

### What photos should I upload?

- **JPEG, about 2400–3000 px on the long edge**, quality 80–90 (Lightroom: *Export → JPEG, Long Edge 3000 px*). That's plenty
  for a sharp full-screen lightbox and keeps your repository small. The *full-resolution* files belong on Google Drive (for clients).
- Any size works; the builder never enlarges, it only shrinks.
- File names decide the order (`01-…`, `02-…`). Or set the order in the editor / `gallery.yml`.
- GitHub's web upload accepts up to 100 files / 25 MB each per upload. For bigger batches use the editor or `git`.

### Captions, order, cover

```yaml
photos:                         # optional: order + captions
  - { file: 01-first-light.jpg, caption: "First light over the lake" }
  - { file: 02-the-vows.jpg, caption: "The vows", alt: "Bride and groom exchanging vows" }
cover: 02-the-vows.jpg          # picture used on the gallery cards
captions: below                 # lightbox (default) | below | none
```

Photos you add later that aren't listed are appended automatically.

### Layouts

| `layout:` | Looks like | Notes |
|---|---|---|
| `grid` | Uniform tiles | `grid_ratio: "3/2"` or `"1/1"`, `"4/5"`; `columns: 2–6` |
| `masonry` | Pinterest-style columns, photos keep their shape; they read left-to-right in your order | `columns: 2–6` |
| `justified` | Rows of equal height, edge to edge | great for mixed portrait/landscape |
| `slideshow` | One big photo at a time, arrows, swipe, thumbnails | ideal for portraits & weddings |

Leave `layout` out to use the template's default. Every layout opens a **lightbox** on click (arrows, swipe, keyboard, Esc).

### Download buttons for single photos (optional)

Off by default. Add `photo_downloads: true` to a gallery's `gallery.yml` (or tick **“Let visitors download single photos”** in Studio) and the
photo viewer gets a ⬇ button:

- **Without anything else**, visitors save the largest preview as a **JPEG**, named like your file (`01-first-light.jpg`).
  Nothing extra is published — it is the picture they are already looking at.
- **With your own link**, the button opens that link instead — handy for sending people to the full-resolution file on Google Drive.
  Per photo: `- { file: 02-the-vows.jpg, download: "https://drive.google.com/file/d/…/view" }` (in Studio: the ⤓ button on the photo).

Think before enabling it on **public** galleries: anybody could then save your portfolio pictures in one click
(they could always screenshot, but this makes it easy). Great for client galleries — see below.

### What the builder does to your photos (automatically)

Resizes to 480 / 960 / 1600 / 2400 px · WebP · applies rotation · converts colour profile to sRGB · **removes EXIF/GPS** ·
adds a blurred placeholder so pages never “jump” · lazy-loads below the fold · remembers results between builds.

---

## 3. Private client galleries

A private gallery is a normal gallery with `visibility: private`. Clients get a link and a password; they see
the previews and a **Download** button that opens your Google Drive ZIP.

### Create one

1. **Upload your ZIP to Google Drive.** Right-click → **Share** → General access: **“Anyone with the link”** → **Copy link**.
   *(The link is only visible to people who know the gallery password — it is encrypted on your site.)*
2. Create a gallery folder with an **unguessable name**, e.g. `content/galleries/smith-wedding-x7k2/`.
   (Locally: `npm run new-gallery "Smith Wedding" -- --private` creates folder, password and file for you.)
3. Add `gallery.yml`:
   ```yaml
   visibility: private
   title: Anna & Tom — Wedding
   password: tulip-river-kettle-92         # 12+ characters! See below
   download: https://drive.google.com/file/d/…/view?usp=sharing
   download_label: Download all photos (ZIP)
   message: |
     Dear Anna & Tom — thank you for your trust! Here are your previews.
   layout: masonry
   ```
4. Upload **preview-sized** photos (2000–3000 px JPEG) into the folder. Commit.
5. Send your client `https://your-site/…/client/smith-wedding-x7k2/` and the password (preferably through different channels).

**Download buttons:** the ZIP button uses your Drive link. If you also want clients to save *single* previews, add `photo_downloads: true`
(see [Download buttons](#download-buttons-for-single-photos-optional)). In a private gallery the file names and your per-photo links are encrypted like everything else.

**Gallery code / client login (optional):** the folder name (`smith-wedding-x7k2`) is the *gallery code*. If you add a
“Client login” page to your menu (in `content/site.yml`, remove the `#` in front of the `Client login` line), your clients can open
`/clients/`, type the code from your email, and land on the password page — they don't need to keep the long link.
The code alone shows nothing; the password is what opens the gallery. Use a code with a random ending (`npm run new-gallery … -- --private` does this).

A private gallery never appears in the menu, the home page, the sitemap or search engines.
The password page only says “Private gallery” — the real title (e.g. your clients' names) is encrypted and appears after unlocking.
If you prefer the title on the password page, add `show_title: true` to the gallery's `gallery.yml`.
**Demo:** `/client/client-demo-k7x2/` — password `welcome-to-the-demo`.

### How the protection works (and its honest limits)

GitHub Pages can't check passwords on a server, so the gallery is **encrypted before it is published**:

- Your password → (PBKDF2-SHA-256, 600 000 rounds) → a key that unlocks a random gallery key.
- Photos, captions, the welcome text and your Drive link are encrypted with **AES-256-GCM** and published as unreadable `.bin` files.
- The browser decrypts them locally after the client types the password. The password never leaves their device.
- Without the password, the published files are random bytes — no preview, no caption, no Drive link.

**Limits you should know:**

1. **Password strength is everything.** The encrypted files are public, so an attacker could try millions of passwords *offline*.
   The 600 000 rounds slow this down, but a password like `wedding2026` can still be guessed. Use **12+ random characters or 4 random words**.
   (The editor's 🎲 button and `npm run new-gallery` generate good ones.)
2. **Someone who has the password can share it.** Like any password — and anyone with the password also gets the Drive link. Use a different password per client.
3. **Previews are visible to the client** (they can save them). Use preview-size/watermarked files if that matters. Full-resolution files only sit on Drive.
4. **Changing a password or photos** = edit `gallery.yml`/files and publish; the old link then shows the new gallery.
5. **Your repository must stay private** if it contains private galleries (see [Step 2](#step-2--choose-public-or-private--️-read-this)).
   The build prints a warning if it detects a public repository with private galleries.
6. Decryption needs a modern browser and **https** (GitHub Pages is https; `localhost` works too).

---

## 4. Editing your site: four ways

All of them edit the same files, so you can mix them.

### A) The Studio in your browser — nothing to install (recommended)

You get the full visual editor with live preview inside your web browser, using GitHub's free **Codespaces**. No Node.js, no terminal, no Git.

1. Open your repository on GitHub.
2. Click the green **Code** button → tab **Codespaces** → **Create codespace on main**.
3. Wait 1–2 minutes (the first time). A new browser tab with **Studio** opens by itself.
   If it doesn't: in the codespace, open the **Ports** tab at the bottom and click the 🌐 next to port **4321**.
4. Edit on the left, watch the site on the right. When you are happy, click **Publish** (top right) — your live site updates in about a minute.

Good to know:

- **It's free:** a GitHub Free account includes **120 core-hours per month** — about 60 hours of editing on the small machine this uses.
  Codespaces switches itself off after 30 idle minutes; your unpublished changes are kept for a while, and you can reopen the same codespace under **Code → Codespaces**.
- **Photos:** in Studio → Galleries, drag them into the browser window.
- **Keep the editor private:** don't change the visibility of port 4321 to *Public* — anyone with that link could edit your site.
- When you are done, you can stop it: **Code → Codespaces → ⋯ → Stop codespace** (or just close the tab and wait 30 minutes).

### B) Right on GitHub (nothing to install, text only)

Open a file → ✏️ → edit → **Commit**. Upload photos with **Add file → Upload files**. Best for quick text changes, but there is no live preview.

### C) The Studio on your own computer

Same editor, running on your computer (nothing is uploaded until you press *Publish*). Needs a one-time setup:

1. Install [Node.js](https://nodejs.org) (the “LTS” version) and [Git](https://git-scm.com/downloads) once.
2. Download your repository: on GitHub **Code → Open with GitHub Desktop** (or `git clone <address>`).
3. In a terminal inside the folder:
   ```bash
   npm install
   npm start
   ```
4. Your browser opens **Studio**.

### What the Studio can do

- **Design** — pick a template, colour palette, colours, fonts, template options
- **Site** — name, logo, social links, contact, SEO image
- **Menu** — add, re-order, rename items
- **Home** — add/re-order/edit sections (hero, gallery cards, featured photos, text, testimonials…)
- **Pages** — About, Services, Contact… and Journal posts
- **Galleries** — drag & drop photos, captions, cover, order, layout, private galleries with password generator
- **Publish** — one button: saves with git and pushes to GitHub → the site updates in ~1 minute

Changes are saved to your files instantly. Deleted photos/pages are moved to a `.trash` folder, never erased.

### D) Any text editor

Edit the files in `content/` with VS Code etc. and use `npm run dev` for the preview (or `npm run build`, then open `dist/`).

---

## 5. Home page, menu, pages, journal

### Home page = stack of sections (`content/site.yml → home.sections`)

| `type:` | What it shows |
|---|---|
| `hero` | Big picture (or a slow cross-fade of several) with headline & button |
| `galleries` | Cards of your galleries (all, or the ones you choose) |
| `featured` | Your best photos in grid/masonry/justified/slideshow |
| `text` | Text with optional picture |
| `testimonials` | Client quotes |
| `journal` | Latest blog posts |
| `cta` | “Get in touch” call to action |

Re-order them by moving blocks up and down; remove what you don't need. Pictures are referenced by path inside `content/`
(e.g. `media/hero-1.jpg` or `galleries/travel-stories/04-high-pass.jpg`).

### Menu (`nav:`)

```yaml
nav:
  - { label: Home, link: "" }
  - { label: Portfolio, link: galleries, children: auto }   # auto = drop-down with all galleries
  - { label: About, link: about }                           # → content/pages/about.md
  - { label: Shop, link: https://example.com/shop }         # external links work too
```
The build warns you if a menu item points to a page that doesn't exist.

### Pages (`content/pages/*.md`)

A page is a Markdown file with a small header:

```markdown
---
title: About
type: about          # about | contact | services | journal | clients | text
image: media/about.jpg
---
Hello, I'm **Your Name**…
```

Page types: **about** (picture + text), **contact** (details + form), **services** (price cards from `packages:` in the header),
**journal** (list of posts), **clients** (gallery-code login), **text** (just text). To add a page: create a new `.md` file and add it to `nav`.
You can put photos in the text: `![Caption](galleries/my-gallery/photo.jpg)`.

### Journal / blog (`content/journal/*.md`)

One file per post with `title`, `date`, `cover`, `excerpt` in the header. Don't want one? Remove the menu item and the folder.

---

## 6. Templates, colours, fonts

| Template | Style |
|---|---|
| **Atelier** | Light, airy, centred logo, elegant serif headings. Weddings, portraits. |
| **Noir** | Dark, cinematic, fixed sidebar menu on desktop, full-bleed hero. Travel, fine-art. |
| **Mono** | Minimal and photo-first: slim menu bar, tight edge-to-edge tiles that turn from black & white to colour on hover. Street, documentary, any style that lets the pictures talk. |
| **Vista** | Cinematic: the menu floats over a full-screen hero picture, italic serif headlines, soft round buttons. Travel, destination weddings. |
| **Gazette** | Editorial, like a printed magazine: big masthead, fine rules, numbered story cards, drop caps. Storytellers, photo-journalists. |
| **Bloom** | Soft and romantic: arch-shaped pictures, italic serif headlines, pastel palettes. Weddings, families, newborns. |

Every template has five colour palettes and a few options of its own (photo spacing, hover effects, picture shape, masthead size…). Preview them all in Studio → Design.

**Switch:** change `theme: atelier` to e.g. `theme: bloom` (or click it in Studio). Your photos, texts, pages and menu stay exactly as they are.
Colours/fonts you chose are stored **per template** (`design:` in `site.yml`), so switching back brings your old look back.

**Customise** (in Studio → Design, or in `site.yml`):

```yaml
design:
  atelier:
    colors: { bg: "#fbf4f1", fg: "#2c1f1f", accent: "#b1685b" }
    fonts:  { heading: playfair-display, body: inter }
    options: { gap: 8, corners: soft }
```

Available fonts (self-hosted): `cormorant-garamond, playfair-display, bodoni-moda, dm-serif-display, lora, libre-baskerville,
inter, jost, montserrat, dm-sans, work-sans, manrope, system-sans, system-serif`.

**Logo:** text (`logo.text`) or an SVG/PNG (`logo.image: media/logo.svg`). **Language:** set `language:` and translate buttons under `labels:`.

**Making your own template:** copy `themes/atelier` to `themes/mytheme`, edit `theme.json` (defaults, palettes, options) and
`style.css`, set `theme: mytheme`. Shared structure (galleries, lightbox, forms) lives in `src/client/base.css`.
Handy hooks for your CSS: every option you declare in `theme.json` becomes an attribute on the page (`gap` → `--o-gap`;
a select option `hover` → `[data-o-hover="zoom"]`), and the home page gets `body.has-hero` when it starts with a hero picture
(that is how *Vista* floats its menu over the picture). Look at `themes/vista/style.css` for an example.

---

## 7. Contact form

There is no server, so the form works without one:

- **Default (`form: mailto`)** — when a visitor presses *Send*, their own email app opens with the message ready.
  100 % free, no spam, no account. (Visitors without an email app can still use the address shown on the page.)
- **Optional (`form: endpoint`)** — a free form service delivers the message to your inbox without opening an email app.
  Examples: [Web3Forms](https://web3forms.com), [Formspree](https://formspree.io), [Getform](https://getform.io) (free tiers; they need an email sign-up).
  ```yaml
  contact:
    form: endpoint
    form_endpoint: https://api.web3forms.com/submit
    form_hidden: { access_key: "YOUR-KEY" }     # whatever your service asks for
  ```
- `topics:` fills the “I'm interested in” drop-down; `show_date` / `show_phone` toggle fields. Add WhatsApp via `whatsapp:`.

---

## 8. Your own domain, SEO & sharing

**Own domain (optional, ~10 €/year to a registrar — the only possible cost):**
Settings → Pages → *Custom domain*, add the DNS records GitHub shows, and put `url: https://www.yourname.com` in `site.yml`.

**SEO is built in:** unique titles and descriptions, `sitemap.xml`, `robots.txt`, canonical URLs, structured data (Organization, ImageGallery, BlogPosting),
alt texts (from your captions), fast loading (WebP, lazy-loading, no external fonts or trackers).
You can help with: a good `description:`, captions/`alt` on photos, meaningful gallery titles & locations.
Submit `https://your-site/sitemap.xml` to Google Search Console (free) if you like.

**Share previews:** every page gets a 1200×630 preview image for WhatsApp, iMessage, Facebook, LinkedIn, X… Galleries use their cover.
Set the home page's image with `seo.image`. (Private galleries show only the generic site preview.)

**No cookie banner needed:** no analytics, no tracking, no external requests.

---

## 9. Costs & limits

| | Cost | Limits (GitHub Pages) |
|---|---|---|
| Hosting, build, SSL | **0 €** | site ≤ 1 GB, ~100 GB traffic / month (soft limit) |
| Repository | **0 €** | recommended < 1 GB, files < 100 MB |
| Domain | optional | — |
| Google Drive ZIPs | your own Drive quota | — |

Rule of thumb: ~0.4 MB of website per photo → **≈ 2 000 photos** fit in the 1 GB site limit. Private galleries add ~0.3 MB per photo.
Lower `images.quality` or remove `2400` from `images.widths` to save space.

---

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| Actions run is red | Open it → read the red error; it usually names the file and line. Typical: wrong indentation in a `.yml`, or a private gallery without `password:`. |
| “Pages” source option missing / site 404 | Settings → Pages → Source must be **GitHub Actions**. Private repo on a free account? → [docs/private-source-public-site.md](docs/private-source-public-site.md). |
| First Actions run is red (“Creating Pages deployment failed”, “HttpError: Not Found”) — only the *deploy* step | Pages isn't switched on yet. Do [Step 3](#step-3--turn-on-github-pages), then Actions → *Publish website* → *Run workflow*. |
| Site shows no styling / broken links | Open the address with the trailing `/`; set `url:` in `site.yml` only if you use a custom domain. |
| My new photos don't show | Photos must be directly inside the gallery folder (not a sub-folder); JPG/PNG/WebP/AVIF/TIFF. |
| Menu item does nothing | The `link:` must match a page file name (`about` for `about.md`) or a folder under `galleries/`. |
| YAML error “bad indentation” | Use spaces, never tabs; keep the same indentation as the lines around it. Quote texts containing `:` → `title: "Lisbon: day 2"`. |
| Client says “password not correct” | Check for extra spaces; passwords are case-sensitive. Make sure the latest build finished (Actions tab). |
| Studio won't start | `node -v` must show 20 or higher; run `npm install` first. |
| Publish in Studio fails | Run once in a terminal: `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`; make sure `git push` works. |

---

## 11. For developers

```
content/    your data (site.yml, galleries, pages, journal, media) — the only folder users edit
themes/     atelier/, noir/, mono/, vista/, gazette/, bloom/  → theme.json (defaults, palettes, options) + style.css
src/        build.js (orchestrator) · config.js · images.js (sharp) · vault.js (encryption)
            render/ (shell, sections, gallery, pages) · client/ (site.js, vault.js, base.css) · studio-server.js
studio/     the visual editor (plain HTML/JS, no build step)
fonts/      self-hosted woff2 files (OFL)
scripts/    build.js · studio.js · new-gallery.js · start-fresh.js · make-demo-images.js
.github/    workflows/deploy.yml  → builds with Node 22, deploys to Pages
```

| Command | What it does |
|---|---|
| `npm start` | Studio + live preview at `http://localhost:4321` |
| `npm run dev` | same, without opening the browser |
| `npm run build` | production build into `dist/` |
| `npm run new-gallery "Title" -- --private` | scaffold a gallery (private: random name + password) |
| `npm run fresh` | remove the demo content (asks first) and start with your own |
| `npm run demo-images` | regenerate the abstract demo pictures |

Dependencies: `sharp` (images), `yaml`, `marked`. Everything else is plain Node, HTML, CSS and a few hundred lines of browser JS.
The Studio server only listens on `127.0.0.1`, rejects foreign hosts/origins, and only writes inside `content/`.

---

## 12. Sharing this as a template

To let others copy it in one click: **Settings → ✅ Template repository**. Then anyone gets a “Use this template” button.

Checklist before you share a repo derived from your own site:

- [ ] Remove your photos, `content/media/*`, `content/galleries/*`, `content/journal/*` — or keep only the abstract demo ones (`npm run fresh` removes the demo set for you)
- [ ] `content/site.yml`: name, email, phone, social links, `url:` → placeholders
- [ ] No private gallery passwords or Drive links in any `gallery.yml`
- [ ] `content/CNAME` removed (if you used a custom domain)
- [ ] Search the repository for your name, e-mail and domain
- [ ] **Never** put real client galleries in a public template

The shipped repository contains no personal data: names are placeholders, `hello@example.com`, abstract generated images.

---

MIT licensed — use it, change it, share it. Fonts: SIL OFL 1.1 (see `fonts/`).
