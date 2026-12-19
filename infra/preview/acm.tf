data "aws_caller_identity" "current" {}

resource "aws_acm_certificate" "preview" {
  provider = aws.us_east_1

  domain_name       = local.wildcard_domain
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}
