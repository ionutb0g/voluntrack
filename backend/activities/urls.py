from django.urls import path
from . import views

urlpatterns = [
    path("", views.activities_collection, name="activity-list-create"),
    path("<int:activity_id>/", views.activity_detail, name="activity-detail"),
    path("<int:activity_id>/shifts/", views.activity_shifts_view, name="activity-shifts"),
    path(
        "<int:activity_id>/coordinators/",
        views.activity_coordinators_view,
        name="activity-coordinators",
    ),
    path(
        "<int:activity_id>/applications/",
        views.activity_applications_view,
        name="activity-applications",
    ),
    path(
        "<int:activity_id>/applications/<int:application_id>/withdraw/",
        views.withdraw_application_view,
        name="application-withdraw",
    ),
    path(
        "<int:activity_id>/applications/<int:application_id>/decision/",
        views.review_application_view,
        name="application-decision",
    ),
    path(
        "<int:activity_id>/assignments/",
        views.shift_assignments_view,
        name="shift-assignments",
    ),
    path("<int:activity_id>/clock-in/", views.clock_in_view, name="activity-clock-in"),
    path("time-entries/<int:entry_id>/clock-out/", views.clock_out_view, name="time-entry-clock-out"),
    path(
        "time-entries/<int:entry_id>/validate/",
        views.validate_time_entry_view,
        name="time-entry-validate",
    ),
    path(
        "<int:activity_id>/challenges/",
        views.activity_challenges_view,
        name="activity-challenges",
    ),
    path(
        "challenges/<int:challenge_id>/complete/",
        views.confirm_challenge_completion_view,
        name="challenge-complete",
    ),
    path("<int:activity_id>/feedback/", views.create_feedback_view, name="activity-feedback"),
    path("my/schedule/", views.my_schedule_view, name="my-schedule"),
    path("my/history/", views.my_history_view, name="my-history"),
    path("notifications/", views.my_notifications_view, name="my-notifications"),
    path(
        "notifications/<int:notification_id>/read/",
        views.mark_notification_read_view,
        name="notification-mark-read",
    ),
    path(
        "<int:activity_id>/announcements/",
        views.activity_announcements_view,
        name="activity-announcements",
    ),
    path("<int:activity_id>/stats/", views.activity_stats_view, name="activity-stats"),
    path(
        "<int:activity_id>/export/csv/",
        views.export_activity_report_csv_view,
        name="activity-export-csv",
    ),
    path("me/shifts/", views.my_shifts_view, name="my-shifts"),
    path("me/shifts/next/", views.my_next_shift_view, name="my-next-shift"),
    path("shifts/<int:shift_id>/apply/", views.shift_apply_view, name="shift-apply"),
    path("shifts/<int:shift_id>/withdraw/", views.shift_withdraw_view, name="shift-withdraw"),
    path("shifts/<int:shift_id>/clock-in/", views.shift_clock_in_view, name="shift-clock-in"),
    path("shifts/<int:shift_id>/clock-out/", views.shift_clock_out_view, name="shift-clock-out"),
]