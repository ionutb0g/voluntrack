from django.urls import path
from . import views

urlpatterns = [
    path(
        "organizations/<int:org_id>/badges/",
        views.organization_badges_view,
        name="org-badges",
    ),
    path(
        "organizations/<int:org_id>/leaderboard/",
        views.organization_leaderboard_view,
        name="org-leaderboard",
    ),
]