output "acm_validation_records" {
  description = "DNS CNAME records to add in your DNS provider to validate the ACM certificate"
  value = [
    for dvo in aws_acm_certificate.this.domain_validation_options : {
      domain = dvo.domain_name
      name   = dvo.resource_record_name
      type   = dvo.resource_record_type
      value  = dvo.resource_record_value
    }
  ]
}

output "cloudfront_domain_name" {
  description = "CloudFront distribution domain name (point your custom domain CNAME here)"
  value       = aws_cloudfront_distribution.site.domain_name
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = aws_cloudfront_distribution.site.id
}

output "site_bucket_name" {
  description = "Private S3 bucket backing the static site"
  value       = aws_s3_bucket.site.id
}

output "logs_bucket_name" {
  description = "Private S3 bucket storing CloudFront Standard Logs (30-day expiry)"
  value       = aws_s3_bucket.logs.id
}
