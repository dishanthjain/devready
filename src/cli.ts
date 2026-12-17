#!/usr/bin/env node
import { Command, Option } from "commander";
import ora from "ora";
import { writeFile } from "node:fs/promises";
import { scan } from "./scan.js";
import { points, Severity } from "./core.js";
import { render } from "./report.js";
const cli = new Command()
  .name("devready")
  .version("1.0.0")
  .description("Know your project before you ship it.")
  .argument("[path]")
  .argument("[target]")
  .option("-q, --quiet", "Suppress stdout")
  .option("-v, --verbose", "Include every terminal check")
  .option("--no-color", "Disable ANSI styling")
  .option("--online", "Send npm dependency names to registry.npmjs.org")
  .option(
    "--exclude <pattern>",
    "Repeatable gitignore pattern",
    (p: string, prev: string[]) => [...prev, p],
    [],
  )
  .option("-o, --output <file>", "Create a new report file")
  .addOption(
    new Option("--format <type>").choices(["terminal", "json", "html"]),
  )
  .addOption(
    new Option("--severity <level>", "Minimum severity for exit 1")
      .choices(["critical", "high", "medium", "low"])
      .default("low"),
  )
  .addHelpText(
    "after",
    "\nExamples:\n  devready .\n  devready scan . --output ../report.html\n  devready check . --severity high --quiet",
  );
cli.exitOverride();
try {
  cli.parse();
} catch (e) {
  process.exit((e as { exitCode: number }).exitCode ? 2 : 0);
}
const [cmd, path] = cli.args;
const explicit = cmd === "scan" || cmd === "check";
if (!explicit && path !== undefined) {
  console.error("Expected scan or check followed by one directory.");
  process.exit(2);
}
const o = cli.opts();
const fmt =
  o.format ??
  (o.output?.endsWith(".html")
    ? "html"
    : o.output?.endsWith(".json")
      ? "json"
      : "terminal");
const spin =
  !o.quiet && fmt === "terminal" && process.stderr.isTTY && o.color
    ? ora("Inspecting project").start()
    : undefined;
try {
  const report = await scan(
    (explicit ? path : cmd) ?? ".",
    o.exclude,
    o.online,
  );
  spin?.stop();
  const body =
    render(
      report,
      fmt,
      o.verbose,
      !!process.stdout.isTTY && o.color && !o.output && !process.env.NO_COLOR,
    ) + "\n";
  if (o.output) await writeFile(o.output, body, { flag: "wx", mode: 0o600 });
  else if (!o.quiet) process.stdout.write(body);
  const level = Object.keys(points).find(
    (s) => s.toLowerCase() === o.severity,
  ) as Severity;
  process.exitCode = report.checks.some((c) => c.impact >= points[level])
    ? 1
    : 0;
} catch {
  spin?.stop();
  console.error(
    "Scan failed. Check directory access, exclusions and that the output path is new.",
  );
  process.exitCode = 3;
}
