terraform {
  required_version = "~> 1.17"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Provide account-specific bucket (and optional local AWS profile) via gitignored backend.hcl:
  #   terraform init -backend-config=backend.hcl
  backend "s3" {
    key          = "apps/ublav-games-preview/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
