import re

from django.urls import path

from accounts import urls as accounts
from activities import urls as activities
from gamification import urls as gamification
from organizations import urls as organizations
from organizations.images import serve

from .contract import endpoint, spec

registry = {}
for module in (accounts, activities, organizations, gamification):
    for role in ("public", "authenticated", "volunteer", "organization"):
        for name, handler in getattr(module, role, {}).items():
            if name in registry:
                raise RuntimeError(f"Duplicate operation: {name}")
            registry[name] = (role, handler)

urlpatterns = [path("images/<str:image_id>/", serve, name="image")]
for route, methods in spec["paths"].items():
    pattern = re.sub(r"{(\w+)}", r"<str:\1>", route.lstrip("/"))
    urlpatterns.append(path(pattern, endpoint(methods, registry)))
