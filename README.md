# ublav Games — Christmas Browser Arcade

A lightweight, ad-free, offline-capable PWA collection of 6 festive HTML5 Canvas mini-games built with zero external runtime dependencies and hosted on AWS (CloudFront + private S3 + Standard Logging v2).

## Games Included

| Game | Path | Description |
| :--- | :--- | :--- |
| **Smack the Grinch** | `/smack-the-grinch/` | Launch the Grinch off Mt. Crumpit with Santa's candy-cane bat into explosive candy-cane floor baubles. |
| **Elf Sling** | `/elf-sling/` | 1–4 player turn-based North Pole rope swing inspired by *Wii Party Rope Sling*. |
| **Reindeer Dash** | `/reindeer-dash/` | Hop Rudolph across snowy roads, floating river logs, and the Polar Express while collecting golden bells. |
| **Jingle Sleigh** | `/jingle-sleigh/` | Fly Santa's sleigh past candy-cane towers, snowy brick chimneys, and bonus floating presents. |
| **Nutcracker** | `/nutcracker/` | Slingshot glossy baubles into escalating wood, ice, and indestructible stone fortresses (3 baubles per level, with Level Select). |
| **Elf Jump** | `/elf-jump/` | Bounce sky-high on static, moving peppermint, and snapping frosted candy canes. |

## Repository Layout

```text
ublav-games/
├── site/                  # Static HTML5 Canvas games + PWA manifest & service worker
│   ├── index.html
│   ├── manifest.json
│   ├── sw.js
│   ├── smack-the-grinch/
│   ├── elf-sling/
│   ├── reindeer-dash/
│   ├── jingle-sleigh/
│   ├── nutcracker/
│   └── elf-jump/
└── infra/                 # Parameterized Terraform (S3 + OAC + CloudFront + ACM + Logging v2)
    ├── backend.tf
    ├── backend.hcl.example
    ├── terraform.tfvars.example
    └── *.tf
```

## Deploying to Your Own AWS Account

1. **Copy the example config files** (both `backend.hcl` and `terraform.tfvars` are gitignored):
   ```bash
   cd infra
   cp backend.hcl.example backend.hcl
   cp terraform.tfvars.example terraform.tfvars
   ```
2. **Edit `backend.hcl`** with your remote Terraform state S3 bucket (and AWS CLI profile if running locally) and **`terraform.tfvars`** with your custom domain and naming settings.
3. **Initialize & apply:**
   ```bash
   terraform init -backend-config=backend.hcl
   terraform plan
   terraform apply
   ```
4. **Point DNS** at the `acm_validation_records` and `cloudfront_domain_name` outputs from Terraform.
5. **Invalidate CloudFront** after site asset updates:
   ```bash
   aws cloudfront create-invalidation \
     --distribution-id "$(terraform output -raw cloudfront_distribution_id)" \
     --paths "/*"
   ```

## Architecture & Security

* **Private S3 + Origin Access Control (OAC):** All 4 S3 Block Public Access flags enabled; bucket policy grants read-only access strictly to the CloudFront distribution ARN over HTTPS.
* **CloudFront:** Forced HTTPS (`redirect-to-https`), TLS 1.2+, `Managed-SecurityHeadersPolicy`, `Managed-CachingOptimized`, and a CloudFront Function for clean `/game/` directory index routing.
* **Access Logging:** CloudFront Standard Logging v2 to a separate private S3 bucket with 30-day lifecycle expiry.
