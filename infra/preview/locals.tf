locals {
  wildcard_domain = "*.${var.base_domain_name}"
  bucket_name     = "${var.project_name}-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  s3_origin_id    = "s3-${var.project_name}"
}
