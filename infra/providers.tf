provider "aws" {
  region  = var.aws_region
  profile = var.aws_profile

  default_tags {
    tags = {
      ManagedBy   = "terraform"
      Repo        = var.repo_name
      Stack       = var.stack_name
      Environment = var.environment
    }
  }
}

# CloudFront requires ACM certificates and Standard Logging v2 delivery resources in us-east-1
provider "aws" {
  alias   = "us_east_1"
  region  = "us-east-1"
  profile = var.aws_profile

  default_tags {
    tags = {
      ManagedBy   = "terraform"
      Repo        = var.repo_name
      Stack       = var.stack_name
      Environment = var.environment
    }
  }
}
