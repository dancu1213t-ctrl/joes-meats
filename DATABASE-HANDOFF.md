# Database integration handoff

The deployed site remains on demodev.swiftshopow.com. No database has been connected. The current mode is explicitly set by `<meta name="joes-data-mode" content="demo">` in index.html and admin.html.

Demo: content starts from site-defaults.json, admin saves to browser localStorage key joes-demo-site-v1, login is a cosmetic browser gate. No edits publish to other devices. Export backups before clearing browser data. Existing cart and WhatsApp handoff are unchanged.

Future API: switch BOTH meta tags to content="api" only after implementing and verifying the API. API mode does not fall back to browser authentication on a server failure. Never put database credentials or an admin password in frontend files. Use server-managed sessions and server-side validation.

Existing contract:
- GET /api/site: full catalog object with revision, products, categories, homeSlides, copy, stores (shape in site-defaults.json).
- GET /api/admin/status: configured and authenticated booleans.
- POST /api/admin/login: {password}, authenticated HttpOnly cookie; logout endpoint clears it.
- POST /api/admin/site: full catalog with revision; return validated saved catalog and incremented revision; stale revision returns 409.
- POST /api/admin/upload: {data: base64}, return {src: image URL}; production images need permanent object storage.
- All POST calls include X-Requested-With: JoesAdmin. Server must enforce same-origin/CSRF checks and authorization, not trust that header alone.

Keep product IDs and store IDs stable when migrating data. Validate prices as integer cents in the database; preserve API decimal BZD prices. The cart is not an order database: WhatsApp opens a request, and actual sending/availability is confirmed by the store.

Before production: remove demo authentication code, migrate approved JSON content, configure secrets server-side, test unauthorized saves/uploads, duplicate IDs, stale revisions, backups/restores, and image persistence. Configure the new domain and HTTPS only when supplied; retain the present CNAME until then.
