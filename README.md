# DevReady

**Know your project before you ship it.**

DevReady is a local TypeScript CLI for reviewing a repository before sharing it. Check a working tree, inspect the reasons behind its score and save an offline report without an account.

## Features

- Detect Node.js, React, Next.js, Vue, Angular, Python, Java, C/C++, Rust, Go, PHP, .NET and generic projects.
- Flag possible credentials, unsafe TLS settings, risky scripts and sensitive tracked files without printing matched values.
- Inspect configuration, Git history and status, README sections and common license texts.
- Check npm declarations, imports, lock consistency and build/test scripts. Other ecosystems receive file-based checks.
- Review weighted scores in the terminal, JSON or standalone HTML.

## Installation

Use Node.js 20 or newer, npm and Git. The unscoped npm package named devready belongs to another publisher. Install this project from source.

```sh
git clone https://github.com/dishanthjain/devready.git
cd devready
npm ci
npm run build
npm link
devready --version
```

Alternatively replace devready with `node dist/cli.js` from the checkout.

## Usage and examples

```sh
devready .
devready scan ./my-project --verbose
devready check . --severity high --quiet
devready scan . --format json
devready scan . --format html --output ../report.html
devready . --exclude "fixtures/" --exclude "*.min.js" --no-color
devready --help
```

Both scan and check run the same audit and default to the current directory. Exit codes are 0 for no qualifying findings, 1 for findings, 2 for invalid options or arguments and 3 for execution or output errors. The severity threshold (low, medium, high or critical) controls exit status only. Quiet suppresses stdout. Verbose includes passed and skipped terminal checks. Output infers JSON or HTML from the extension and refuses overwrites. Use --online only if disclosing npm dependency names is acceptable.

### Example reports

Representative terminal excerpt for a clean Node.js package without dependencies

```text
DevReady · Node.js   100/100
  Security          100/100
  Configuration     100/100
  Documentation     100/100
```

JSON category excerpt

```json
{"category":"Git","weight":10,"score":60}
```

Open the generated HTML locally for grouped findings and suggestions. See [scoring, exclusions and limitations](docs/scope.md).

## Architecture and development

The Commander entry in src/cli.ts calls scan.ts. files.ts walks the tree, project.ts evaluates documentation and configuration, node.ts handles npm and git.ts reads repository state. core.ts scores checks and report.ts renders them.

Run `npm ci`, `npm test` (includes compilation) and `npm pack --dry-run`. Tests create isolated temporary directories. See [contributing](CONTRIBUTING.md) and [security](SECURITY.md).

## Roadmap

Add nested workspace support, Python dependency analysis and more precise source locations with privacy controls.

## License

[MIT](LICENSE)
