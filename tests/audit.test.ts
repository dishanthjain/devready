import { describe, it, expect, afterEach } from "vitest";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  chmodSync,
  symlinkSync,
  mkdirSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { scan } from "../src/scan.js";
import { render } from "../src/report.js";
import { Audit, Report } from "../src/core.js";
const roots: string[] = [];
function fixture(files: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "devready-"));
  roots.push(dir);
  for (const [name, value] of Object.entries(files))
    writeFileSync(join(dir, name), value);
  return dir;
}
afterEach(() => {
  for (const dir of roots.splice(0))
    rmSync(dir, { recursive: true, force: true });
});
const check = (r: Report, id: string) => r.checks.find((c) => c.id === id)!;
const cli = (...args: string[]) =>
  spawnSync(process.execPath, [resolve("dist/cli.js"), ...args], {
    encoding: "utf8",
  });
function git(dir: string, ...args: string[]) {
  return execFileSync(
    "git",
    [
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { cwd: dir },
  );
}
describe("detection", () => {
  it.each([
    ["Python", "app.py"],
    ["Rust", "Cargo.toml"],
    ["PHP", "composer.json"],
    ["Java", "pom.xml"],
    ["C/C++", "app.cpp"],
    ["Go", "go.mod"],
    [".NET", "app.csproj"],
    ["Angular", "angular.json"],
    ["Vue", "app.vue"],
    ["Next.js", "next.config.js"],
    ["React", "app.jsx"],
    ["Generic", "notes"],
  ])("%s", async (type, name) => {
    expect((await scan(fixture({ [name]: "" }))).projects).toContain(type);
  });
});
it("distinguishes optional files and invalid JSON", async () => {
  const r = await scan(fixture({ "package.json": "{", "README.md": "# Hi" }));
  expect(check(r, "package").status).toBe("failed");
  expect(check(r, "scripts").status).toBe("skipped");
  expect(check(r, "docs.usage").status).toBe("failed");
  expect(check(r, "docker").impact).toBe(0);
  expect(new Set(r.checks.map((c) => c.id)).size).toBe(r.checks.length);
});
it("checks lock drift, scripts and imports without executing code", async () => {
  const dir = fixture({
    "package.json": JSON.stringify({
      scripts: {
        test: "node -e \"require('fs').writeFileSync('ran',1)\"",
        build: 5,
      },
      dependencies: { a: 42, b: "^2" },
    }),
    "package-lock.json": '{"lockfileVersion":3,"packages":{"":{}}}',
    "main.ts": "import x " + "from " + "'missing'",
  });
  const r = await scan(dir);
  for (const id of ["declarations", "consistency", "imports", "scripts"])
    expect(check(r, id).status).toBe("failed");
  expect(readdirSync(dir)).not.toContain("ran");
});
const fake = "synthetic" + "Value123";
it("redacts all output formats and flags tracked files", async () => {
  const dir = fixture({
    ".env": "PASSWORD=" + fake,
    "app.js":
      "mysql://dev:" +
      fake +
      "@server\n-----BEGIN " +
      "PRIVATE KEY-----\n" +
      "ghp_" +
      "a".repeat(36),
  });
  git(dir, "init");
  git(dir, "add", ".");
  const r = await scan(dir);
  for (const id of [
    "tracked",
    "security.literal",
    "security.key",
    "security.database",
    "security.token",
    "clean",
    "commit",
  ])
    expect(check(r, id).status).toBe("failed");
  for (const fmt of ["html", "json", "terminal"])
    expect(render(r, fmt, true)).not.toContain(fake);
  expect(cli("check", dir, "--quiet").status).toBe(1);
});
it("does not follow links or traverse excluded directories", async () => {
  const root = fixture(),
    other = fixture({ data: "password=" + fake });
  symlinkSync(other, join(root, "linked"), "junction");
  for (const d of ["node_modules", "build", "internal"]) {
    mkdirSync(join(root, d));
    writeFileSync(join(root, d, "file"), "password=" + fake);
  }
  expect((await scan(root, ["internal/"])).files).toBe(0);
  await expect(scan(join(root, "linked"))).rejects.toThrow();
});
it("reads nested files but skips a junction to another project", async () => {
  const root = fixture();
  const outside = fixture({ data: "password=" + fake });
  const nested = join(root, "nested folder");
  mkdirSync(nested);
  writeFileSync(join(nested, "notes.txt"), "ordinary text");
  symlinkSync(outside, join(nested, "linked"), "junction");

  const report = await scan(root);
  expect(report.files).toBe(1);
  expect(check(report, "security.literal").status).toBe("passed");
  expect(check(report, "coverage").explanation).toContain("1 links ignored");
});
it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "reports inaccessible files",
  async () => {
    const root = fixture({ hidden: "text" });
    chmodSync(join(root, "hidden"), 0);
    expect(check(await scan(root), "coverage").status).toBe("failed");
  },
);
it("caps penalties and excludes skipped categories", () => {
  const a = new Audit();
  a.add("Security", "a", "Critical", false, "", "", "");
  a.add("Git", "b", "Low", true, "", "", "");
  a.add("Build", "c", "High", null, "", "", "");
  expect(a.report([], 1).score).toBe(25);
});
it("checks a clean repository and leaves it unchanged", async () => {
  const root = fixture({
    ".gitignore": "dist/",
    LICENSE: "MIT",
    "README.md":
      "# Example\nThis project demonstrates a complete TypeScript application.\nInstallation Usage Features Examples License Contributing",
    "package.json": '{"scripts":{"test":"node --test"}}',
  });
  git(root, "init");
  git(root, "add", ".");
  git(root, "commit", "-m", "Initial");
  const snapshot = () =>
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => [f.name, readFileSync(join(f.parentPath, f.name), "hex")]);
  const before = snapshot();
  const result = cli(root, "--format", "json");
  expect(result.status).toBe(0);
  const r = JSON.parse(result.stdout);
  expect(r.score).toBe(100);
  expect(check(r, "license").description).toContain("MIT");
  const file = join(fixture(), "report.html");
  expect(cli("scan", root, "--output", file).status).toBe(0);
  expect(readFileSync(file, "utf8")).toContain("Critical findings");
  expect(cli(root, "--output", file).status).toBe(3);
  expect(snapshot()).toEqual(before);
});
it("distinguishes invalid options from execution errors", () => {
  expect(cli("--format", "xml").status).toBe(2);
  expect(cli(join(fixture(), "absent")).status).toBe(3);
  expect(cli("--version").stdout.trim()).toBe("1.0.0");
});
