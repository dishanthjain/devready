import { Audit } from "./core.js";
import type { Inventory } from "./files.js";
const ecosystems: [string, RegExp, string][] = [
  ["Node.js", /^(package\.json|.*\.[cm]?[jt]sx?)$/, "package.json"],
  [
    "Python",
    /^(pyproject\.toml|requirements.txt|setup.py|Pipfile|.*\.py)$/,
    "pyproject.toml requirements.txt setup.py Pipfile",
  ],
  [
    "Java",
    /^(pom.xml|build.gradle(.kts)?|.*\.java)$/,
    "pom.xml build.gradle build.gradle.kts",
  ],
  [
    "C/C++",
    /^(CMakeLists.txt|.*\.(c|cc|cpp|cxx|hpp|h))$/,
    "CMakeLists.txt Makefile meson.build",
  ],
  ["Rust", /^(Cargo.toml|.*\.rs)$/, "Cargo.toml"],
  ["Go", /^(go.mod|.*\.go)$/, "go.mod"],
  ["PHP", /^(composer.json|.*\.php)$/, "composer.json"],
  [".NET", /.*\.(cs|fs|vb|csproj|fsproj|vbproj|sln)$/, ""],
];
export function project({ names, data }: Inventory, a: Audit) {
  const paths = [...names],
    has = (re: RegExp) => paths.some((p) => re.test(p));
  const types: string[] = [];
  for (const [type, re, configs] of ecosystems) {
    if (!has(re)) continue;
    types.push(type);
    a.add(
      "Configuration",
      "manifest." + type,
      "Low",
      configs
        ? configs.split(" ").some((p) => names.has(p))
        : has(/\.(csproj|fsproj|vbproj|sln)$/),
      type + " project configuration",
      "Standalone sources can work without a manifest.",
      "Document setup or add a suitable project manifest.",
    );
  }
  const pkg = data.get("package.json") ?? "";
  for (const [type, re, config] of [
    ["Next.js", /"next"\s*:/, /^next\.config\./],
    ["React", /"react"\s*:/, /\.jsx$/],
    ["Vue", /"vue"\s*:/, /\.vue$/],
    ["Angular", /"@angular\/core"\s*:/, /^angular\.json$/],
  ] as const)
    if (re.test(pkg) || has(config)) types.push(type);
  for (const [id, label, re, relevant] of [
    [
      "typescript",
      "TypeScript configuration",
      /^tsconfig.*\.json$/,
      has(/\.tsx?$/),
    ],
    ["env", "Environment example", /^\.env\.example$/, has(/^\.env($|\.)/)],
    ["docker", "Dockerfile", /^Dockerfile$/, true],
    ["compose", "Compose configuration", /^(docker-)?compose\.ya?ml$/, true],
    [
      "ci",
      "Continuous integration",
      /^(\.github\/workflows\/.+\.ya?ml|\.gitlab-ci.yml|Jenkinsfile|\.circleci\/config.yml)$/,
      true,
    ],
  ] as const)
    a.add(
      "Configuration",
      id,
      id === "env" ? "Low" : "Info",
      relevant ? has(re) : null,
      label,
      "Optional tooling depends on the deployment target.",
      "If relevant, document " + label + " without private values.",
    );
  const readme = Array.from(data).find(([p]) => /^readme.md$/i.test(p))?.[1];
  a.add(
    "Documentation",
    "readme",
    "High",
    !!readme,
    "README.md",
    "New users need a starting point.",
    "Write a README with a working quick start.",
  );
  for (const [id, re, fix] of [
    [
      "description",
      /^[^#\s].{24}/m,
      "Explain the problem and intended audience.",
    ],
    [
      "install",
      /install|getting started|setup|quick start/i,
      "Show prerequisites and installation commands.",
    ],
    ["usage", /usage|how to use|quick start/i, "Show a typical invocation."],
    ["features", /features|capabilities/i, "List the main capabilities."],
    ["examples", /example|`{3}/i, "Include sample input and expected output."],
    [
      "stack",
      /technolog|stack|built with|node\.js|python|rust|typescript/i,
      "Name relevant runtimes and versions.",
    ],
    ["license", /licen[cs]e/i, "Link to the license terms."],
    ["contribute", /contribut/i, "Explain how to propose changes."],
  ] as const)
    a.add(
      "Documentation",
      "docs." + id,
      "Low",
      readme ? re.test(readme) : null,
      "README " + id,
      "Heuristic based on common wording.",
      fix,
    );
  const license = Array.from(data).find(([p]) =>
    /^licen[cs]e(\.|$)/i.test(p),
  )?.[1];
  const kind = (
    [
      ["MIT", /permission is hereby granted, free of charge/i],
      ["Apache-2.0", /apache license\s+version 2\.0/i],
      ["GPL-3.0", /GNU GENERAL PUBLIC LICENSE\s+Version 3/i],
      ["BSD-3-Clause", /neither the name/i],
      ["BSD-2-Clause", /redistribution and use in source/i],
      ["ISC", /permission to use, copy, modify, and\/or distribute/i],
      ["MPL-2.0", /mozilla public license version 2/i],
    ] as const
  ).find(
    ([id, re]) => license && (re.test(license) || license.trim() === id),
  )?.[0];
  a.add(
    "Documentation",
    "license",
    "Medium",
    !!license,
    "License file" + (kind ? " · " + kind : license ? " · unrecognized" : ""),
    "Text matching cannot establish ownership or legal terms.",
    "Confirm rights with the owner before adding license terms.",
  );
  return types.length ? types : ["Generic"];
}
