# Vendored upstream sources

This directory contains the offline source snapshots used by the installer:

- `vibecode-pro-max-kit/`: process and agent framework from `withkynam/vibecode-pro-max-kit`
- `mattpocock-skills/`: engineering and productivity skills from `mattpocock/skills`

The installer reads only these local snapshots. It does not download upstream
repositories during installation.

Windows cannot represent two upstream symlinks in this workspace:

- `vibecode-pro-max-kit/.agents/skills`
- `mattpocock-skills/AGENTS.md`

The vibecode link is recreated by the upstream installer. The mattpocock
`AGENTS.md` is a link to `CLAUDE.md`; the updater copies that content when
refreshing the snapshot.

Refresh both snapshots while online:

```bash
npm run vendor:update
```
