# Changelog

## Unreleased

- Regenerated Community and Enterprise schemas for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev. The profiles include structured `http-check send` and `http-check expect` argument grammars.
- These checks need the matching HAProxy Language Support update. The pack still uses version pack API 3. Install the core update first.

## 0.1.9

- Regenerated Community and Enterprise schemas for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev.
- The profiles record that `no option` and `default option` are unsupported for health-check selectors, including quoted names such as `option "httpchk"`.
- `server` and `server-template` rules now require a nonzero `agent-port` or check `port` for `agent-check`, including values inherited from `default-server`.
- These checks need HAProxy Language Support 0.27.6. The pack still uses version pack API 3. Install the core update first.

## 0.1.8

- Regenerated Community and Enterprise schemas for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev. The profiles include health-check activation and inherited `default-server` metadata, including the unused-rule change in HAProxy 3.4 and later.
- The same profiles include same-line option rules for `cookie`, `server` and `server-template`.
- `track` now takes one argument, including a qualified server reference. The corresponding Enterprise grammars are updated.
- These checks need HAProxy Language Support 0.27.5. The pack still uses version pack API 3. Install the core update first.

## 0.1.7

- Regenerated Community and Enterprise schemas and grammars for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev.
- The profiles accept valid forms such as `chroot /var/empty`, `default-path current`, `redirect location /`, and `server … usesrc localhost:16000`.
- Comma-separated arguments such as `init-addr libc,none` and `resolve-opts allow-dup-ip,ignore-weight` are described for each release. Named TLS verification errors and the `bind … shards` range and aliases are included where that release supports them.
- These checks need HAProxy Language Support 0.27.3. The pack still uses version pack API 3. Install the core update first.

## 0.1.6

- Regenerated Community and Enterprise schemas, language data and grammars for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev in the compact artifact format used by HAProxy Language Support 0.27.2.
- The profiles include keyword lifecycle metadata. For example, the editor can warn about `bind-process` in 2.5 and report its removal in 2.7.
- Activation requires pack API version 3 from HAProxy Language Support 0.27.2 or later. Install the core update first. An older core cannot load this pack.

## 0.1.5

- Regenerated Community and Enterprise schemas for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev. The pack now includes sample checkpoints, typed directive values, action argument models, and fetch or converter argument counts, so HAProxy Language Support 0.27.1 can check those releases the same way as the built-in LTS set.
- Activation requires pack API version 2 from HAProxy Language Support 0.27.1 or later. Install the core update first. An older core cannot load this pack.
- The install notes name the current version picker command and the Community fallback shown in the status bar.

## 0.1.4

- Regenerated Community and Enterprise schemas, language data and grammars for 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5 and 3.6-dev. Predefined ACLs such as `HTTP_1.0` resolve, `cache` and `resolvers` names are checked, and grammar `mode` values follow each schema.
- Pack language IDs use the same editor defaults as HAProxy Language Support: tokenization line length, semantic highlighting, and LF line endings.
- The pack stays registered while it remains installed. Activation requires pack API version 1 from HAProxy Language Support 0.26.0 or later.
- Schema generation stops when a documentation or dkall input is missing.

## 0.1.2

- Restored hover and completion for `log-format`, `log-format-sd`, `unique-id-format` and, where supported, `error-log-format` across HAProxy 2.4, 2.5, 2.7 and 2.9, including Enterprise. The editor now recognizes variables such as `%ci` and flags unknown names.
- Corrected the allowed modes for logging backends in Community and Enterprise profiles from 2.9 onward.
- HAProxy 3.5 and 3.6-dev now accept filter-specific parameter lists and multiple ordering expressions. HAProxy Language Support 0.26.1 adds the matching diagnostics and filter reference checks.
- The pack can ship independently of Marketplace validation for HAProxy Language Support. It still uses version 1 of the pack API introduced in 0.26.0.

## 0.1.1

- Smaller extension icon, to fit the Visual Studio Marketplace size limit.

## 0.1.0

First release.

- Community versions 2.4, 2.5, 2.7, 2.9, 3.1, 3.3, 3.5, and 3.6-dev (snapshot of 3.6-dev2).
- HAProxy Enterprise versions 2.4r1, 2.5r1, 2.7r1, 2.9r1, 3.1r1, and 3.3r1.
