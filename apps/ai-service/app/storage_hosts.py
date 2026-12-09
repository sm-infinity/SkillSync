from urllib.parse import urlparse


def parse_storage_hosts(configured: str) -> set[str]:
    hosts: set[str] = set()
    for value in configured.split(","):
        candidate = value.strip()
        if not candidate:
            continue
        try:
            parsed = urlparse(candidate if "://" in candidate else f"//{candidate}")
            host = parsed.hostname
            if host and not parsed.username and not parsed.password and not parsed.port:
                hosts.add(host.lower().rstrip("."))
        except ValueError:
            continue
    return hosts


def is_allowed_signed_url(url: str, allowed_hosts: set[str]) -> bool:
    try:
        parsed = urlparse(url)
        return bool(
            parsed.scheme == "https"
            and parsed.hostname
            and parsed.hostname.lower().rstrip(".") in allowed_hosts
            and parsed.port in (None, 443)
            and parsed.query
            and not parsed.username
            and not parsed.password
        )
    except ValueError:
        return False
