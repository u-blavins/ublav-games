moved {
  from = aws_acm_certificate.preview
  to   = module.site.aws_acm_certificate.this
}

moved {
  from = aws_s3_bucket.preview
  to   = module.site.aws_s3_bucket.site
}

moved {
  from = aws_s3_bucket_public_access_block.preview
  to   = module.site.aws_s3_bucket_public_access_block.site
}

moved {
  from = aws_s3_bucket_ownership_controls.preview
  to   = module.site.aws_s3_bucket_ownership_controls.site
}

moved {
  from = aws_s3_bucket_server_side_encryption_configuration.preview
  to   = module.site.aws_s3_bucket_server_side_encryption_configuration.site
}

moved {
  from = aws_s3_bucket_lifecycle_configuration.preview
  to   = module.site.aws_s3_bucket_lifecycle_configuration.site[0]
}

moved {
  from = aws_s3_bucket_policy.preview
  to   = module.site.aws_s3_bucket_policy.site
}

moved {
  from = aws_cloudfront_origin_access_control.preview
  to   = module.site.aws_cloudfront_origin_access_control.site
}

moved {
  from = aws_cloudfront_function.pr_router
  to   = module.site.aws_cloudfront_function.viewer_request
}

moved {
  from = aws_cloudfront_distribution.preview
  to   = module.site.aws_cloudfront_distribution.site
}
