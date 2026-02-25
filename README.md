# sley Action

[![CI](https://github.com/indaco/sley-action/actions/workflows/ci.yml/badge.svg)](https://github.com/indaco/sley-action/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/indaco/sley-action)](https://github.com/indaco/sley-action/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

GitHub Action to install and set up the [sley](https://github.com/indaco/sley) CLI in your workflows. `sley` manages [SemVer 2.0.0](https://semver.org/) versions using a `.version` file - language-agnostic, stack-independent, and Git-integrated. The action detects the runner platform and architecture automatically, verifies downloaded archives via SHA-256 checksum, and caches the installation across workflow runs.

## Prerequisites

Your project must be initialized for sley before using this action. Run `sley init` locally to create a `.version` file and `.sley.yaml` configuration.

See the [sley documentation](https://sley.indaco.dev) for details on plugin configuration.

## Usage

### Basic Usage

Install the latest version of sley:

```yaml
- uses: indaco/sley-action@v1
```

### Pinned Version

Install a specific version:

```yaml
- uses: indaco/sley-action@v1
  with:
    version: "1.2.3"
```

### Complete Workflow Example

Bump version on manual trigger:

```yaml
name: Version Bump

on:
  workflow_dispatch:
    inputs:
      bump_type:
        description: "Version bump type"
        required: true
        type: choice
        options:
          - patch
          - minor
          - major

jobs:
  bump:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
          # token requires write permission to push commits and tags
          token: ${{ secrets.GITHUB_TOKEN }}

      - uses: indaco/sley-action@v1

      - name: Bump version
        id: bump
        run: |
          sley bump ${{ inputs.bump_type }}
          echo "version=$(sley show)" >> "$GITHUB_OUTPUT"

      - name: Commit and push
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add .version
          git commit -m "chore: bump version to ${{ steps.bump.outputs.version }}"
          git push

      - name: Create and push tag
        run: |
          git tag -a "v${{ steps.bump.outputs.version }}" -m "v${{ steps.bump.outputs.version }}"
          git push origin "v${{ steps.bump.outputs.version }}"
```

> **Tip:** If you have the `tag-manager` plugin enabled, you can replace the last step with `sley tag create`.

### Using the Output

Access the installed version:

```yaml
- uses: indaco/sley-action@v1
  id: sley
  with:
    version: "1.2.3"

- name: Display version
  run: echo "Installed sley version ${{ steps.sley.outputs.version }}"
```

## Inputs

| Input     | Description                                                                                                  | Required | Default               |
| --------- | ------------------------------------------------------------------------------------------------------------ | -------- | --------------------- |
| `version` | Version of sley to install. Supports exact versions (e.g., `"1.2.3"`, `"v1.2.3"`) or `"latest"`              | No       | `latest`              |
| `token`   | GitHub token used to resolve the latest version via the GitHub API. The default `github.token` is sufficient | No       | `${{ github.token }}` |

## Outputs

| Output    | Description                   |
| --------- | ----------------------------- |
| `version` | The installed version of sley |

## Supported Platforms

This action supports the following runner platforms:

| OS      | Architecture                         |
| ------- | ------------------------------------ |
| Linux   | amd64, arm64                         |
| macOS   | amd64 (Intel), arm64 (Apple Silicon) |
| Windows | amd64, arm64                         |

> **Note:** The action uses the Node.js 24 runtime. Self-hosted runners must support `node24`.

## Plugin Requirements

Some sley CLI features require specific plugins to be enabled in your `.sley.yaml`:

| Feature                | Required Plugin       | Init Template          |
| ---------------------- | --------------------- | ---------------------- |
| `sley bump auto`       | `commit-parser`       | `basic` or higher      |
| `sley tag create`      | `tag-manager`         | `git` or higher        |
| `sley changelog merge` | `changelog-generator` | `automation` or higher |

Quick setup with the `automation` template (includes all three plugins):

```bash
sley init --template automation
```

Or enable plugins individually:

```bash
sley init --enable commit-parser,tag-manager,changelog-generator
```

## Troubleshooting

**Unsupported platform:** This action supports Linux, macOS, and Windows on amd64 and arm64 only. Running on other architectures will fail with an "Unsupported platform" or "Unsupported architecture" error.

**Checksum verification failure:** If a checksum mismatch error occurs, the downloaded archive may be corrupted. Re-running the workflow typically resolves transient issues. If the checksum file is unavailable for a release, the action logs a warning and continues.

**Rate limiting:** API requests to resolve the latest version use the provided `token`. If you see rate-limit errors, ensure the `token` input is set or that the default `github.token` has sufficient quota.

## About sley

[sley](https://github.com/indaco/sley) is a semantic version orchestrator CLI. Visit the [documentation website](https://sley.indaco.dev) for complete details.

## License

This project is licensed under the MIT License - see the [LICENSE](./LICENSE) file for details.
