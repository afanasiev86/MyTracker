"""Configure application clients using an authenticated Keycloak admin CLI session."""

import argparse
import json
import subprocess
from urllib.parse import urlsplit


REALM = "afanasev-tech"
# Each entry has one canonical callback. Only browser clients use CORS.
APPLICATIONS = {
    "portfolio": ("https://afanasev.tech/services", True),
    "portfolio-cms": ("https://afanasev.tech/admin", True),
    "poliv": ("https://poliv.afanasev.tech/oauth2/callback", False),
    "mytracker": ("https://tracker.afanasev.tech/oauth2/callback", False),
    "projects": ("https://tracker.afanasev.tech/directory/oauth2/callback", False),
    "mytracker-telegram": ("https://tg.afanasev.tech/oauth2/callback", False),
    "mytracker-uat": ("https://mytracker.afanasev.tech/oauth2/callback", False),
    "directum-designer": ("https://directum.afanasev.tech/oauth2/callback", False),
    "codex-web": ("https://afanasev.tech/codex/oauth2/callback", False),
    "server-console": ("https://afanasev.tech/server/", True),
    "foodcount": ("https://foodcount.afanasev.tech/oauth2/callback", False),
    "billsplit": ("https://split.afanasev.tech/oauth2/callback", False),
    "bathhouse": ("https://bathhouse.afanasev.tech/oauth2/callback", False),
    "factory-os": ("https://factory.afanasev.tech/auth/callback", False),
}


def settings(client_id):
    callback, public = APPLICATIONS[client_id]
    uri = urlsplit(callback)
    attributes = {"pkce.code.challenge.method": "S256"}
    if client_id == "factory-os":
        attributes["post.logout.redirect.uris"] = "https://factory.afanasev.tech/auth/signed-out"
    elif client_id in {"portfolio", "portfolio-cms"}:
        attributes["post.logout.redirect.uris"] = "https://afanasev.tech/"
    return {
        "clientId": client_id, "protocol": "openid-connect",
        "enabled": True, "publicClient": public, "bearerOnly": False,
        "standardFlowEnabled": True, "directAccessGrantsEnabled": False,
        "implicitFlowEnabled": False, "serviceAccountsEnabled": False,
        "redirectUris": [callback],
        "webOrigins": [f"{uri.scheme}://{uri.netloc}"] if public else [],
        "fullScopeAllowed": False,
        "attributes": attributes,
    }


class Admin:
    def __init__(self, executable):
        self.executable = executable

    def request(self, operation, path, *, query=(), data=None, no_merge=False):
        args = [self.executable, operation, path, "-r", REALM]
        if no_merge:
            args.append("--no-merge")
        for item in query:
            args.extend(["-q", item])
        if data is not None:
            args.extend(["-f", "-"])
        result = subprocess.run(
            args, input=json.dumps(data) if data is not None else None,
            capture_output=True, text=True, check=False,
        )
        if result.returncode:
            # CLI diagnostics can contain submitted representations.
            raise SystemExit(f"Keycloak CLI failed on {operation} {path}")
        return json.loads(result.stdout) if operation == "get" else None


def configure(admin, client_id):
    desired = settings(client_id)
    query = [f"clientId={client_id}", "search=false"]
    matches = admin.request("get", "clients", query=query)
    matches = [c for c in matches if c["clientId"] == client_id]
    if not matches:
        if client_id == "server-console":
            raise SystemExit("Expected the existing server-console client and its audience mapper.")
        admin.request("create", "clients", data=desired)
        matches = admin.request("get", "clients", query=query)
    client, = (c for c in matches if c["clientId"] == client_id)
    path = f"clients/{client['id']}"
    roles = admin.request("get", path + "/roles")
    names = {role["name"] for role in roles}
    legacy_console = client_id == "server-console" and names == {"administrator"}
    if names - {"admin"} and not legacy_console:
        raise SystemExit(f"Unexpected roles for {client_id}. Existing grants preserved.")
    if client_id != "server-console":
        current = admin.request("get", path)
        desired["attributes"] = {**current.get("attributes", {}), **desired["attributes"]}
        if any(current.get(k) != v for k, v in desired.items()):
            admin.request("update", path, data=desired)

    if legacy_console:
        # An in-place rename preserves user, group and composite mappings by role ID.
        admin.request("update", path + "/roles/administrator", data={"name": "admin"})
    elif "admin" not in names:
        admin.request("create", path + "/roles", data={"name": "admin"})

    # The existing server console already has its audience mapper and scoped roles.
    if client_id == "server-console":
        return
    defaults = path + "/default-client-scopes"
    attached = {s["name"] for s in admin.request("get", defaults)}
    required = {"roles", "profile", "email"}
    if required - attached:
        scopes = {s["name"]: s["id"] for s in admin.request("get", "client-scopes")}
        for name in sorted(required - attached):
            if name not in scopes:
                raise SystemExit(f"Missing realm client scope: {name}")
            admin.request("update", defaults + "/" + scopes[name], no_merge=True)
    scope = path + "/scope-mappings/clients/" + client["id"]
    if not any(r["name"] == "admin" for r in admin.request("get", scope)):
        role = admin.request("get", path + "/roles/admin")
        admin.request("create", scope, data=[role])
    mappers = path + "/protocol-mappers/models"
    audience = {
        "name": "application-audience", "protocol": "openid-connect",
        "protocolMapper": "oidc-audience-mapper",
        "config": {"included.client.audience": client_id, "access.token.claim": "true",
                   "id.token.claim": "false"},
    }
    existing = next((m for m in admin.request("get", mappers) if m["name"] == audience["name"]), None)
    if not existing:
        admin.request("create", mappers, data=audience)
    elif (existing["protocolMapper"] != audience["protocolMapper"] or
          any(existing["config"].get(k) != v for k, v in audience["config"].items())):
        raise SystemExit(f"Conflicting audience mapper on {client_id}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--client", choices=APPLICATIONS, action="append")
    parser.add_argument("--apply", action="store_true",
                        help="Apply selected clients. Coordinate server-console with the application release.")
    parser.add_argument("--kcadm", default="kcadm.sh")
    args = parser.parse_args()
    selected = args.client or APPLICATIONS.keys()
    if args.apply and not args.client:
        parser.error("Select the clients to activate with --client.")
    for application in selected:
        if args.apply:
            configure(Admin(args.kcadm), application)
        print(application, APPLICATIONS[application][0], "admin")
