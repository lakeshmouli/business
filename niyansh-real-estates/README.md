# Niyansh Real Estates — Website (GitHub Pages Ready)

Zero-CDN, bilingual (**English / తెలుగు**) static website for **Niyansh Real Estates** (Diwancheruvu, Rajahmundry). Built with semantic HTML, modular CSS, an inline SVG icon sprite, and vanilla JavaScript — no build step, npm packages, or external CSS/icon CDNs required.

## Folder Structure

```text
niyansh-real-estates/
├── index.html                  # Main page (SEO tags, JSON-LD schema, SVG sprite, sections)
├── css/
│   └── styles.css              # Dark slate & amber responsive stylesheet + Telugu font tuning
├── js/
│   ├── config.js               # WhatsApp number, Google Sheet /exec URL, live domain
│   ├── translations.js         # Telugu dictionary & per-listing WhatsApp messages
│   └── app.js                  # EN/TE toggle, Area Converter, AP Stamp Duty, Filter, Form
├── images/
│   ├── favicon.svg             # Brand favicon
│   ├── og-preview.jpg          # 1200x630 WhatsApp / social link preview image
│   └── README.md               # Photo naming & WebP swap-in instructions
├── google-apps-script/
│   └── Code.gs                 # Google Sheets lead-logging backend script
├── .nojekyll                   # Disables Jekyll on GitHub Pages so files serve verbatim
├── .gitignore                  # Ignores OS/editor junk files
├── robots.txt                  # Search crawler rules
├── sitemap.xml                 # Sitemap for search indexing
├── CNAME.example               # Rename to CNAME (no extension) only if setting custom domain via file
└── README.md                   # This guide
```

## Features Included

- **Zero-CDN Performance:** No Tailwind Play CDN or Font Awesome CDN downloads.
- **English / తెలుగు (`EN | తె`) Toggle:** Switches all UI text, dropdowns, validation errors, document title, and WhatsApp enquiry messages; remembers preference in `localStorage`.
- **Featured Listings + Filter Tabs:** Includes the **Aditya Enclave — 301 Sq. Yds. North-West Corner Plot** listing plus two ready-to-edit slots (`Houses & Villas` and `Agri & Commercial`).
- **Land Area Converter:** Converts between Sq. Yards (Gajam), Cents, Acres, Sq. Feet, and Sq. Meters with an optional Indian Lakhs/Crores value estimator, copy button, and dynamic WhatsApp link.
- **AP Registration & Stamp Duty Estimator:** Editable defaults (5% stamp duty + 1.5% transfer duty + 1% registration fee) synced to the converter value, with disclaimers noting current AP IGRS / Sub-Registrar rates apply.
- **WhatsApp + Google Sheets Lead Form:** Validates 10-digit Indian mobile numbers, blocks basic spam via honeypot, logs leads silently via `no-cors` + `keepalive`, and opens WhatsApp with a popup-blocker fallback button.

---

## 1. Upload to GitHub (Browser Method — No Terminal Needed)

1. Sign in to GitHub and create a **new public repository** (e.g., `niyansh-real-estates`).
2. Click **uploading an existing file** (or **Add file → Upload files**).
3. Drag **the contents inside** `niyansh-real-estates/` (so `index.html` sits right at the root of the repo, not nested inside an extra folder) into the upload box.
   - GitHub browser uploads support up to **100 files per commit** and **25 MB per file**.
4. Enter a commit message like `Initial website upload` and click **Commit changes**.

*(Tip: Do NOT upload API keys or private credentials into a public repository.)*

---

## 2. Turn On Free Hosting (GitHub Pages)

1. In your repository, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
4. Wait 1–3 minutes and refresh the page — your live URL (`https://<username>.github.io/<repo-name>/`) will appear at the top.

---

## 3. Connect Your Custom Domain

1. At your domain registrar (DNS settings), remove any default parking `A` records on `@`, then add:
   - **Four `A` records** for Host `@` (root domain):
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - **One `CNAME` record** for Host `www` pointing to `<your-github-username>.github.io` *(do NOT include the repository name)*.
   - *(Optional)* Four `AAAA` records for IPv6 on `@`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`.
2. In GitHub: **Settings → Pages → Custom domain**, enter your domain (e.g., `yourdomain.com`) and click **Save**. GitHub will create the `CNAME` file automatically.
3. Wait for the DNS check to turn green, then tick **Enforce HTTPS** (SSL provisioning can take up to 24 hours).

*(Recommended: Verify your domain first under **GitHub Profile → Settings → Pages → Add a domain** to prevent domain takeover.)*

---

## 4. Connect Google Sheets Lead Form

1. Create a Google Sheet named `Niyansh Leads`.
2. Click **Extensions → Apps Script**, replace the default code with `google-apps-script/Code.gs`, and save.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Copy the generated Web App URL (ending in `/exec`).
5. Open `js/config.js` in GitHub (click the pencil icon) and paste it into `googleSheetUrl`, then commit changes.

---

## 5. Pre-Launch Checklist

- [ ] Replace `https://yourdomain.com` in `index.html`, `js/config.js`, `robots.txt`, and `sitemap.xml`.
- [ ] Add real road width, asking price, and LP / RUDA / DTCP / AP RERA details for Card 1 (`Aditya Enclave`), plus fill Cards 2 & 3 (keep `js/translations.js` in sync for Telugu).
- [ ] Upload compressed `.webp` photos (`1200×750 px`) into `images/` and uncomment the `<img>` tags in `index.html`.
- [ ] Uncomment the Google Maps `<iframe>` inside `#contact` if you want an embedded map.
- [ ] Submit one test lead and check both Google Sheets and WhatsApp.
- [ ] Paste your live HTTPS URL into your **Google Business Profile** website field.
