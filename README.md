# ![DevReady — Know your project before you ship it.](docs/assets/banner.png)

[![Version 1.0.0](https://img.shields.io/badge/version-1.0.0-69efb2)](package.json)
[![Node.js 20 or newer](https://img.shields.io/badge/node.js-20%2B-69efb2)](package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-69efb2)](LICENSE)
[![CI status](https://github.com/dishanthjain/devready/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dishanthjain/devready/actions/workflows/ci.yml)

**DevReady** checks a local project for problems that are easy to miss before a release.
Run `devready .` to spot a tracked environment file, a stale npm lockfile, or a missing test command.
Each finding includes a suggested fix. The default scan works offline without an account.

[Install](#installation) · [Quick start](#quick-start) · [Demo](#demo) · [Scoring](#health-score) · [CLI options](#configuration) · [Issues](https://github.com/dishanthjain/devready/issues)

## Key features

- **Security** · Look for credential patterns, private key headers, disabled TLS verification and risky shell commands.
- **Git hygiene** · Check for a first commit, uncommitted changes, tracked generated files and sensitive filenames.
- **Project setup** · Find missing manifests, environment examples and gaps in the README or license information.
- **Node.js readiness** · Compare imports, dependency declarations and lock metadata. Inspect build and test scripts without executing them.
- **Reporting** · Read a terminal summary, save an offline HTML report or use JSON and exit codes in CI.

## Demo

A small Node.js project called Orbit has a working CLI but no test command.
Here’s the actual output of `devready scan .` in that repository.

![Orbit scan scoring 91 out of 100 with one Medium finding for a missing test command](docs/assets/scan.png)

We added a conversion test, set the test script to `node --test`, ran the test separately and committed both changes.
[See the second scan](#sample-output) and [how those nine points were calculated](#health-score).

## How DevReady works

![Inspect files and Git, apply project checks, calculate a weighted score, then render a report](docs/assets/workflow.png)

DevReady walks one directory tree and uses filenames, extensions and package metadata to identify project types.
It checks the root configuration, reads local Git state and scores applicable checks.
Scanning leaves project files alone. Only an explicit output path creates a report file.

## Installation

Use **Node.js 20 or newer**, npm and Git. Node.js 24 is a good starting point.
Install this project from source. The unscoped `devready` package on npm belongs to another publisher.

```sh
git clone https://github.com/dishanthjain/devready.git
cd devready
npm ci
npm run build
npm link
devready --version
```

`npm link` puts the command on your npm executable path and links it to this checkout.
To avoid a global link, skip the last two lines and run `node dist/cli.js .` from the checkout instead.

## Quick start

In the directory you want to inspect, run the first command for a summary or the second to see every check.

```sh
devready .
devready scan . --verbose
```

Start with Critical and High findings. After reviewing the suggested fixes, make changes yourself and scan again.
A scan with findings can return exit code `1` even when the report was generated successfully.

## Example commands

```sh
# Review a subdirectory as its own project
devready scan ./src

# Keep terminal output free of color codes
devready . --no-color

# Fail a CI step only for High or Critical findings, or a CLI error
devready check . --severity high --quiet

# See all options
devready --help
```

`scan` and `check` run the same audit. Both default to the current directory.
Use the repository root for a full review. A subdirectory scan can miss the parent manifest and Git history.

## Sample output

The second Orbit scan found a test command. Six checks still show as skipped.
DevReady checks the script definition. Run your test suite separately to verify behavior.

![Orbit after adding a test command, scoring 100 out of 100 with zero findings and six skipped checks](docs/assets/report.png)

<details>
<summary>Read the second terminal report as text</summary>

```text
DevReady · Node.js   100/100
6 text files · 2026-12-17T16:55:47.990Z · v1.0.0

  Security          100/100
  Configuration     100/100
  Documentation     100/100
  Dependencies      100/100
  Git               100/100
  Build             100/100

passed   Low      Readable files
  0 inaccessible or oversized entries. 0 links ignored.
0 findings · 6 skipped
```

</details>

## Health score

| Category | Maximum points |
| :--- | ---: |
| Security | 30 |
| Configuration | 15 |
| Documentation | 15 |
| Dependencies | 15 |
| Git | 10 |
| Build | 15 |

A failed check deducts **30** for Critical, **18** for High, **9** for Medium or **4** for Low.
Deductions stop at the category maximum. Informational and skipped checks cost nothing.
Categories without an applicable weighted check display a dash and drop out of the calculation.

The overall score is **100 × remaining points ÷ available points**, rounded to the nearest integer.
Each category also displays its own percentage.

In Orbit’s first scan, one Medium finding left 6 of 15 Build points.
That’s **40/100 for Build** and **91/100 overall** because all six categories applied.
A score of 100 only covers the checks that ran.

## Supported project types and languages

| Project | What DevReady looks for |
| :--- | :--- |
| Node.js, JavaScript, TypeScript | Source files, package metadata, scripts, imports and lockfiles |
| React, Next.js, Vue, Angular | Framework dependencies, source extensions or configuration files |
| Python, Java, C/C++ | Source files and setup files such as `pyproject.toml`, `pom.xml` or `CMakeLists.txt` |
| Rust, Go, PHP, .NET | Source files, manifests, project files or solutions |
| Generic | Shared security, documentation, configuration and Git checks |

A project can match several types. Detailed dependency analysis focuses on npm.
Scan individual package roots in a monorepo. The import check skips root manifests with workspaces.

## Configuration

Use command-line flags for each run. DevReady has no project configuration file.

| Option | Behavior and default |
| :--- | :--- |
| `--format` | `terminal` by default. Also accepts `json` or `html`. |
| `-o`, `--output` | Write a new file instead of stdout. A lowercase `.json` or `.html` suffix selects the format unless explicitly set. |
| `--severity` | Exit threshold of `low` by default. Also accepts `medium`, `high` or `critical`. Scores and displayed findings stay the same. |
| `--exclude` | Add one ignore pattern. Repeat for more. No custom patterns by default. |
| `-q`, `--quiet` | Suppress stdout. Explicit report files are still written. |
| `-v`, `--verbose` | Expand the default terminal summary to show every check. |
| `--no-color` | Disable terminal styling. Color normally depends on the terminal. |
| `--online` | Opt in to npm registry lookups. Off by default. |
| `-h`, `--help` | Show help and examples. |
| `-V`, `--version` | Print the installed CLI version. |

**Exit codes** · `0` no findings at the threshold · `1` qualifying findings · `2` invalid arguments · `3` scan or output error.

## Excluding files and directories

Quote patterns so the shell passes them through unchanged. Use forward slashes and gitignore syntax.

```sh
devready scan . --exclude "fixtures/" --exclude "*.min.js"
```

DevReady skips common generated directories such as `node_modules`, `.git`, `dist`, `build` and `coverage`.
It does not automatically load your `.gitignore`. Git index checks still inspect tracked names under excluded paths.

## JSON and HTML reports

```sh
devready scan . --format json
devready scan . --output ../health.json
devready scan . --output ../health.html
```

Choose a new filename in a writable directory. Existing files are never replaced.
Open the HTML file offline or read the JSON fields `score`, `scores` and `checks`.
Each check includes an ID, severity, status, explanation, suggested fix and uncapped point impact.

## Secret detection and security limitations

DevReady looks for patterns such as provider token prefixes, database URLs with embedded credentials and password assignments.
Reports omit matched values, source excerpts and file paths. Review matches locally and rotate exposed credentials immediately.

- Patterns can miss real secrets and flag harmless examples. They cannot verify whether a credential works.
- The walker skips symbolic links, NUL-containing files and files over 2 MiB. Review coverage warnings and skipped checks.
- A Windows Node.js 20 CI run counted an unexpected file in the junction and exclusion test. Use isolation for untrusted trees and avoid relying on exclusions as an access control.
- `--online` sends eligible dependency names, including potentially private names, to the public npm registry.
  It compares the latest release with declared version ranges. It does not check installed versions or known vulnerabilities.

See [scan scope and limitations](docs/scope.md) for Git configuration restrictions and coverage details.

## Development setup

Follow [Installation](#installation) through the build step. Edit the TypeScript in `src/` and rebuild before using the linked CLI.

```sh
npm run build
node dist/cli.js .
```

## Running tests

```sh
npm test
npm pack --dry-run
```

The test command compiles the CLI and runs Vitest against temporary projects.
The dry run lists package contents without publishing.
[GitHub Actions](.github/workflows/ci.yml) runs the checks on Linux, macOS and Windows with Node.js 20, 22 and 24.

## Project structure

| Path | Responsibility |
| :--- | :--- |
| [cli.ts](src/cli.ts) · [scan.ts](src/scan.ts) | Parse arguments and coordinate the scan |
| [files.ts](src/files.ts) · [git.ts](src/git.ts) | Walk files, match security patterns and read Git state |
| [project.ts](src/project.ts) · [node.ts](src/node.ts) | Detect projects and review documentation, dependencies and scripts |
| [core.ts](src/core.ts) · [report.ts](src/report.ts) | Score checks and render reports |
| [tests](tests/) · [docs](docs/) | Temporary fixtures, integration tests and scanner scope |

## Roadmap

Planned work includes nested workspace support, Python dependency checks and privacy controls for more precise finding locations.

## Contributing

[Open an issue](https://github.com/dishanthjain/devready/issues) with a minimal synthetic example or propose a new check.
Include passing, failing and skipped cases where relevant.
Read the [contribution guide](CONTRIBUTING.md) and [code of conduct](CODE_OF_CONDUCT.md).

## Security policy

Follow the [security policy](SECURITY.md) to report a vulnerability privately.
Keep credentials and exploit details out of public issues.

## License

Released under the [MIT License](LICENSE).

## Author

[Dishanth Jain](https://github.com/dishanthjain) · [Repository](https://github.com/dishanthjain/devready) · [Changelog](CHANGELOG.md)

[Project logo](docs/assets/logo.svg) · [Social preview](docs/assets/social-preview.png)
