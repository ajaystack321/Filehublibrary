# FileHub — Phase 1

A modern, responsive document workspace built with HTML, CSS, JavaScript and Bootstrap 5. The UI is based on the uploaded Streamlit project: Dashboard, My Files, Upload Files, document statistics, storage overview, search, type filters, preview, download and delete.

## Current scope

**Phase 1 is a frontend prototype.** It does not connect to Supabase yet and does not require authentication. Uploaded files are saved in the current browser using IndexedDB. They are not cloud-synced and will not appear on another device or browser.

Supported file extensions:
- PDF
- PPT / PPTX
- PNG / JPG / JPEG / WEBP

Preview support:
- Images: inline image preview
- PDF: browser PDF viewer
- PPTX: extracts and displays slide text (not a pixel-perfect slide renderer)
- Legacy PPT: download-only

## Run locally

You can open `index.html` directly, but a local static server is recommended:

```bash
# Python (if installed)
python -m http.server 5500
```

Then open `http://localhost:5500`.

You can also use the VS Code Live Server extension.

## Deploy to Vercel

1. Create a GitHub repository and upload the contents of this folder.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Framework Preset: **Other**.
4. Build Command: leave empty.
5. Output Directory: `.` (project root).
6. Deploy.

`vercel.json` is included for clean URLs and basic response headers.

## Next phase: Supabase

Phase 2 can connect this interface to Supabase Database and Storage. Before enabling public multi-user uploads, implement:
- a private Storage bucket,
- row-level security policies on the file metadata table,
- server-side or policy-enforced ownership checks,
- file size and MIME validation,
- safe signed download URLs where appropriate.

Never put a Supabase `service_role` key in browser JavaScript. Only a publishable/anon key is suitable for client-side use when RLS is correctly configured.

## Project structure

```text
FileHub/
├── index.html
├── vercel.json
├── README.md
└── assets/
    ├── css/style.css
    ├── js/app.js
    └── images/
```

## Notes

- Bootstrap 5.3.3, Bootstrap Icons, PDF.js and JSZip are loaded from CDNs.
- The 100 MB value is a visual reference, not an enforced storage quota.
- Browser storage availability and quota depend on the user's browser.


## Install on Android (PWA)

The site includes a web app manifest, app icons and a service worker. Deploy it to HTTPS (Vercel provides HTTPS), then open the deployed URL in **Google Chrome on Android**. If the browser shows the **Install app** button inside FileHub, tap it. Otherwise open Chrome's three-dot menu and choose **Install app** or **Add to Home screen**. The install option is controlled by Chrome and may take a short visit to appear.

The PWA caches the app shell for quicker repeat visits and basic offline loading. Uploaded documents remain in that browser's IndexedDB; they are not synchronized between devices.
