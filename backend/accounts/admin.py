from django.contrib import admin

from .models import Person


@admin.register(Person)
class PersonAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "organization")
    search_fields = ("name", "user__email")
    fields = ("user", "name", "organization")

    def get_readonly_fields(self, request, obj=None):
        return ("user", "organization") if obj else ()
