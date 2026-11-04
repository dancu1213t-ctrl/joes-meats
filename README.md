# Joe’s Meats — website and demo admin

The current site runs on GitHub Pages at https://demodev.swiftshopow.com. Keep the existing CNAME file and Pages configuration.

## Current mode

The storefront and admin explicitly use browser demo mode. Open `/admin.html` and use the existing demo password `joesmeat2026`. This password is public client-side code, not secure access control. Admin changes are saved only in that browser; they are not published to other visitors. Export a JSON backup before clearing browser data.

The storefront includes product search, category sliders, BZD cart totals and store-specific WhatsApp order requests. The cart resets after the WhatsApp handoff; the website cannot confirm message delivery.

## Preview locally

Run `python -m http.server 8765` from this folder, then open http://127.0.0.1:8765. No backend is required for the current demo.

## Future database and secure admin

See [DATABASE-HANDOFF.md](DATABASE-HANDOFF.md) for the content contract, endpoints and integration checklist. Database integration and production authentication are pending. Do not switch to API mode until the real service is configured and tested.

The Python server and Render files are retained as optional implementation references. They are not running on GitHub Pages. The included Render blueprint selects paid resources; it is not needed for this static demo. Never put real passwords, database credentials or API secrets in the public repository.

## Deploy updates

Commit the website files and assets to the existing main branch. GitHub Pages publishes the site. Preserve CNAME until a replacement domain is supplied. Before accepting customer orders, confirm product prices, units, availability and both store numbers.
