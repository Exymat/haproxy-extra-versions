# HAProxy Extra Versions

[![VS Code Marketplace](https://vsmarketplacebadges.dev/version/Exymat.haproxy-extra-versions.svg)](https://marketplace.visualstudio.com/items?itemName=Exymat.haproxy-extra-versions)
[![Open VSX](https://img.shields.io/open-vsx/v/Exymat/haproxy-extra-versions)](https://open-vsx.org/extension/Exymat/haproxy-extra-versions)
[![CI](https://github.com/Exymat/haproxy-extra-versions/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Exymat/haproxy-extra-versions/actions/workflows/test.yml)
[![License](https://img.shields.io/github/license/Exymat/haproxy-extra-versions)](LICENSE)

Adds HAProxy releases outside the current LTS set to [HAProxy Language Support](https://marketplace.visualstudio.com/items?itemName=Exymat.haproxy-config): odd-numbered stable releases, the development branch, and end-of-life versions since 2.4.

Use it to try the keywords and features of a new release, or to maintain an older one, without `unknown-keyword` errors from a schema that does not match.

## Versions

| HAProxy | Kind            | Built from | HAProxy Enterprise |
| ------- | --------------- | ---------- | ------------------ |
| 2.4     | End-of-life LTS | 2.4.36     | 2.4r1              |
| 2.5     | End of life     | 2.5.14     | 2.5r1              |
| 2.7     | End of life     | 2.7.12     | 2.7r1              |
| 2.9     | End of life     | 2.9.15     | 2.9r1              |
| 3.1     | End of life     | 3.1.17     | 3.1r1              |
| 3.3     | Stable          | 3.3.21     | 3.3r1              |
| 3.5     | Stable          | 3.5.2      | Not released       |
| 3.6-dev | Development     | 3.6-dev2   | Not released       |

The LTS versions 2.6, 2.8, 3.0, 3.2, and 3.4 come with HAProxy Language Support itself.

**3.6-dev** is a snapshot of the release named above, not the live development branch. Keywords added later are unknown until this extension is updated.

## Usage

Requires VS Code 1.85 or later and a compatible build of HAProxy Language Support.

Install this extension. VS Code installs HAProxy Language Support with it. Then pick a version in one of these ways:

- Click the HAProxy version in the status bar, or run **HAProxy: Select Version**.
- Set `haproxy.version` to a version from the table, such as `3.5` or `3.6-dev`. For HAProxy Enterprise, also set `haproxy.edition` to `hapee`.
- Assign versions to files:

```json
{
  "files.associations": {
    "**/lab/*.cfg": "haproxy-3.6-dev",
    "**/legacy/*.cfg": "haproxy-2.4"
  }
}
```

Completion, hover, diagnostics, formatting, navigation, and highlighting then follow the selected version. They are documented in [HAProxy Language Support](https://github.com/Exymat/haproxy-vscode#readme).

Diagnostics do not replace `haproxy -c`. Check configurations with your own binary before you deploy them.

## Development

Clone the repositories side by side:

```
parent/
  haproxy-extra-versions/
  haproxy-vscode/          # core extension, required by the tests
  haproxy-schema/          # generator, required to rebuild artifacts
  haproxy_git/             # HAProxy sources, required to rebuild artifacts
```

```bash
npm ci
npm run test:unit        # manifest, artifacts, highlighting, and version-specific keywords
npm run test:host        # both extensions in a real VS Code
npm run test:host:vsix   # the same with both packaged and installed
# Set HAPROXY_VSCODE_VERSION=minimum to run host tests on the engines.vscode floor.
```

Files in `schemas/` and `syntaxes/` are generated. To rebuild them, then update the languages and grammars in `package.json`:

```bash
npm run generate -- 3.5  # or without a version for all of them
npm run sync:manifest
```

To add a version, add it to `haproxy_schema/versions.py` in haproxy-schema and to `haproxyVersionPack.versions` in `package.json`, then run the same commands.

### Releasing

Releases work as in haproxy-vscode. Update `CHANGELOG.md`, set the new `version` in `package.json`, and push the commit to `main`. The **Tag release** workflow then tests it, packages one VSIX, tags the commit, and publishes that VSIX to the Visual Studio Marketplace and Open VSX.

The minimum-editor job tests both source and installed packages with the core build that added VS Code 1.85 support.

The release checks build HAProxy Language Support from a pinned 0.26.0 commit, the first release with version pack API 1. The final smoke test installs that build and the exact candidate VSIX in an isolated profile. Marketplace approval of the next core release can proceed in parallel. VS Code still installs HAProxy Language Support as a runtime dependency.

Push either extension first. To change the compatibility baseline, update the core commit in `.github/workflows/test.yml` and verify the pack API and host tests. The release workflow reuses that commit for the candidate smoke test. Keep new, incompatible schema requirements behind a new pack API version.

The weekly job also installs the public Marketplace build as a separate compatibility check. To run it locally, use `npm run test:host:vsix -- --published-core`.

Scheduled **Test** runs and manual runs with **core_head** enabled also run the editor regression suite against the core's main branch. Run `npm run test:compat` locally with the current core checked out alongside this repository. These checks are independent of publication.

## License

[MIT](LICENSE). See [NOTICE](NOTICE) for the origin of the generated files.
