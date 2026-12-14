from . import views

public = {"getCsrf": views.csrf, "register": views.register, "login": views.login}
authenticated = {"getMe": views.me, "logout": views.logout}
