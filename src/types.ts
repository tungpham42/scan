export type Severity = "high" | "medium" | "low" | "pass";
export interface Finding {
  title: string;
  severity: Severity;
  detail: string;
}
export interface Report {
  host: string;
  findings: Finding[];
  observatory: { grade: string; score: number; details_url: string } | null;
}
