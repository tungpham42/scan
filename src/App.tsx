import { FormEvent, useState } from "react";
import type { Report, Severity } from "./types";

const order: Severity[] = ["high", "medium", "low", "pass"];
const label = {
  high: "High risk",
  medium: "Medium risk",
  low: "Low risk",
  pass: "Passed",
};
const color = {
  high: "border-red-600 text-red-700",
  medium: "border-amber-500 text-amber-700",
  low: "border-sky-500 text-sky-700",
  pass: "border-emerald-600 text-emerald-700",
};

export default function App() {
  const [url, setUrl] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function scan(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        body: JSON.stringify({ url }),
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

  const issues = report?.findings.filter((f) => f.severity !== "pass").length;

  return (
    <>
      <header className="bg-blue-950 text-white px-5 py-14">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-4xl sm:text-5xl">Is your website locked down?</h1>
          <p className="mt-3 text-blue-200">
            Check HTTPS, security headers and cookies. Nothing is attacked or
            changed.
          </p>
          <form
            onSubmit={scan}
            className="mt-8 flex flex-col sm:flex-row gap-2"
          >
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              aria-label="Website address"
              placeholder="example.com"
              className="flex-1 rounded px-4 py-3 text-slate-900"
            />
            <button
              disabled={busy}
              className="rounded bg-amber-400 px-6 py-3 font-semibold text-blue-950 disabled:opacity-60"
            >
              {busy ? "Scanning…" : "Scan website"}
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 py-8" aria-live="polite">
        {error && (
          <p role="alert" className="border-l-4 border-red-600 bg-white p-4">
            {error}
          </p>
        )}
        {report && (
          <>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl break-all">{report.host}</h2>
                <p>{issues} issue(s) found</p>
                {report.observatory ? (
                  <a
                    className="underline text-blue-800"
                    target="_blank"
                    rel="noreferrer"
                    href={report.observatory.details_url}
                  >
                    Mozilla Observatory score: {report.observatory.score}
                  </a>
                ) : (
                  <p>Mozilla Observatory grade unavailable.</p>
                )}
              </div>
              {report.observatory && (
                <div className="display shrink-0 -rotate-6 rounded-full border-4 border-blue-950 w-24 h-24 grid place-items-center text-4xl text-blue-950">
                  {report.observatory.grade}
                </div>
              )}
            </div>
            <ul className="mt-6 space-y-2">
              {[...report.findings]
                .sort(
                  (a, b) =>
                    order.indexOf(a.severity) - order.indexOf(b.severity),
                )
                .map((f) => (
                  <li
                    key={f.title}
                    className={`bg-white border-l-4 p-4 ${color[f.severity]}`}
                  >
                    <div className="flex justify-between gap-3">
                      <strong className="text-slate-900">{f.title}</strong>
                      <span className="text-sm shrink-0">
                        {label[f.severity]}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 break-words">
                      {f.detail}
                    </p>
                    {f.guide && (
                      <details className="mt-2 text-slate-700">
                        <summary className="cursor-pointer font-semibold text-blue-800">
                          How to fix
                        </summary>
                        <ol className="mt-2 list-decimal pl-5 space-y-1">
                          {f.guide.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                        <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-3 text-sm">
                          <code>{f.guide.example}</code>
                        </pre>
                        <p className="mt-2 text-sm">
                          Then scan again. Go further with{" "}
                          <a
                            className="underline text-blue-800"
                            target="_blank"
                            rel="noreferrer"
                            href={f.guide.tool.url}
                          >
                            {f.guide.tool.name}
                          </a>
                          .
                        </p>
                      </details>
                    )}
                  </li>
                ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
