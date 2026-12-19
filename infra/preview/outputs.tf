output "acm_validation_records" {
  description = "DNS CNAME records to add in your DNS provider to validate the wildcard ACM certificate"
  value = [
    for dvo in aws_acm_certificate.preview.domain_validation_options : {
      domain = dvo.domain_name
      name   = dvo.resource_record_name
      type   = dvo.resource_record_type
      value  = dvo.resource_record_value
    }
  ]
}

output "wildcard_domain" {
  description = "Wildcard domain served by the preview CloudFront distribution"
  value       = local.wildcard_domain
}

output "cloudfront_domain_name" {
  description = "Preview CloudFront distribution domain name (point your wildcard ALIAS/CNAME record here)"
  value       = aws_cloudfront_distribution.preview.domain_name
}

output "cloudfront_distribution_id" {
  description = "Preview CloudFront distribution ID"
  value       = aws_cloudfront_distribution.preview.id
}

output "preview_bucket_name" {
  description = "Private S3 bucket storing PR preview builds"
  value       = aws_s3_bucket.preview.id
}
