# Changelog

## Unreleased

- **Minimum VS Code 1.85** — lowered the extension engine requirement from 1.128 to match HAProxy Language Support.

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
