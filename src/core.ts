export const weights = {
  Security: 30,
  Configuration: 15,
  Documentation: 15,
  Dependencies: 15,
  Git: 10,
  Build: 15,
};
export type Category = keyof typeof weights;
export const points = { Critical: 30, High: 18, Medium: 9, Low: 4, Info: 0 };
export type Severity = keyof typeof points;
export class Audit {
  checks: {
    id: string;
    category: Category;
    severity: Severity;
    status: string;
    description: string;
    explanation: string;
    fix: string;
    impact: number;
  }[] = [];
  add(
    category: Category,
    id: string,
    severity: Severity,
    result: boolean | null,
    description: string,
    explanation: string,
    fix: string,
  ) {
    this.checks.push({
      category,
      id,
      severity,
      status:
        result === null
          ? "skipped"
          : result
            ? "passed"
            : severity === "Info"
              ? "info"
              : "failed",
      description,
      explanation,
      fix,
      impact: result === false ? points[severity] : 0,
    });
  }
  report(projects: string[], files: number) {
    let total = 0,
      available = 0;
    const scores = Object.entries(weights).map(([category, weight]) => {
      const applicable = this.checks.filter(
        (c) =>
          c.category === category &&
          c.status !== "skipped" &&
          c.severity !== "Info",
      );
      const lost = Math.min(
        weight,
        applicable.reduce((s, c) => s + c.impact, 0),
      );
      if (applicable.length) {
        total += weight - lost;
        available += weight;
      }
      return {
        category,
        weight,
        score: applicable.length
          ? Math.round((100 * (weight - lost)) / weight)
          : null,
      };
    });
    return {
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      projects,
      files,
      score: available ? Math.round((total * 100) / available) : null,
      scores,
      checks: this.checks,
    };
  }
}
export type Report = ReturnType<Audit["report"]>;
