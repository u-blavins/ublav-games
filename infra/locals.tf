locals {
  bucket_name      = "${var.project_name}-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  logs_bucket_name = "${var.project_name}-logs-${data.aws_caller_identity.current.account_id}-${var.aws_region}"
  s3_origin_id     = "s3-${var.project_name}"

  site_dir   = "${path.module}/../site"
  site_files = fileset(local.site_dir, "**/*")

  mime_types = {
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".ico"  = "image/x-icon"
  }
}
