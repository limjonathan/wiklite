# Security policy

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Use GitHub's private reporting flow:
<https://github.com/limjonathan/wiklite/security/advisories/new>

Include the affected version, reproduction steps, and impact. You can expect an
acknowledgement within a few days and a coordinated disclosure once a fix is
available.

## Threat model

wiklite is a **single-user, local-first application**. The server:

- binds `127.0.0.1` only — it is not reachable from your LAN or the internet,
- has **no authentication**, because anyone who can reach the port is already
  the person running it,
- reads and writes only inside the vault directory you pass on the command line,
- never executes vault content, never runs `git`, and never contacts a remote
  service.

That shape is the security boundary. Exposing the port to another machine
(`--host`-style proxies, port forwarding, a reverse tunnel) removes the only
protection there is. If you need remote access, put it behind a private overlay
network such as Tailscale — and understand that the app then trusts everyone on
that network.

### Defences in place

| Area             | Control                                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Host header      | Requests whose `Host` is not `localhost`, `127.0.0.1` or `[::1]` are rejected with `403` — this blocks DNS-rebinding attacks from a web page you happen to have open.          |
| Path traversal   | Note ids are normalised and `..` segments rejected; the resolved absolute path must stay under the vault root.                                                                 |
| Symlink escape   | Every read, write and delete resolves the real path and refuses anything that leaves the vault through a symlink.                                                              |
| XSS              | Rendered markdown is sanitised with DOMPurify (no `script`, `style`, `form`, `iframe`, event handler attributes, or `javascript:` URLs).                                       |
| Request size     | Bodies are capped at 2 MB; note ids at 512 characters.                                                                                                                         |
| Response headers | `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Permissions-Policy`. |
| Error responses  | Client errors are generic; stack traces and filesystem paths stay in the server log.                                                                                           |
| Dependencies     | CI fails on a known high/critical advisory (`pnpm audit --audit-level high`).                                                                                                  |

### Known limits

- **No CSRF tokens.** State-changing routes require `application/json`, which a
  cross-origin form cannot send, and the app is same-origin only.
- **No rate limiting.** A local, single-user server has no shared store to limit
  against; a hostile local process can already do worse.
- **Local files are trusted.** If someone can write into your vault, they can
  change what the app shows. That is true of any plain-file wiki.
- **Recursive symlinks inside the vault are followed.** They are allowed as long
  as they resolve inside the vault root.

## Supported versions

Only the latest release receives security fixes while the project is pre-1.0.
