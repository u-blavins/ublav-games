output "acm_validation_records" {
  description = "DNS CNAME records to add in your DNS provider to validate the ACM certificate"
  value       = module.site.acm_validation_records
}

output "cloudfront_domain_name" {
  description = "CloudFront distribution domain name (point your custom domain CNAME here)"
  value       = module.site.cloudfront_domain_name
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = module.site.cloudfront_distribution_id
}

output "site_bucket_name" {
  description = "Private S3 bucket backing the static site"
  value       = module.site.site_bucket_name
}

output "logs_bucket_name" {
  description = "Private S3 bucket storing CloudFront Standard Logs (30-day expiry)"
  value       = module.site.logs_bucket_name
}
