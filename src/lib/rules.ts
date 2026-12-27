import db from "@/lib/db";

export type RuleStatus = "none" | "followed" | "broken";

export interface Rule {
  id: string;
  account_id: string;
  text: string;
  status: RuleStatus;
  created_at: string;
}

export interface Discipline {
  followed: number;
  broken: number;
  /** followed / (followed + broken) as a percentage; null when nothing is marked yet. */
  score: number | null;
}

export function getRules(accountId: string): Rule[] {
  const rows = db
    .prepare("SELECT * FROM rules WHERE account_id = ? ORDER BY created_at ASC")
    .all(accountId) as unknown as Rule[];
  // node:sqlite rows have a null prototype — spread into plain objects so
  // they can be passed from server components to client components.
  return rows.map((r) => ({ ...r }));
}

/**
 * Discipline score: every rule you mark followed pushes the score up,
 * every rule you mark broken pulls it down.
 */
export function computeDiscipline(rules: Rule[]): Discipline {
  const followed = rules.filter((r) => r.status === "followed").length;
  const broken = rules.filter((r) => r.status === "broken").length;
  const marked = followed + broken;
  return {
    followed,
    broken,
    score: marked > 0 ? (followed / marked) * 100 : null,
  };
}
