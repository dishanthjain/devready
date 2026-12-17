import { isBuiltin } from "node:module";
import { z } from "zod";
import semver from "semver";
import { Audit } from "./core.js";
import type { Inventory } from "./files.js";
const groups = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
const dictionary = z.record(z.string(), z.unknown());
function parse(raw?: string) {
  try {
    return dictionary.parse(JSON.parse(raw ?? ""));
  } catch {
    return undefined;
  }
}
export async function analyzeNode(
  { names, data, imports }: Inventory,
  a: Audit,
  online: boolean,
  types: string[],
) {
  const pkg = parse(data.get("package.json"));
  a.add(
    "Dependencies",
    "package",
    "High",
    names.has("package.json") ? !!pkg : null,
    "Valid package.json",
    "Invalid JSON prevents dependency inspection.",
    "Provide a JSON object.",
  );
  const deps = new Map<string, string>();
  let valid = true,
    consistent = true;
  if (pkg)
    for (const group of groups) {
      if (!(group in pkg)) continue;
      const obj = dictionary.safeParse(pkg[group]);
      if (!obj.success) {
        valid = false;
        continue;
      }
      for (const [name, value] of Object.entries(obj.data)) {
        if (
          !/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name) ||
          typeof value !== "string" ||
          !value.trim() ||
          (!semver.validRange(value) &&
            !/^([a-zA-Z][\w.-]*|(?:workspace|file|git.*|https?|npm|link|github):.+|\.{1,2}\/.*|[\w.-]+\/[\w.-]+)$/.test(
              value,
            ))
        ) {
          valid = false;
          continue;
        }
        if (
          deps.has(name) &&
          group === "devDependencies" &&
          deps.get(name) !== value
        )
          consistent = false;
        deps.set(name, value);
      }
    }
  const missing = [...imports].filter(
    (name) => !isBuiltin(name) && name !== pkg?.name && !deps.has(name),
  );
  a.add(
    "Dependencies",
    "imports",
    "Low",
    pkg && imports.size && !pkg.workspaces ? missing.length === 0 : null,
    "Possible undeclared imports",
    missing.length +
      " bare import names absent from the root manifest. Aliases may be local.",
    "Compare imports with dependencies and configured aliases.",
  );
  const lockfiles = [
    "package-lock.json",
    "npm-shrinkwrap.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "bun.lock",
    "bun.lockb",
  ].filter((f) => names.has(f));
  const lock = parse(data.get("package-lock.json"));
  if (names.has("package-lock.json")) {
    if (!lock || !lock.lockfileVersion) consistent = false;
    else if (pkg && Number(lock.lockfileVersion) >= 2) {
      const root = parse(JSON.stringify((lock.packages as any)?.[""]));
      if (!root) consistent = false;
      else
        for (const group of groups) {
          const entries = (v: unknown) =>
            JSON.stringify(Object.entries(v ?? {}).sort());
          if (entries(root[group]) !== entries(pkg[group])) consistent = false;
        }
    }
  }
  a.add(
    "Dependencies",
    "declarations",
    "High",
    pkg ? valid : null,
    "Dependency declarations",
    "Names and references must be usable.",
    "Check dependency maps, package names and version ranges.",
  );
  a.add(
    "Dependencies",
    "lock",
    "Medium",
    deps.size ? !!lockfiles.length : null,
    "Lockfile",
    "Pinned resolutions improve reproducible installs.",
    "Generate and commit the chosen package manager lockfile for applications.",
  );
  a.add(
    "Dependencies",
    "consistency",
    "Medium",
    pkg ? consistent && lockfiles.length <= 1 : null,
    "Consistent dependencies",
    "Multiple locks, conflicting declarations or stale npm metadata can cause drift.",
    "Reconcile declarations and refresh the intended lockfile.",
  );
  const scripts = dictionary.safeParse(pkg?.scripts ?? {});
  const s = scripts.data ?? {};
  const usable = (v: unknown) => typeof v === "string" && !!v.trim();
  a.add(
    "Build",
    "scripts",
    "Medium",
    pkg ? scripts.success && Object.values(s).every(usable) : null,
    "Valid scripts",
    "Script entries should be nonempty strings.",
    "Correct the scripts object.",
  );
  a.add(
    "Build",
    "test",
    "Medium",
    pkg
      ? usable(s.test) && !/no test specified|^exit 0$/.test(String(s.test))
      : null,
    "Test command",
    "Default npm tests provide no coverage.",
    "Configure a real test runner.",
  );
  a.add(
    "Build",
    "build",
    "Medium",
    pkg &&
      (names.has("tsconfig.json") ||
        types.includes("Next.js") ||
        deps.has("vite") ||
        "build" in s)
      ? usable(s.build)
      : null,
    "Build command",
    "Compiled projects need repeatable build steps.",
    "Document or define a build script.",
  );
  a.add(
    "Security",
    "script-risk",
    "High",
    pkg
      ? !Object.values(s).some(
          (v) =>
            typeof v === "string" &&
            /\b(curl|wget)\b[^|]*\|\s*(sh|bash|node)\b|rm\s+-rf\s+\/(?:\s|$)/i.test(
              v,
            ),
        )
      : null,
    "Risky shell commands",
    "Remote shell pipelines or destructive commands require review.",
    "Use verified local tools and scoped paths.",
  );
  let outdated = 0,
    checked = 0,
    errors = 0;
  if (online)
    for (const [name, range] of deps) {
      if (!semver.validRange(range)) continue;
      try {
        const res = await fetch(
          "https://registry.npmjs.org/" + encodeURIComponent(name) + "/latest",
          { redirect: "error", signal: AbortSignal.timeout(5000) },
        );
        const { version } = z
          .object({ version: z.string() })
          .parse(await res.json());
        if (!res.ok || !semver.valid(version)) throw Error();
        checked++;
        if (semver.gtr(version, range)) outdated++;
      } catch {
        errors++;
      }
    }
  a.add(
    "Dependencies",
    "online",
    "Low",
    checked ? !outdated : null,
    "Newer npm releases",
    outdated +
      " above declared ranges across " +
      checked +
      " lookups. " +
      errors +
      " failed.",
    "Review release notes before updating constraints.",
  );
}
