from django.conf import settings
from django.db import models

from api.common import new_id


class Person(models.Model):
    """One sign-in identity. Coordinator access is granted per organisation."""

    id = models.CharField(primary_key=True, default=new_id, max_length=64)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    name = models.TextField()
    organization = models.BooleanField(default=False)
    logo = models.TextField(null=True, blank=True)
    members = models.ManyToManyField(
        "self", symmetrical=False, related_name="teams", blank=True
    )
    invited = models.ManyToManyField(
        "self", symmetrical=False, related_name="offers", blank=True
    )

    def __str__(self):
        return self.name
