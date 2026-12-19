locals {
  wildcard_domain = "*.${var.base_domain_name}"
}

module "site" {
  source = "../modules/static-site"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  project_name    = var.project_name
  display_name    = var.display_name
  domain_name     = local.wildcard_domain
  aws_region      = var.aws_region
  force_destroy   = true
  expiration_days = var.preview_expiration_days
  enable_logging  = false

  viewer_request_function_name    = "${var.project_name}-pr-router"
  viewer_request_function_comment = "Route pr-N subdomains to S3 prefixes with SPA fallback"
  viewer_request_function_code    = <<-EOF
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
