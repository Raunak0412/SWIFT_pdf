import json
import io
import os
import sys
from typing import Tuple

import fitz
from PIL import Image, ImageOps

try:
    import pillow_heif  # type: ignore

    pillow_heif.register_heif_opener()
except Exception:
    pillow_heif = None


PAGE_SIZES = {
    "A4": (595, 842),
    "Letter": (612, 792),
}


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def fit_size(img_w: int, img_h: int, page_w: int, page_h: int) -> Tuple[int, int]:
    ratio = min(page_w / img_w, page_h / img_h)
    return max(1, int(img_w * ratio)), max(1, int(img_h * ratio))


def render_page_from_image(image: Image.Image, page_size: str) -> Image.Image:
    if page_size == "Fit":
        return image

    page_w, page_h = PAGE_SIZES.get(page_size, PAGE_SIZES["A4"])
    canvas = Image.new("RGB", (page_w, page_h), "white")
    fit_w, fit_h = fit_size(image.width, image.height, page_w - 32, page_h - 32)
    resized = image.resize((fit_w, fit_h), Image.Resampling.LANCZOS)
    offset = ((page_w - fit_w) // 2, (page_h - fit_h) // 2)
    canvas.paste(resized, offset)
    return canvas


def build_pdf(output_path: str, page_size: str, image_paths: list[str]) -> None:
    doc = fitz.open()
    opened_images: list[Image.Image] = []

    try:
        for index, image_path in enumerate(image_paths):
            image = Image.open(image_path)
            image = ImageOps.exif_transpose(image)
            if image.mode not in ("RGB", "L"):
                image = image.convert("RGB")
            elif image.mode == "L":
                image = image.convert("RGB")

            opened_images.append(image)
            page_image = render_page_from_image(image, page_size)
            buffer = io.BytesIO()
            page_image.save(buffer, format="JPEG", quality=92)
            jpeg_bytes = buffer.getvalue()

            if page_size == "Fit":
                width, height = page_image.size
            else:
                width, height = PAGE_SIZES.get(page_size, PAGE_SIZES["A4"])

            page = doc.new_page(width=width, height=height)
            page.insert_image(page.rect, stream=jpeg_bytes)
            if page_image is not image:
                page_image.close()
            buffer.close()

            progress = min(95, int(((index + 1) / len(image_paths)) * 90))
            emit({"progress": progress})

        doc.save(output_path, deflate=True)
    finally:
        for image in opened_images:
            try:
                image.close()
            except Exception:
                pass
        doc.close()


def main() -> int:
    if len(sys.argv) < 4:
        emit({"error": "Usage: image_to_pdf.py <output_path> <page_size> <image_paths...>"})
        return 1

    output_path = sys.argv[1]
    page_size = sys.argv[2]
    image_paths = sys.argv[3:]

    if not image_paths:
        emit({"error": "No input images were provided."})
        return 1

    try:
        for image_path in image_paths:
            if not os.path.exists(image_path):
                emit({"error": f"Image not found: {image_path}"})
                return 1

        build_pdf(output_path, page_size, image_paths)
        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
