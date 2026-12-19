variable "base_domain_name" {
  description = "Base custom domain name for PR previews (e.g. games.example.com for *.games.example.com)"
  type        = string
}

variable "aws_region" {
  description = "Primary AWS region for the preview S3 bucket"
  type        = string
  default     = "eu-west-1"
}

variable "aws_profile" {
  description = "Optional local AWS CLI profile name (leave null when authenticating via OIDC/env in CI)"
  type        = string
  default     = null
}

variable "project_name" {
  description = "Base prefix for preview S3 bucket and CloudFront resources"
  type        = string
  default     = "christmas-games-preview"
}

variable "display_name" {
  description = "Human-readable name used in CloudFront distribution comment"
  type        = string
  default     = "Christmas Games PR Previews"
}

variable "environment" {
  description = "Deployment environment tag"
  type        = string
  default     = "dev"
}

variable "repo_name" {
  description = "Repository name tag applied to AWS resources"
  type        = string
  default     = "ublav-games"
}

variable "stack_name" {
  description = "Stack path tag applied to AWS resources"
  type        = string
  default     = "infra/preview"
}

variable "preview_expiration_days" {
  description = "Days after which stale preview objects in S3 expire automatically"
  type        = number
  default     = 30
}
