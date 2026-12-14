from django.urls import path
from . import views

urlpatterns = [
    path("", views.organizations_collection, name="org-list-create"),
    path("<int:org_id>/", views.organization_detail, name="org-detail"),
    path("<int:org_id>/members/", views.organization_members_view, name="org-members"),
    path(
        "<int:org_id>/members/<int:member_id>/",
        views.organization_member_detail,
        name="org-member-detail",
    ),
    path("my/memberships/", views.my_memberships_view, name="my-memberships"),
    path("<int:org_id>/review/", views.review_organization_view, name="org-review"),
    path("<int:org_id>/", views.organization_detail_view, name="org-detail"),
    path("<int:org_id>/activities/", views.organization_activities_view, name="org-activities"),
    path("coordinators/", views.org_coordinators_view, name="org-coordinators"),
    path("coordinators/<int:coordinator_id>/", views.coordinator_detail_view, name="coordinator-detail"),
]