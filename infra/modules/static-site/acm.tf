data "aws_caller_identity" "current" {}

locals {
  bucket_name      = "${var.project_name}-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  logs_bucket_name = "${var.project_name}-logs-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  s3_origin_id     = "s3-${var.project_name}"
}

resource "aws_acm_certificate" "this" {
  provider = aws.us_east_1

  domain_name       = var.domain_name
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}
