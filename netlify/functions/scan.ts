import type { Handler } from "@netlify/functions";
import https from "https";
import dns from "dns";
import net from "net";
import type { TLSSocket } from "tls";
import type { Finding, Report } from "../../src/types";
import { guides } from "../../src/guides";

// SSRF protection: never connect to private or reserved addresses.
const blocked = new net.BlockList();
(
  [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["224.0.0.0", 3],
  ] as const
).forEach(([ip, bits]) => blocked.addSubnet(ip, bits));

// Validates the address actually used for the connection (stops DNS rebinding).
const safeLookup = (host: string, opts: any, cb: any) => {
  dns.lookup(host, { all: true, family: 4 }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some((a) => blocked.check(a.address)))
      return cb(new Error("Address not allowed"));
    if (opts.all) cb(null, list);
    else cb(null, list[0].address, 4);
  });
};

function inspect(host: string): Promise<Finding[]> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      { host, path: "/", agent: false, lookup: safeLookup, timeout: 8000 },
      (res) => {
        const h = res.headers;
        const out: Finding[] = [];
        const check = (
          ok: boolean,
          title: string,
          severity: Finding["severity"],
          detail = guides[title].summary,
        ) =>
          out.push(
            ok
              ? { title, severity: "pass", detail: "In place." }
              : { title, severity, detail, guide: guides[title] },
          );

        const cert = (res.socket as TLSSocket).getPeerCertificate();
        const days = Math.floor(
          (Date.parse(cert.valid_to) - Date.now()) / 86400000,
        );
        const expiry = days < 14 ? "high" : days < 30 ? "medium" : "pass";
        out.push({
          title: "TLS certificate",
          severity: expiry,
          detail: `Expires in ${days} days.`,
          guide: expiry === "pass" ? undefined : guides["TLS certificate"],
        });

        const csp = String(h["content-security-policy"] ?? "");
        check(
          !!h["strict-transport-security"],
          "Strict-Transport-Security",
          "high",
        );
        check(
          !!csp,
          "Content-Security-Policy",
          "high",
        );
        check(
          !!h["x-frame-options"] || csp.includes("frame-ancestors"),
          "Clickjacking protection",
          "medium",
        );
        check(
          h["x-content-type-options"] === "nosniff",
          "X-Content-Type-Options",
          "medium",
        );
        check(
          !!h["referrer-policy"],
          "Referrer-Policy",
          "low",
        );
        check(
          !!h["permissions-policy"],
          "Permissions-Policy",
          "low",
        );
        check(
          !h["x-powered-by"] && !/\d/.test(String(h.server ?? "")),
          "Software version disclosure",
          "low",
        );

        const cookies = h["set-cookie"] ?? [];
        if (cookies.length) {
          const weak = cookies.filter(
            (c) =>
              !/;\s*secure/i.test(c) ||
              !/;\s*httponly/i.test(c) ||
              !/;\s*samesite/i.test(c),
          );
          check(
            !weak.length,
            "Cookie flags",
            "medium",
            `${weak.length} cookie(s) missing Secure, HttpOnly or SameSite.`,
          );
        }
        res.destroy();
        resolve(out);
      },
    );
    req.on("timeout", () =>
      req.destroy(new Error("The site took too long to respond")),
    );
    req.on("error", reject);
  });
}

async function observatory(host: string): Promise<Report["observatory"]> {
  const res = await fetch(
    `https://observatory-api.mdn.mozilla.net/api/v2/scan?host=${encodeURIComponent(host)}`,
    { method: "POST", signal: AbortSignal.timeout(8000) },
  );
  const data: any = await res.json();
  if (!res.ok || data.error) throw new Error("Observatory unavailable");
  return {
    grade: data.grade,
    score: data.score,
    details_url: data.details_url,
  };
}

const reply = (statusCode: number, body: object) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Content-Security-Policy":
      "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
  },
  body: JSON.stringify(body),
});

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "Use POST" });
  let host = "";
  try {
    const input = String(JSON.parse(event.body || "{}").url || "").trim();
    host = new URL(
      input.includes("://") ? input : `https://${input}`,
    ).hostname.toLowerCase();
  } catch {
    /* handled below */
  }
  if (
    !/^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host) ||
    /\.(local|internal|localhost)$/.test(host)
  )
    return reply(400, { error: "Enter a public domain, such as example.com" });

  const [own, obs] = await Promise.allSettled([
    inspect(host),
    observatory(host),
  ]);
  if (own.status === "rejected")
    return reply(502, {
      error: `Could not scan ${host} over HTTPS: ${own.reason.message}`,
    });
  return reply(200, {
    host,
    findings: own.value,
    observatory: obs.status === "fulfilled" ? obs.value : null,
  });
};
