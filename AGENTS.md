# AGENTS.md

Instructions for AI coding assistants working in `ublav-games`.

## Privacy & Public Repository Rules

This repository is **PUBLIC**. Never commit:
- Real AWS Account IDs (12-digit numbers), personal email addresses, or real state bucket names
- `*.tfvars` or `backend.hcl` (only commit `*.example` templates)
- Static IAM access keys or `.env` files
- Specific DNS provider names or registrar account details

## Repository Structure

- `web/` — React + Vite + TypeScript arcade app + PWA (`vite-plugin-pwa`).
  - Run `npm run typecheck`, `npm run test`, `npm run build`, and `npm run test:e2e` inside `web/` before deploying.
- `site/` — Legacy zero-dependency HTML5 Canvas games + PWA (`manifest.json`, `icon.svg`, `sw.js`).
  - Whenever editing JS/CSS in a legacy game, bump the `?v=N` query string in that game's `index.html` and bump `CACHE_NAME` + `PRECACHE_URLS` in `site/sw.js`.
  - Run `node --check` on modified JS files before deploying.
- `infra/` — Production Terraform stack (pinned in `.terraform-version`, `~> 1.17`, S3 native locking via `use_lockfile = true`).
  - Keep all `locals {}` blocks in `locals.tf`.
  - Never hardcode account-specific profiles, domains, or bucket names in `.tf` files — parameterize via `variables.tf` and supply values in gitignored `terraform.tfvars` / `backend.hcl`.
- `infra/preview/` — Wildcard PR preview Terraform stack (`*.<base_domain_name>` -> S3 `/pr-<N>/` prefix via CloudFront Function).
  - After applying `infra/preview/`, create the ACM DNS validation CNAME records from `acm_validation_records` and create a wildcard DNS `ALIAS`/`CNAME` record for `*.<base_domain_name>` pointing to `cloudfront_domain_name` in your DNS provider.
- `.github/workflows/` — CI and OIDC deployments (`ci.yml`, `deploy-pr-preview.yml`, `cleanup-pr-preview.yml`, `deploy-prod.yml`).
  - Never use `pull_request_target` for untrusted PR builds/deploys; keep fork PRs blocked from AWS OIDC roles and store AWS role ARNs, bucket names, and distribution IDs in GitHub Environment secrets/variables (`prod` and `dev`).
