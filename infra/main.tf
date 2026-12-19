module "site" {
  source = "./modules/static-site"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  project_name        = var.project_name
  display_name        = var.display_name
  domain_name         = var.domain_name
  aws_region          = var.aws_region
  default_root_object = "index.html"
  force_destroy       = false
  enable_logging      = true

  viewer_request_function_name    = "${var.project_name}-directory-index"
  viewer_request_function_comment = "Rewrite extensionless SPA routes to /index.html"
  viewer_request_function_code    = <<-EOF
    function handler(event) {
      var request = event.request;
      var uri = request.uri || "/";

      if (!uri.includes(".")) {
        request.uri = "/index.html";
      }

      return request;
    }
  EOF
}
