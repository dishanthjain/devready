import { opendir, open, lstat } from "node:fs/promises";
import { join } from "node:path";
import ignore from "ignore";
import { Audit } from "./core.js";
export const generated =
  /^(node_modules|\.git|dist|out|target|build|coverage|\.next|\.venv|venv|__pycache__|vendor|\.cache|\.gradle|\.nuxt|\.turbo)$/i;
const rules = [
  [
    "key",
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/,
    "Private key header",
  ],
  [
    "token",
    /\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_\w{50,}|AKIA[A-Z0-9]{16}|sk-(?:live-|proj-)?[\w-]{24,}|AIza[\w-]{35})/,
    "Provider credential pattern",
  ],
  [
    "database",
    /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:/]+:[^\s@]+@/i,
    "Embedded database credentials",
  ],
  [
    "literal",
    /\b(?:[\w-]{0,64}[_-])?(?:api[_-]?key|password|passwd|token|secret|accessToken|clientSecret)["']?\s*[:=]\s*["']?(?!\$|<|process\.|os\.|example|dummy|test|placeholder|changeme|your[_-]|x{5})[\w+./=-]{6,}/i,
    "Possible hardcoded credential",
  ],
  [
    "tls",
    /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0/,
    "Possible disabled TLS verification",
  ],
] as const;
export async function inventory(
  root: string,
  patterns: string[],
  audit: Audit,
) {
  const excluded = ignore().add(patterns);
  const imports = new Set<string>();
  const names = new Set<string>(),
    data = new Map<string, string>(),
    hits = new Set<string>();
  let files = 0,
    incomplete = 0,
    links = 0;
  async function walk(rel: string): Promise<void> {
    try {
      const directory = join(root, rel);
      // On Windows, Node 20 can report junctions as directories in opendir().
      // Check the entry itself before opening it, without following its target.
      if (rel && (await lstat(directory)).isSymbolicLink()) {
        links++;
        return;
      }
      for await (const entry of await opendir(directory)) {
        const name = entry.name,
          path = rel ? rel + "/" + name : name;
        if (
          generated.test(name) ||
          excluded.ignores(path + (entry.isDirectory() ? "/" : ""))
        )
          continue;
        if (entry.isSymbolicLink()) {
          links++;
          continue;
        }
        if (entry.isDirectory()) {
          await walk(path);
          continue;
        }
        if (!entry.isFile()) continue;
        names.add(path);
        try {
          const absolute = join(root, path),
            s = await lstat(absolute);
          if (!s.isFile() || s.size > 2097152) {
            incomplete++;
            continue;
          }
          const handle = await open(absolute, "r");
          try {
            const buf = await handle.readFile();
            if (buf.includes(0)) continue;
            const content = buf.toString();
            files++;
            if (/\.[cm]?[jt]sx?$/.test(name)) {
              for (const m of content.matchAll(
                /(?:^\s*import\s+|\bfrom\s+|\b(?:require|import)\(\s*)['"]((?:@[\w.-]+\/)?[\w-][\w.-]*)(?:\/[^'"]*)?['"]/gm,
              ))
                imports.add(m[1]);
            }
            if (
              !rel &&
              /^(package(-lock)?\.json|README\.md|LICEN[CS]E(?:\.\w+)?|requirements\.txt|composer\.json|go\.mod|Cargo\.toml)$/i.test(
                name,
              )
            )
              data.set(name, content);
            for (const [id, re] of rules) if (re.test(content)) hits.add(id);
          } finally {
            await handle.close();
          }
        } catch {
          incomplete++;
        }
      }
    } catch {
      if (!rel) throw Error();
      incomplete++;
    }
  }
  await walk("");
  for (const [id, , label] of rules)
    audit.add(
      "Security",
      "security." + id,
      id === "literal" || id === "tls" ? "High" : "Critical",
      hits.has(id) ? false : files ? true : null,
      label,
      "Pattern match only. Values and paths are withheld.",
      "Review " +
        label.toLowerCase() +
        " matches locally. Restore TLS or remove and rotate exposed credentials.",
    );
  audit.add(
    "Configuration",
    "coverage",
    "Low",
    !incomplete,
    "Readable files",
    incomplete +
      " inaccessible or oversized entries. " +
      links +
      " links ignored.",
    "Check permissions and inspect files over 2 MiB separately.",
  );
  return { names, data, files, imports };
}
export type Inventory = Awaited<ReturnType<typeof inventory>>;
