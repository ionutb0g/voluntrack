import io
import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.test.client import BOUNDARY, MULTIPART_CONTENT, encode_multipart
from django.utils.timezone import now
from PIL import Image

from accounts.models import Person
from activities.models import Shift

from .contract import spec


class Lifecycle(TestCase):
    def test_api(self):
        used = set()

        def call(
            c, path, data=None, status=200, method=None, revision=None, file=False
        ):
            url = "/api/" + path + "/"
            method = method or ("GET" if data is None else "POST")
            kwargs = {}
            if method != "GET":
                token = c.get("/api/auth/csrf/").json()["csrfToken"]
                kwargs["HTTP_X_CSRFTOKEN"] = token
                if revision is not None:
                    kwargs["HTTP_IF_MATCH"] = f'"{revision}"'
            resp = c.generic(
                method,
                url,
                encode_multipart(BOUNDARY, data)
                if file
                else json.dumps(data)
                if data is not None
                else "",
                content_type=MULTIPART_CONTENT if file else "application/json",
                **kwargs,
            )
            self.assertEqual(resp.status_code, status, (path, resp.content[:300]))
            if status < 300:
                used.add((method, resp.resolver_match.route))
            return resp.json() if status != 204 else None

        def photo():
            buf = io.BytesIO()
            Image.new("RGB", (4, 4)).save(buf, "PNG")
            return SimpleUploadedFile(
                "pic.png", buf.getvalue(), content_type="image/png"
            )

        def credentials(name):
            return dict(email=name + "@example.test", password="testpass123")

        o, v, c, d = [Client(enforce_csrf_checks=True) for i in range(4)]
        Person.objects.create(
            user=User.objects.create_user(
                "org@example.test", "org@example.test", "testpass123"
            ),
            name="Org",
            organization=True,
        )
        self.assertEqual(o.post("/api/auth/login/", {}).status_code, 403)
        call(o, "auth/csrf")
        oid = call(o, "auth/login", credentials("org"))["id"]
        call(o, "auth/me")
        call(o, "org/profile")
        logo = call(o, "org/profile", dict(logo=photo()), method="PATCH", file=True)
        self.assertEqual(o.get(logo["logoUrl"]).status_code, 200)
        for browser, name in [(c, "coordinator"), (v, "volunteer"), (d, "second")]:
            call(browser, "auth/register", dict(**credentials(name), name=name), 201)
        vid = call(v, "auth/me")["id"]
        cid = call(c, "auth/me")["id"]
        did = call(d, "auth/me")["id"]
        inv = "org/coordinator-invitations"

        def invite(name):
            call(o, inv, dict(email=name + "@example.test"), 201)

        invite("volunteer")
        call(o, inv)
        call(v, "me/coordinator-invitations")
        call(o, inv + "/" + vid, status=204, method="DELETE")
        for browser, name in [(c, "coordinator"), (d, "second")]:
            invite(name)
            call(browser, "me/coordinator-invitations/" + oid + "/accept", {})
        call(o, "org/coordinators")
        call(c, "coordinators/" + cid)
        call(c, "organisations/" + oid)
        path = "org/activities"
        call(v, path, status=403)
        draft = path + "/" + call(o, path, dict(title="discard"), 201)["id"]
        call(o, draft, status=412, method="DELETE", revision=2)
        call(o, draft, status=204, method="DELETE", revision=1)
        aid = call(o, path, dict(title="Planting"), 201)["id"]
        draft = path + "/" + aid
        call(o, path)
        call(o, draft)
        call(v, "activities/" + aid, status=404)
        call(o, draft, dict(revision="1", cover=photo()), method="PATCH", file=True)
        call(o, draft, dict(revision=1, title="stale"), 409, "PATCH")
        start = now().replace(microsecond=0) + timedelta(hours=1)

        def row(at):
            return dict(
                startsAt=at.isoformat(),
                endsAt=(at + timedelta(minutes=95)).isoformat(),
                capacity=1,
            )

        call(
            o,
            draft,
            dict(
                revision=2,
                locationName="Park",
                description="Garden",
                challengeBudget=40,
                coordinatorIds=[cid, did],
                shifts=[
                    row(start),
                    row(start + timedelta(minutes=2)),
                    row(start + timedelta(minutes=95)),
                ],
            ),
            method="PATCH",
        )
        call(o, draft + "/publish", dict(revision=3))
        call(o, draft)
        call(c, "organisations/" + oid + "/activities")
        call(v, "activities")
        sid, over, adj = [s["id"] for s in call(v, "activities/" + aid)["shifts"]]
        me = "shifts/" + sid
        call(c, me + "/apply", {}, 403)
        call(v, me + "/apply", {}, 201)
        call(v, "shifts/" + over + "/apply", {}, 409)
        call(v, "shifts/" + adj + "/apply", {}, 201)
        call(v, "shifts/" + adj + "/withdraw", {})
        roster = "coordinator/shifts/" + sid + "/applications"
        call(v, roster, status=403)
        call(c, roster)
        call(c, roster + "/" + vid, dict(status="confirmed"), method="PATCH")
        call(v, "me/shifts")
        call(v, "me/shifts/next")
        call(v, me + "/clock-in", {}, 409)
        att = "coordinator/shifts/" + sid + "/attendance/" + vid
        with patch(
            "api.contract.timezone.now", return_value=start - timedelta(minutes=2)
        ):
            call(v, me + "/clock-in", {})
            call(c, att + "/reject", {})
            call(v, me + "/clock-in", {})
            call(c, att + "/validate", {})
        with patch(
            "api.contract.timezone.now", return_value=start + timedelta(minutes=2)
        ):
            call(c, att, dict(clockedInAt=start.isoformat()), method="PATCH")
            call(c, att + "/clock-out", {})
            call(c, att + "/feedback", dict(vote="negative"), 201)
            call(d, att + "/feedback", dict(vote="positive"), 409)
        board = "coordinator/activities/" + aid + "/challenges"
        call(c, board)
        terms = dict(title="Flowers", description="Plant flowers", gems=20)
        task = board + "/" + call(c, board, terms, 201)["id"]
        call(c, task, dict(revision=1, **terms), method="PATCH")
        call(c, task, status=204, method="DELETE", revision=2)
        task = board + "/" + call(c, board, terms, 201)["id"]
        call(c, board, dict(terms, gems=21), 409)
        call(c, task + "/awards", dict(revision=1, userIds=[vid]), 201)
        call(c, task + "/awards", dict(revision=2, userIds=[vid]), 409)
        self.assertEqual(call(v, "me/gems")[0]["gems"], 20)
        call(o, "org/coordinators/" + did, status=204, method="DELETE")
        call(o, "org/coordinators/" + cid, status=409, method="DELETE")
        call(d, board, status=403)
        # Reuse the other shifts to exercise volunteer and automatic checkout.
        for i, key in enumerate([over, adj]):
            s = Shift.objects.get(pk=key)
            s.applications.update_or_create(
                person_id=vid, defaults={"status": "confirmed"}
            )
            with patch("api.contract.timezone.now", return_value=s.start):
                call(v, "shifts/" + key + "/clock-in", {})
                call(
                    c,
                    "coordinator/shifts/" + key + "/attendance/" + vid + "/validate",
                    {},
                )
            with patch(
                "api.contract.timezone.now",
                return_value=s.start + timedelta(minutes=10),
            ):
                if not i:
                    call(v, "shifts/" + key + "/clock-out", {})
        with patch(
            "api.contract.timezone.now", return_value=s.end + timedelta(minutes=1)
        ):
            for _ in range(2):
                self.assertEqual(call(v, "me/gems")[0]["gems"], 31)
        call(v, "auth/logout", {}, 204)
        call(v, "auth/me", status=401)
        self.assertEqual(
            len(used), sum(len(methods) for methods in spec["paths"].values())
        )
