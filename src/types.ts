export type Severity = "high" | "medium" | "low" | "pass";
export interface Guide {
  summary: string;
  steps: string[];
  example: string;
  tool: { name: string; url: string };
}
export interface Finding {
  title: string;
  severity: Severity;
  detail: string;
  guide?: Guide;
}
export interface Report {
  host: string;
  findings: Finding[];
  observatory: { grade: string; score: number; details_url: string } | null;
}
