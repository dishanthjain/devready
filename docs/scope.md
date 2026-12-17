# How to interpret results

Security has 30 points, configuration 15, documentation 15, dependencies 15, Git 10 and build 15. Failed Critical, High, Medium and Low rules deduct 30, 18, 9 and 4 respectively, capped at the category weight. Each pattern family counts once. Info and skipped checks have no weight. A category with no applicable weighted checks displays a dash. The overall percentage uses only applicable weights and rounds once. For example, losing 4 of 85 applicable points yields 95.

## Scope and privacy

- Scan one project root at a time. Source extensions and filenames suggest ecosystems. Manifests, documentation and licenses are evaluated at the root. Optional container and CI files are inventory signals. README keywords and license fingerprints require human review.
- npm analysis checks dependency declarations, static bare imports, competing locks and npm lockfile v2/v3 root metadata. Dynamic imports, aliases, workspaces and other package managers can limit accuracy. No dependency installation, vulnerability database lookup or script execution occurs.
- Offline by default. Only --online sends dependency names (including potentially private names) to the public npm registry. It compares latest versions with semver ranges, not installed versions. Review lookup failures in JSON.
- Text patterns include provider prefixes, password assignments, database URLs, private key headers and insecure TLS settings. A match cannot prove credential validity. Reports omit paths, matched values and source excerpts. Review files locally with a trusted editor. A clean scan cannot guarantee safety.
- Content scanning skips links, NUL-containing files, generated directories and files over 2 MiB. Inaccessible and oversized entries affect coverage. Git index checks still inspect tracked names under exclusions. Git status uses local Git with optional writes disabled and ignores submodules. Missing Git, linked worktrees and configurations with filters or includes may skip checks. Git metadata is trusted. Avoid concurrent file changes and use isolation for untrusted trees.
- Reports are written only to explicitly requested new files. Choose a trusted destination outside the scanned tree. Input arguments, including the selected root and report destination, are controlled by the caller.
