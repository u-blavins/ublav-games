variable "domain_name" {
  description = "Custom domain name served by CloudFront (e.g. games.example.com)"
  type        = string
}

variable "aws_region" {
  description = "Primary AWS region for S3 buckets"
  type        = string
  default     = "eu-west-1"
}

variable "aws_profile" {
  description = "Optional local AWS CLI profile name (leave null when authenticating via OIDC/env in CI)"
  type        = string
  default     = null
}

variable "project_name" {
  description = "Base prefix for S3 buckets, CloudFront resources, and logging"
  type        = string
  default     = "christmas-games"
}

variable "display_name" {
  description = "Human-readable name used in CloudFront distribution comment"
  type        = string
  default     = "Christmas Games"
}

variable "environment" {
  description = "Deployment environment tag (e.g. dev, prod)"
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
  default     = "infra"
}
