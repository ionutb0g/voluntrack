from django.db import models

from api.common import new_id


class Image(models.Model):
    id = models.CharField(primary_key=True, default=new_id, max_length=64)
    owner = models.ForeignKey("accounts.Person", on_delete=models.CASCADE)
    body = models.BinaryField()
    mime = models.TextField()
