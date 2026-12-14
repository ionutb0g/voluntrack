from io import BytesIO

from django.http import HttpResponse
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe
from PIL import Image as Picture

from activities.models import Activity
from api.common import Problem, require

from .models import Image


def upload(owner, file, *, limit_mb):
    require(file.size <= limit_mb * 1024**2, "Imagine prea mare.", 413)
    try:
        with Picture.open(file) as picture:
            require(
                picture.format in ["JPEG", "PNG", "WEBP"]
                and picture.width * picture.height <= 24_000_000,
                "Format invalid.",
                415,
            )
            output = BytesIO()
            picture.save(output, format=picture.format)
            mime = picture.get_format_mimetype()
    except (OSError, ValueError, Picture.DecompressionBombError) as error:
        raise Problem("Imagine invalidă.", 415) from error
    image = Image.objects.create(owner=owner, body=output.getvalue(), mime=mime)
    return reverse("image", kwargs={"image_id": image.pk})


@never_cache
@require_safe
def serve(request, image_id):
    if not request.user.is_authenticated:
        return HttpResponse(status=401)
    image = Image.objects.select_related("owner").filter(pk=image_id).first()
    if not image or (
        image.owner.user_id != request.user.id
        and image.owner.logo != request.path
        and not Activity.objects.filter(published=True, cover=request.path).exists()
    ):
        return HttpResponse(status=404)
    return HttpResponse(image.body, content_type=image.mime)
