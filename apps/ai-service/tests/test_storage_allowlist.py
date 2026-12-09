import os
import unittest
from unittest.mock import patch

from app.storage_hosts import is_allowed_signed_url, parse_storage_hosts


class StorageAllowlistTests(unittest.TestCase):
    def test_accepts_documented_hostname_list(self) -> None:
        with patch.dict(os.environ, {"STORAGE_ALLOWED_HOSTS": "files.example.com, cdn.example.com"}, clear=False):
            self.assertEqual(parse_storage_hosts(os.environ["STORAGE_ALLOWED_HOSTS"]), {"files.example.com", "cdn.example.com"})

    def test_accepts_s3_endpoint_url_fallback(self) -> None:
        with patch.dict(os.environ, {"STORAGE_ALLOWED_HOSTS": "", "AWS_ENDPOINT_URL_S3": "https://storage.example.com"}, clear=False):
            self.assertEqual(parse_storage_hosts(os.environ["AWS_ENDPOINT_URL_S3"]), {"storage.example.com"})

    def test_ignores_credentials_and_nonstandard_ports(self) -> None:
        self.assertEqual(parse_storage_hosts("storage.example.com:8443, https://user:pass@private.example.com, broken.example.com:bad"), set())

    def test_signed_url_must_use_allowlisted_https_host_and_default_port(self) -> None:
        self.assertTrue(is_allowed_signed_url("https://files.example.com/resume?signature=secret", {"files.example.com"}))
        for url in (
            "http://files.example.com/resume?signature=secret",
            "https://attacker.example/resume?signature=secret",
            "https://files.example.com:8443/resume?signature=secret",
            "https://files.example.com/resume",
        ):
            with self.subTest(url=url):
                self.assertFalse(is_allowed_signed_url(url, {"files.example.com"}))


if __name__ == "__main__":
    unittest.main()
