output "acm_validation_records" {
  description = "DNS CNAME records to add in your DNS provider to validate the wildcard ACM certificate"
  value       = module.site.acm_validation_records
}

output "wildcard_domain" {
  description = "Wildcard domain served by the preview CloudFront distribution"
  value       = local.wildcard_domain
}

output "cloudfront_domain_name" {
  description = "Preview CloudFront distribution domain name (point your wildcard ALIAS/CNAME record here)"
  value       = module.site.cloudfront_domain_name
}

output "cloudfront_distribution_id" {
  description = "Preview CloudFront distribution ID"
  value       = module.site.cloudfront_distribution_id
}

output "preview_bucket_name" {
  description = "Private S3 bucket storing PR preview builds"
  value       = module.site.site_bucket_name
}
