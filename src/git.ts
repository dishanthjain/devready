import { execFileSync } from "node:child_process";
import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";
import { Audit } from "./core.js";
import { generated } from "./files.js";
export async function git(root: string, a: Audit, ignoreFile: boolean) {
  let initialized = false,
    commit: boolean | null = null,
    clean: boolean | null = null,
    safe: boolean | null = null,
    tidy: boolean | null = null;
  const dir = join(root, ".git");
  const run = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "--no-optional-locks",
        "--no-pager",
        "--git-dir=" + dir,
        "--work-tree=" + root,
        "-c",
        "core.fsmonitor=false",
        "-c",
        "core.hooksPath=/dev/null",
        ...args,
      ],
      {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 10000,
        maxBuffer: 32 * 1024 * 1024,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          GIT_CONFIG_NOSYSTEM: "1",
          GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null",
          GIT_NO_LAZY_FETCH: "1",
          GIT_TERMINAL_PROMPT: "0",
        },
      },
    );
  try {
    const stat = await lstat(dir);
    initialized = stat.isDirectory() || stat.isFile();
    if (stat.isDirectory()) {
      const entries = await readdir(dir, { withFileTypes: true });
      if (entries.some((e) => e.isSymbolicLink() || e.name === "commondir"))
        throw Error();
      const keys = run(
        "config",
        "--no-includes",
        "--file",
        join(dir, "config"),
        "--name-only",
        "--list",
      );
      if (
        /^(include|filter\.|extensions\.|core\.(worktree|attributesfile|excludesfile|fsmonitor)|remote\..*\.promisor)/im.test(
          keys,
        )
      )
        throw Error();
      const files = run("ls-files", "-z").split("\0");
      safe = !files.some((p) =>
        /(^|\/)(\.env(?!\.(example|sample|template)$)(\..*)?|id_rsa|id_ed25519|.*\.(pem|key|p12))$/i.test(
          p,
        ),
      );
      tidy = !files.some((p) => p.split("/").some((c) => generated.test(c)));
      clean = !run("status", "--porcelain=v1", "--ignore-submodules=all");
      try {
        run("rev-parse", "--verify", "HEAD^{commit}");
        commit = true;
      } catch {
        commit = false;
      }
    }
  } catch {
    /* Missing Git or unsupported repository layout. */
  }
  a.add(
    "Git",
    "repository",
    "Medium",
    initialized,
    "Git repository",
    "Local history enables recovery.",
    "Initialize Git in the project root.",
  );
  a.add(
    "Git",
    "ignore",
    "Low",
    ignoreFile,
    "Ignore rules",
    "Generated and private files can be staged accidentally.",
    "Add a project .gitignore.",
  );
  a.add(
    "Git",
    "commit",
    "Medium",
    commit,
    "Initial commit",
    "History needs a baseline.",
    "Review staged files and commit them.",
  );
  a.add(
    "Git",
    "clean",
    "Low",
    clean,
    "Clean working tree",
    "Uncommitted changes may be absent from releases.",
    "Review git status before shipping.",
  );
  a.add(
    "Git",
    "generated",
    "Low",
    tidy,
    "Generated files untracked",
    "Build outputs can obscure changes.",
    "Review generated paths in the index.",
  );
  a.add(
    "Security",
    "tracked",
    "Critical",
    safe,
    "Sensitive paths untracked",
    "Git index names indicate possible private files, regardless of content exclusions.",
    "Review tracked environment and key files, remove sensitive entries and rotate secrets.",
  );
}
