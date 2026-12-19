data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_response_headers_policy" "security_headers" {
  name = "Managed-SecurityHeadersPolicy"
}

resource "aws_cloudfront_origin_access_control" "preview" {
  name                              = "${var.project_name}-oac"
  description                       = "OAC for ${var.project_name} S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# Route pr-<number>.<base_domain> to /pr-<number>/... in S3 with SPA fallback to index.html
resource "aws_cloudfront_function" "pr_router" {
  name    = "${var.project_name}-pr-router"
  runtime = "cloudfront-js-2.0"
  comment = "Route pr-N subdomains to S3 prefixes with SPA fallback"
  publish = true

  code = <<-EOF
    function handler(event) {
      var request = event.request;
      var host = request.headers.host ? request.headers.host.value : "";
      var prefix = host.split(".")[0];

      if (!/^pr-\d+$/.test(prefix)) {
        return {
          statusCode: 404,
          statusDescription: "Not Found"
        };
      }

      var uri = request.uri || "/";
      if (uri.includes(".")) {
        request.uri = "/" + prefix + uri;
      } else {
        request.uri = "/" + prefix + "/index.html";
      }

      return request;
    }
  EOF
}

resource "aws_cloudfront_distribution" "preview" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "${var.display_name} (${local.wildcard_domain})"
  aliases         = [local.wildcard_domain]
  price_class     = "PriceClass_100"

  origin {
    domain_name              = aws_s3_bucket.preview.bucket_regional_domain_name
    origin_id                = local.s3_origin_id
    origin_access_control_id = aws_cloudfront_origin_access_control.preview.id
  }

  default_cache_behavior {
    allowed_methods            = ["GET", "HEAD", "OPTIONS"]
    cached_methods             = ["GET", "HEAD"]
    target_origin_id           = local.s3_origin_id
    viewer_protocol_policy     = "redirect-to-https"
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security_headers.id
    compress                   = true

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.pr_router.arn
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate.preview.arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = {
    Name = "${var.project_name}-cdn"
  }
}
