import tomllib
import unittest

from keycloak_clients import APPLICATIONS, settings
from keycloak_gateway import PORTS, render


class GatewayIsolation(unittest.TestCase):
    def test_each_gateway_is_bound_to_its_own_client_and_listener(self):
        native = {"portfolio", "portfolio-cms", "server-console", "factory-os"}
        self.assertEqual(set(PORTS), set(APPLICATIONS) - native)
        self.assertEqual(len(set(PORTS.values())), len(PORTS))
        for client in PORTS:
            with self.subTest(client=client):
                files = render(client)
                proxy = tomllib.loads(files["oauth2-proxy.cfg"])
                self.assertEqual(proxy["allowed_roles"], [client + ":admin"])
                self.assertFalse(settings(client)["publicClient"])
                self.assertEqual(proxy["redirect_url"], settings(client)["redirectUris"][0])
                self.assertEqual(proxy["cookie_name"], "__Host-sso-" + client)
                self.assertEqual(proxy["http_address"], "127.0.0.1:" + str(PORTS[client]))
                self.assertIn("internal;", files["routes.conf"])
                self.assertIn("auth_request /_keycloak_" + client + ";", files["api.conf"])
                self.assertNotIn("error_page", files["api.conf"])

    def test_clients_have_distinct_https_callbacks_and_require_pkce(self):
        callbacks = []
        for client in APPLICATIONS:
            config = settings(client)
            callback, = config["redirectUris"]
            self.assertTrue(callback.startswith("https://"))
            self.assertNotIn("*", callback)
            self.assertEqual(config["attributes"]["pkce.code.challenge.method"], "S256")
            callbacks.append(callback)
        self.assertEqual(len(set(callbacks)), len(callbacks))


if __name__ == "__main__":
    unittest.main()
