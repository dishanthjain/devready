# Contributing

Use Node 24 and npm. Fork, clone, run `npm ci`, then `npm test`. Add a temporary fixture for each rule and assert its failure and skip behavior. Run `npx prettier --write src tests` and `npm pack --dry-run` before opening a pull request.

Give each rule a stable ID. Keep output free of project data. Document changes to weights and network behavior. Follow the [code of conduct](CODE_OF_CONDUCT.md).
