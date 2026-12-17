import { realpath, lstat } from "node:fs/promises";
import { Audit } from "./core.js";
import { inventory } from "./files.js";
import { project } from "./project.js";
import { analyzeNode } from "./node.js";
import { git } from "./git.js";
export async function scan(
  path: string,
  exclude: string[] = [],
  online = false,
) {
  if (!(await lstat(path)).isDirectory()) throw Error();
  const root = await realpath(path);
  const audit = new Audit();
  const index = await inventory(root, exclude, audit);
  const types = project(index, audit);
  await analyzeNode(index, audit, online, types);
  await git(root, audit, index.names.has(".gitignore"));
  return audit.report(types, index.files);
}
