import io
import json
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


def insert_image_page(doc: fitz.Document, image_path: str, page_size: str) -> None:
    image = Image.open(image_path)
    image = ImageOps.exif_transpose(image)
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    elif image.mode == "L":
        image = image.convert("RGB")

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
    image.close()
    buffer.close()


def build_pdf(output_path: str, page_size: str, input_paths: list[str]) -> None:
    document = fitz.open()
    try:
        total = len(input_paths)
        for index, input_path in enumerate(input_paths):
            extension = os.path.splitext(input_path)[1].lower()
            if extension == ".pdf":
                with fitz.open(input_path) as source:
                    document.insert_pdf(source)
            else:
                insert_image_page(document, input_path, page_size)

            progress = min(95, int(((index + 1) / total) * 90))
            emit({"progress": progress})

        if document.page_count == 0:
            raise RuntimeError("No pages were generated from scan input.")

        document.save(output_path, deflate=True)
    finally:
        document.close()


def main() -> int:
    if len(sys.argv) < 4:
        emit({"error": "Usage: scan_to_pdf.py <output_path> <page_size> <input_paths...>"})
        return 1

    output_path = sys.argv[1]
    page_size = sys.argv[2]
    input_paths = sys.argv[3:]

    if page_size not in ("A4", "Letter", "Fit"):
        emit({"error": f"Unsupported page size: {page_size}"})
        return 1

    for input_path in input_paths:
        if not os.path.exists(input_path):
            emit({"error": f"Input file not found: {input_path}"})
            return 1

    try:
        build_pdf(output_path, page_size, input_paths)
        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
