variable "project_name" {
  description = "Base prefix for S3 buckets, CloudFront resources, and optional logging"
  type        = string
}

variable "display_name" {
  description = "Human-readable name used in CloudFront distribution comment"
  type        = string
}

variable "domain_name" {
  description = "Domain name (or wildcard domain) served by CloudFront"
  type        = string
}

variable "aws_region" {
  description = "Primary AWS region for S3 buckets"
  type        = string
}

variable "default_root_object" {
  description = "Optional CloudFront default root object (e.g. index.html)"
  type        = string
  default     = null
}

variable "force_destroy" {
  description = "Whether the site S3 bucket can be destroyed while non-empty"
  type        = bool
  default     = false
}

variable "expiration_days" {
  description = "Optional S3 object expiration in days (null disables lifecycle expiry)"
  type        = number
  default     = null
}

variable "viewer_request_function_name" {
  description = "Name of the CloudFront viewer-request function"
  type        = string
}

variable "viewer_request_function_comment" {
  description = "Comment for the CloudFront viewer-request function"
  type        = string
}

variable "viewer_request_function_code" {
  description = "JavaScript source code for the CloudFront viewer-request function"
  type        = string
}

variable "enable_logging" {
  description = "Whether to provision CloudFront Standard Logging v2 to a private S3 bucket"
  type        = bool
  default     = false
}
