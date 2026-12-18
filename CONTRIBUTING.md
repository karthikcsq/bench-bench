# Contributing to Bench-Bench

Anyone with a GitHub account can [open an issue](https://github.com/karthikcsq/bench-bench/issues/new/choose). Choose a form and GitHub adds its label automatically. Only repository collaborators can open pull requests.

| What do you want to do? | Label |
| --- | --- |
| [Suggest a benchmark or a newer release](https://github.com/karthikcsq/bench-bench/issues/new?template=01-benchmark.yml) | `benchmark request` |
| [Question a scoring rule, weight or statistical method](https://github.com/karthikcsq/bench-bench/issues/new?template=02-methods.yml) | `methods` |
| [Report a website problem or suggest an interface change](https://github.com/karthikcsq/bench-bench/issues/new?template=03-site.yml) | `site` |
| [Correct a specific benchmark score or audit finding](https://github.com/karthikcsq/bench-bench/issues/new?template=04-correction.yml) | `rating correction` |

Search [existing issues](https://github.com/karthikcsq/bench-bench/issues) first. If someone already raised the same issue, add your evidence there.

## Requesting a benchmark

Include the release name and an official source. A leaderboard or model report helps us check which results are comparable. For an update, describe what changed from the earlier release.

We check [adoption, distinctness and available evidence](research/selection.md). A private test set can qualify if its public documentation settles enough of the audit. See [previous decisions](research/screening/shortlist.md).

## Reporting problems

A disagreement with the shortcut penalty formula belongs under `methods`. If a benchmark already prevents a shortcut we marked as failed, use `rating correction` and link the relevant code or paper section. Use `site` if the page displays the wrong value or a control fails.

Use [private reporting](SECURITY.md) for security issues. Keep credentials, reviewer identities and withheld benchmark answers out of public posts.

## For collaborators

Link the issue in your pull request and include how you checked the change. Run `uv run --frozen pytest -q` for scoring changes and the [release checks](web/README.md#release) for website or data changes.
