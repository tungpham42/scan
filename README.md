# SiteCheck

Passive website security check: TLS certificate expiry, security headers, cookie flags,
plus a grade from the free MDN HTTP Observatory API (no key needed).

## Run locally (Node 20+)
    npm install
    npx netlify-cli dev

## Deploy
Push to GitHub and import the repo in Netlify, or run `npx netlify-cli deploy --build --prod`.

## Limits
- Does not test for SQL injection, XSS or other application flaws.
- IPv4 sites only. Redirects are not followed, so scan the final domain (e.g. www.).
- Add rate limiting before opening it to the public.
