import { FormEvent, useEffect, useRef, useState } from "react";
import type { Finding, Report, Severity } from "./types";

const order: Severity[] = ["high", "medium", "low", "pass"];
const tag = { high: "FAIL", medium: "WARN", low: "NOTE", pass: " OK " };
const label = { high: "High risk", medium: "Medium risk", low: "Low risk", pass: "Passed" };
const steps = [
  "Opening a secure connection",
  "Reading the TLS certificate",
  "Inspecting headers and cookies",
  "Asking Mozilla Observatory",
  "Writing the report",
];

export default function App() {
  const [url, setUrl] = useState("");
  const [target, setTarget] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function scan(value: string) {
    if (busy || !value.trim()) return;
    setUrl(value);
    setTarget(value.trim());
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    scan(url);
  }

  return (
    <div className="shell">
      <div className="window">
        <div className="bar">
          <span className="dot bg-[#ff6b5e]" />
          <span className="dot bg-[#ffbd44]" />
          <span className="dot bg-[#3ddc84]" />
          <span className="flex-1 text-center truncate">sitecheck: ~/{report?.host ?? "scan"}</span>
          <span className="w-12" />
        </div>

        <div className="p-4 sm:p-8">
          <h1>
            Is your website locked down?
            <span className="cursor" aria-hidden="true" />
          </h1>
          <p className="mt-3 dim">
            Checks HTTPS, security headers and cookies. Nothing is attacked or changed.
          </p>

          <form onSubmit={submit} className="prompt">
            <label htmlFor="url" className="amber shrink-0">$ scan</label>
            <input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              autoFocus
              autoCapitalize="none"
              spellCheck={false}
              placeholder="example.com"
            />
            <button className="run" disabled={busy}>
              {busy ? "Scanning…" : "Run scan"}
            </button>
          </form>

          {!report && !busy && (
            <p className="mt-3 dim text-sm">
              Or try{" "}
              {["github.com", "wikipedia.org", "example.com"].map((d) => (
                <button key={d} type="button" className="chip" onClick={() => scan(d)}>
                  {d}
                </button>
              ))}
            </p>
          )}

          <div aria-live="polite">
            {busy && <Progress target={target} />}
            {error && (
              <p role="alert" className="mt-6 high">
                error: {error}
              </p>
            )}
          </div>
          {report && <Results key={report.host} report={report} />}
        </div>
      </div>
    </div>
  );
}

function Progress({ target }: { target: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 1100);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="mt-6">
      <p className="dim break-all">Scanning {target}</p>
      {steps.slice(0, step + 1).map((s, i) => (
        <p key={s} className={i < step ? "dim" : "amber"}>
          {i < step ? "✓" : <span className="spin">/</span>} {s}
        </p>
      ))}
    </div>
  );
}

function Results({ report }: { report: Report }) {
  const [filter, setFilter] = useState<Severity | "all">("all");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  const { findings, observatory } = report;
  const count = (s: Severity) => findings.filter((f) => f.severity === s).length;
  const passed = count("pass");
  const filled = Math.round((passed / findings.length) * 20);
  const shown = findings
    .filter((f) => filter === "all" || f.severity === filter)
    .sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));

  return (
    <div ref={ref} className="mt-8 pt-6 rule">
      <div className="grid gap-6 md:grid-cols-2 items-start">
        <div>
          <h2 className="break-all">{report.host}</h2>
          {observatory ? (
            <>
              <p className="grade">{observatory.grade}</p>
              <a href={observatory.details_url} target="_blank" rel="noreferrer">
                Mozilla Observatory score: {observatory.score}
              </a>
            </>
          ) : (
            <p className="dim mt-3">Mozilla Observatory grade unavailable.</p>
          )}
          <p className="mt-4" role="img" aria-label={`${passed} of ${findings.length} checks passed`}>
            <span className="pass">{"█".repeat(filled)}</span>
            <span className="dim">{"░".repeat(20 - filled)}</span>
          </p>
          <p>
            {passed} of {findings.length} checks passed
          </p>
        </div>
        <Screenshot host={report.host} />
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter results">
        {(["all", ...order] as const).map((s) => (
          <button
            key={s}
            className="chip"
            aria-pressed={filter === s}
            disabled={s !== "all" && !count(s)}
            onClick={() => setFilter(s)}
          >
            {s === "all" ? `All ${findings.length}` : `${label[s]} ${count(s)}`}
          </button>
        ))}
      </div>

      <ul className="mt-4">
        {shown.map((f) => (
          <Row key={f.title} finding={f} />
        ))}
      </ul>
    </div>
  );
}

// WordPress mShots returns a 400px placeholder while the capture is being made.
function Screenshot({ host }: { host: string }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const timer = useRef<number>(undefined);
  const site = `https://${host}`;
  const src = `https://s.wordpress.com/mshots/v1/${encodeURIComponent(site)}?w=1200&h=750&r=${attempt}`;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <figure className="shot">
      <a href={site} target="_blank" rel="noreferrer" className="block aspect-[8/5] relative">
        {state !== "ready" && (
          <span className="absolute inset-0 grid place-items-center dim text-sm p-4 text-center">
            {state === "failed" ? "Screenshot unavailable. Open the site." : "Capturing screenshot…"}
          </span>
        )}
        {state !== "failed" && (
          <img
            src={src}
            alt={`Screenshot of ${host}`}
            className={`w-full h-full object-cover object-top ${state === "ready" ? "" : "opacity-0"}`}
            onError={() => setState("failed")}
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth > 400) setState("ready");
              else if (attempt < 8) timer.current = window.setTimeout(() => setAttempt(attempt + 1), 3000);
              else setState("failed");
            }}
          />
        )}
      </a>
      <figcaption>Screenshot by WordPress mShots</figcaption>
    </figure>
  );
}

function Row({ finding: f }: { finding: Finding }) {
  const [copied, setCopied] = useState(false);
  const head = (
    <>
      <span className={`${f.severity} whitespace-pre shrink-0`} title={label[f.severity]}>
        [{tag[f.severity]}]
      </span>
      <span className="flex-1 min-w-0">
        <strong>{f.title}</strong>
        <span className="block dim text-sm break-words">{f.detail}</span>
      </span>
    </>
  );
  if (!f.guide) return <li className="row flex gap-3">{head}</li>;
  const { guide } = f;
  return (
    <li className="row">
      <details>
        <summary className="flex gap-3 cursor-pointer">
          {head}
          <span className="fix shrink-0 amber text-sm">How to fix</span>
        </summary>
        <div className="mt-3 sm:ml-20">
          <ol className="list-decimal pl-5 space-y-1">
            {guide.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <pre>
            <code>{guide.example}</code>
          </pre>
          <button
            type="button"
            className="chip"
            onClick={() =>
              navigator.clipboard
                ?.writeText(guide.example)
                .then(() => setCopied(true))
                .catch(() => setCopied(false))
            }
          >
            {copied ? "Copied" : "Copy snippet"}
          </button>
          <p className="mt-2 text-sm dim">
            Then scan again. Go further with{" "}
            <a href={guide.tool.url} target="_blank" rel="noreferrer">
              {guide.tool.name}
            </a>
            .
          </p>
        </div>
      </details>
    </li>
  );
}
