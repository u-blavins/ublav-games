moved {
  from = aws_acm_certificate.this
  to   = module.site.aws_acm_certificate.this
}

moved {
  from = aws_s3_bucket.site
  to   = module.site.aws_s3_bucket.site
}

moved {
  from = aws_s3_bucket_public_access_block.site
  to   = module.site.aws_s3_bucket_public_access_block.site
}

moved {
  from = aws_s3_bucket_ownership_controls.site
  to   = module.site.aws_s3_bucket_ownership_controls.site
}

moved {
  from = aws_s3_bucket_server_side_encryption_configuration.site
  to   = module.site.aws_s3_bucket_server_side_encryption_configuration.site
}

moved {
  from = aws_s3_bucket_policy.site
  to   = module.site.aws_s3_bucket_policy.site
}

moved {
  from = aws_cloudfront_origin_access_control.site
  to   = module.site.aws_cloudfront_origin_access_control.site
}

moved {
  from = aws_cloudfront_function.directory_index
  to   = module.site.aws_cloudfront_function.viewer_request
}

moved {
  from = aws_cloudfront_distribution.site
  to   = module.site.aws_cloudfront_distribution.site
}

moved {
  from = aws_s3_bucket.logs
  to   = module.site.aws_s3_bucket.logs[0]
}

moved {
  from = aws_s3_bucket_public_access_block.logs
  to   = module.site.aws_s3_bucket_public_access_block.logs[0]
}

moved {
  from = aws_s3_bucket_ownership_controls.logs
  to   = module.site.aws_s3_bucket_ownership_controls.logs[0]
}

moved {
  from = aws_s3_bucket_server_side_encryption_configuration.logs
  to   = module.site.aws_s3_bucket_server_side_encryption_configuration.logs[0]
}

moved {
  from = aws_s3_bucket_lifecycle_configuration.logs
  to   = module.site.aws_s3_bucket_lifecycle_configuration.logs[0]
}

moved {
  from = aws_s3_bucket_policy.logs
  to   = module.site.aws_s3_bucket_policy.logs[0]
}

moved {
  from = aws_cloudwatch_log_delivery_source.cloudfront
  to   = module.site.aws_cloudwatch_log_delivery_source.cloudfront[0]
}

moved {
  from = aws_cloudwatch_log_delivery_destination.s3
  to   = module.site.aws_cloudwatch_log_delivery_destination.s3[0]
}

moved {
  from = aws_cloudwatch_log_delivery.cloudfront_to_s3
  to   = module.site.aws_cloudwatch_log_delivery.cloudfront_to_s3[0]
}

removed {
  from = aws_s3_object.site_files

  lifecycle {
    destroy = false
  }
}
