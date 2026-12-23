import type { Guide } from "./types";

// Tools come from https://github.com/jaegeral/security-apis
const zap = { name: "OWASP ZAP", url: "https://www.zaproxy.org/docs/api/" };
const ssl = {
  name: "Qualys SSL Labs",
  url: "https://www.ssllabs.com/projects/ssllabs-apis/",
};
const cve = { name: "CIRCL CVE Search", url: "https://cve.circl.lu/api/" };

export const guides: Record<string, Guide> = {
  "TLS certificate": {
    summary: "Renew the certificate and automate renewal.",
    steps: [
      "Renew through your host or certificate authority.",
      "Turn on automatic renewal (ACME, for example Let’s Encrypt).",
      "Set an alert for 30 days before expiry.",
    ],
    example: "certbot renew --dry-run  # if you use Certbot",
    tool: ssl,
  },
  "Strict-Transport-Security": {
    summary: "Tell browsers to always use HTTPS.",
    steps: [
      "Make sure the site and every subdomain work over HTTPS.",
      "Start with a short max-age (300), then raise it to one year.",
      "Drop includeSubDomains if any subdomain still needs HTTP.",
    ],
    example: "Strict-Transport-Security: max-age=31536000; includeSubDomains",
    tool: ssl,
  },
  "Content-Security-Policy": {
    summary: "Limit where scripts and other content can load from.",
    steps: [
      "Deploy as Content-Security-Policy-Report-Only first.",
      "Check the browser console and allow only the sources you need.",
      "Switch to the enforcing header. Avoid 'unsafe-inline' for scripts.",
    ],
    example:
      "Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'",
    tool: zap,
  },
  "Clickjacking protection": {
    summary: "Stop other sites from framing your pages.",
    steps: [
      "Add frame-ancestors to your existing CSP.",
      "Use 'self' instead of 'none' if your own pages use frames.",
    ],
    example: "Content-Security-Policy: frame-ancestors 'none'",
    tool: zap,
  },
  "X-Content-Type-Options": {
    summary: "Stop browsers from guessing file types.",
    steps: [
      "Confirm every file is served with the correct Content-Type.",
      "Add the header to all responses.",
    ],
    example: "X-Content-Type-Options: nosniff",
    tool: zap,
  },
  "Referrer-Policy": {
    summary: "Avoid leaking full URLs to other sites.",
    steps: ["Add the header to all responses."],
    example: "Referrer-Policy: strict-origin-when-cross-origin",
    tool: zap,
  },
  "Permissions-Policy": {
    summary: "Turn off browser features you don’t use.",
    steps: [
      "List the features your site needs.",
      "Disable the rest with an empty allow list.",
    ],
    example: "Permissions-Policy: camera=(), microphone=(), geolocation=()",
    tool: zap,
  },
  "Software version disclosure": {
    summary: "Hide server software versions.",
    steps: [
      "Remove X-Powered-By and version numbers from Server.",
      "Update the software: hiding the version does not patch it.",
      "Look up known CVEs for the versions you run.",
    ],
    example:
      "server_tokens off;            # Nginx\napp.disable('x-powered-by');  // Express",
    tool: cve,
  },
  "Cookie flags": {
    summary: "Protect cookies with Secure, HttpOnly and SameSite.",
    steps: [
      "Add Secure and SameSite=Lax to each cookie.",
      "Add HttpOnly to cookies that scripts do not need to read.",
      "Test sign-in and payment flows afterwards.",
    ],
    example: "Set-Cookie: session=VALUE; Secure; HttpOnly; SameSite=Lax; Path=/",
    tool: zap,
  },
};
