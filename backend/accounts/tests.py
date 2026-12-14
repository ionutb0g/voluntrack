import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase


User = get_user_model()


class AuthenticationTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def get_csrf_token(self):
        response = self.client.get("/api/auth/csrf/")
        self.assertEqual(response.status_code, 200)
        return response.json()["csrfToken"]

    def post_json(self, path, payload, csrf_token=None):
        headers = {}
        if csrf_token:
            headers["HTTP_X_CSRFTOKEN"] = csrf_token
        return self.client.post(
            path,
            data=json.dumps(payload),
            content_type="application/json",
            **headers,
        )

    def test_register_creates_user_with_hashed_password_and_session(self):
        response = self.post_json(
            "/api/auth/register/",
            {
                "username": "alice",
                "email": "alice@example.com",
                "password": "Distinct!Passphrase2030",
            },
            self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username="alice")
        self.assertTrue(user.check_password("Distinct!Passphrase2030"))
        self.assertNotEqual(user.password, "Distinct!Passphrase2030")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

    def test_register_rejects_weak_password(self):
        response = self.post_json(
            "/api/auth/register/",
            {"username": "alice", "password": "short"},
            self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("details", response.json())
        self.assertFalse(User.objects.filter(username="alice").exists())

    def test_register_rejects_duplicate_username(self):
        User.objects.create_user(username="alice", password="Distinct!Passphrase2030")

        response = self.post_json(
            "/api/auth/register/",
            {"username": "alice", "password": "Another!Passphrase2030"},
            self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"], "Acest username există deja")

    def test_register_rejects_invalid_email(self):
        response = self.post_json(
            "/api/auth/register/",
            {
                "username": "alice",
                "email": "not-an-email",
                "password": "Distinct!Passphrase2030",
            },
            self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"], "Email invalid")

    def test_register_requires_csrf_token(self):
        response = self.post_json(
            "/api/auth/register/",
            {"username": "alice", "password": "Distinct!Passphrase2030"},
        )

        self.assertEqual(response.status_code, 403)

    def test_login_and_logout_manage_session(self):
        User.objects.create_user(
            username="alice",
            email="alice@example.com",
            password="Distinct!Passphrase2030",
        )

        response = self.post_json(
            "/api/auth/login/",
            {"username": "alice", "password": "Distinct!Passphrase2030"},
            self.get_csrf_token(),
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

        response = self.client.post(
            "/api/auth/logout/",
            HTTP_X_CSRFTOKEN=self.get_csrf_token(),
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_login_rejects_invalid_credentials(self):
        response = self.post_json(
            "/api/auth/login/",
            {"username": "missing", "password": "wrong"},
            self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 401)

    def test_auth_endpoints_reject_malformed_json(self):
        response = self.client.post(
            "/api/auth/login/",
            data="[]",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.get_csrf_token(),
        )

        self.assertEqual(response.status_code, 400)
