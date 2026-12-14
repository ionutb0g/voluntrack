from django.contrib.auth.models import User
from django.test import TestCase

from .models import Person


class AuthenticationTests(TestCase):
    def register(self, email="user@example.test", password="Distinct!Passphrase2030"):
        return self.client.post(
            "/api/auth/register/",
            {"name": "Voluntar", "email": email, "password": password},
            content_type="application/json",
        )

    def test_password_and_session(self):
        self.assertEqual(self.register().status_code, 201)
        user = User.objects.get(email="user@example.test")
        self.assertTrue(user.check_password("Distinct!Passphrase2030"))
        self.assertEqual(
            self.client.get("/api/auth/me/").json()["accountType"], "volunteer"
        )
        self.assertEqual(self.register("USER@example.test").status_code, 400)
        self.assertEqual(Person.objects.count(), 1)

    def test_invalid_registration(self):
        self.assertEqual(self.register(password="short").status_code, 400)
        self.assertEqual(self.register("invalid-email").status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_invalid_login(self):
        self.assertEqual(
            self.client.post(
                "/api/auth/login/", [], content_type="application/json"
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/login/",
                {"email": "nobody@example.test", "password": "wrong"},
                content_type="application/json",
            ).status_code,
            401,
        )
