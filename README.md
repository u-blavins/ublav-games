# ublav Games — Browser Arcade

A lightweight, ad-free, offline-capable PWA collection of 7 HTML5 Canvas browser games built with React, TypeScript, and Vite, hosted on AWS (CloudFront + private S3 + Standard Logging v2) with ephemeral PR preview environments.

## Games Included

| Game | Route | Description |
| :--- | :--- | :--- |
| **Smack the Grinch** | `/smack-the-grinch/` | Launch the Grinch off Mt. Crumpit with Santa's candy-cane bat into explosive candy-cane floor baubles. |
| **Elf Sling** | `/elf-sling/` | 1–4 player turn-based North Pole rope swing with dynamic bending rope physics. |
| **Reindeer Dash** | `/reindeer-dash/` | Hop Rudolph across snowy roads, floating river logs, and the Polar Express while collecting golden bells. |
| **Jingle Sleigh** | `/jingle-sleigh/` | Fly Santa's sleigh past candy-cane towers, snowy brick chimneys, and bonus floating presents. |
| **Nutcracker** | `/nutcracker/` | Slingshot glossy baubles into escalating wood, ice, and indestructible stone fortresses (3 baubles per level, with Level Select). |
| **Elf Jump** | `/elf-jump/` | Bounce sky-high on static, moving peppermint, and snapping frosted candy canes. |
| **Rudolph Run** | `/rudolph-run/` | Endless sprint: jump over snowmen, gift stacks, and ice spikes or duck under flying hazards. |

## Repository Layout

```text
ublav-games/
├── .github/workflows/          # CI (lint, typecheck, Vitest, Playwright, Terraform), PR preview & prod deploys
├── web/                        # React + Vite + TypeScript + PWA arcade app
│   ├── src/
│   │   ├── games/              # Per-game deterministic engine.ts, Canvas2D renderer.ts, types.ts, & React shell
│   │   ├── pages/              # HomePage & fallback routes
│   │   └── shared/             # Shared audio, localStorage (*_v1 keys), registry, GameHud, ScoreModal, useGameCanvas
│   └── e2e/                    # Per-game Playwright end-to-end specs
├── infra/                      # Modularized Terraform (S3 + OAC + CloudFront + ACM + Logging v2)
│   ├── modules/static-site/    # Reusable static-site module
│   ├── preview/                # Wildcard *.games.<domain> PR preview stack (30-day S3 expiry)
│   └── *.tf                    # Production stack
└── site/                       # Legacy static HTML5 Canvas bundle (retained until prod cutover verification)
```

## Local Development & Testing

```bash
cd web
npm ci
npm run dev         # Start local Vite dev server (http://localhost:5173)
npm run lint        # Run ESLint
npm run typecheck   # Run TypeScript compiler check
npm run test        # Run Vitest unit & component tests
npm run build       # Production TypeScript + Vite + PWA build
npm run test:e2e    # Run Playwright Chromium E2E suite
```

## Deploying & Ephemeral PR Previews

* **CI / Deployments:** GitHub Actions uses keyless AWS OIDC with isolated `dev` and `prod` roles.
  * Pull requests from this repo automatically deploy to `https://pr-<N>.<preview-domain>/` (routed by a CloudFront Function to `/pr-<N>/` in the preview S3 bucket) and clean up automatically when the PR closes.
  * Merges to `main` build `web/dist/`, sync to the production S3 bucket, and invalidate CloudFront.
* **Terraform:**
  1. Copy `backend.hcl.example` → `backend.hcl` and `terraform.tfvars.example` → `terraform.tfvars` (both are gitignored) in `infra/` and `infra/preview/`.
  2. Run `terraform init -backend-config=backend.hcl`, `terraform plan`, and `terraform apply`.
  3. Point DNS records at the `acm_validation_records` and `cloudfront_domain_name` outputs.

## Architecture & Security

* **Private S3 + Origin Access Control (OAC):** All 4 S3 Block Public Access flags enabled; bucket policy grants read-only access strictly to the CloudFront distribution ARN over HTTPS.
* **CloudFront:** Forced HTTPS (`redirect-to-https`), TLS 1.2+, `Managed-SecurityHeadersPolicy`, `Managed-CachingOptimized`, and CloudFront Functions for SPA routing and wildcard PR preview prefix routing.
* **Access Logging:** CloudFront Standard Logging v2 to a separate private S3 bucket with 30-day lifecycle expiry.
