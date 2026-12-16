# AGENTS.md

Instructions for AI coding assistants working in `ublav-games`.

## Privacy & Public Repository Rules

This repository is **PUBLIC**. Never commit:
- Real AWS Account IDs (12-digit numbers), personal email addresses, or real state bucket names
- `*.tfvars` or `backend.hcl` (only commit `*.example` templates)
- Static IAM access keys or `.env` files

## Repository Structure

- `site/` — Zero-dependency HTML5 Canvas games + PWA (`manifest.json`, `icon.svg`, `sw.js`).
  - Whenever editing JS/CSS in a game, bump the `?v=N` query string in that game's `index.html` and bump `CACHE_NAME` + `PRECACHE_URLS` in `site/sw.js`.
  - Run `node --check` on modified JS files before deploying.
- `infra/` — Terraform stack (pinned in `.terraform-version`, `~> 1.17`, S3 native locking via `use_lockfile = true`).
  - Keep all `locals {}` blocks in `locals.tf`.
  - Never hardcode account-specific profiles, domains, or bucket names in `.tf` files — parameterize via `variables.tf` and supply values in gitignored `terraform.tfvars` / `backend.hcl`.
