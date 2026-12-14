from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path(settings.URL_PREFIX + "admin/", admin.site.urls),
    path(settings.URL_PREFIX, include("api.urls")),
]
