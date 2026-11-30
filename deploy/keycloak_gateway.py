"""Render oauth2-proxy and nginx include files for one application."""

import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from keycloak_clients import APPLICATIONS, REALM


# Each process listens exclusively on the VPS loopback interface.
PORTS = dict(poliv=19401, foodcount=19402, billsplit=19403, bathhouse=19404,
             **{"directum-designer": 19405, "codex-web": 19406,
                "mytracker": 19407, "projects": 19408,
                "mytracker-telegram": 19409, "mytracker-uat": 19410})


def render(client):
    callback = APPLICATIONS[client][0]
    uri = urlsplit(callback)
    prefix = uri.path.removesuffix("/callback")
    address = f"127.0.0.1:{PORTS[client]}"
    config = {
        "provider": "keycloak-oidc", "client_id": client,
        "oidc_issuer_url": f"https://afanasev.tech/realms/{REALM}",
        "redirect_url": callback, "allowed_roles": [client + ":admin"],
        "email_domains": ["*"], "code_challenge_method": "S256",
        "scope": "openid profile email", "http_address": address,
        "proxy_prefix": prefix, "upstreams": ["static://202"],
        "cookie_name": "__Host-sso-" + client, "cookie_secure": True,
        "cookie_httponly": True, "cookie_samesite": "lax", "cookie_expire": "5m",
        "skip_provider_button": True, "request_logging": False,
        "pass_access_token": False, "pass_authorization_header": False,
    }
    toml = "".join(f"{k} = {json.dumps(v)}\n" for k, v in config.items())
    check = "/_keycloak_" + client
    proxy = f"""    proxy_set_header Host {uri.netloc};
    proxy_set_header X-Forwarded-Host {uri.netloc};
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Auth-Request-Redirect https://{uri.netloc}$request_uri;
    proxy_set_header Authorization "";
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffer_size 16k;
    proxy_buffers 4 16k;
"""
    routes = f"""location = {check} {{
    internal;
    auth_basic off;
    auth_request off;
    proxy_pass_request_body off;
    proxy_set_header Content-Length "";
{proxy}    proxy_pass http://{address}{prefix}/auth;
}}
location ^~ {prefix}/ {{
    auth_basic off;
    auth_request off;
    access_log off;
{proxy}    proxy_pass http://{address};
}}
"""
    api = f"auth_request {check};\n"
    browser = api + f"error_page 401 = {prefix}/sign_in;\n"
    return {"oauth2-proxy.cfg": toml, "routes.conf": routes, "browser.conf": browser, "api.conf": api}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("client", choices=PORTS)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    args.directory.mkdir(parents=True, exist_ok=True)
    for filename, content in render(args.client).items():
        (args.directory / filename).write_text(content, encoding="utf-8")
