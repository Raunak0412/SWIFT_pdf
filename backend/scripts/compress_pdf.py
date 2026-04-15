import io
import json
import os
import sys

import fitz
from PIL import Image


PRESET_CONFIG = {
    "high-quality": {"scale": 1.35, "quality": 85},
    "balanced": {"scale": 1.0, "quality": 68},
    "whatsapp": {"scale": 0.72, "quality": 45},
}


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def pick_config(preset: str) -> dict:
    return PRESET_CONFIG.get(preset, PRESET_CONFIG["balanced"])


def pixmap_to_jpeg(pix: fitz.Pixmap, quality: int) -> bytes:
    mode = "RGB" if pix.n < 4 else "RGBA"
    image = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
    if image.mode != "RGB":
        image = image.convert("RGB")

    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=quality, optimize=True)
    payload = buffer.getvalue()
    buffer.close()
    image.close()
    return payload


def main() -> int:
    if len(sys.argv) < 4:
        emit({"error": "Usage: compress_pdf.py <output_path> <preset> <pdf_path_1> [pdf_path_2 ...]"})
        return 1

    output_path = sys.argv[1]
    preset = sys.argv[2]
    input_paths = sys.argv[3:]

    for input_path in input_paths:
        if not os.path.exists(input_path):
            emit({"error": f"Input file not found: {input_path}"})
            return 1

    config = pick_config(preset)
    combined = fitz.open()

    try:
        for input_path in input_paths:
            with fitz.open(input_path) as src:
                combined.insert_pdf(src)

        if combined.page_count == 0:
            emit({"error": "No pages available for compression."})
            return 1

        scale = float(config["scale"])
        quality = int(config["quality"])
        matrix = fitz.Matrix(scale, scale)
        compressed = fitz.open()

        try:
            total_pages = combined.page_count
            for index, page in enumerate(combined):
                pix = page.get_pixmap(matrix=matrix, alpha=False)
                jpeg = pixmap_to_jpeg(pix, quality)

                new_page = compressed.new_page(width=page.rect.width, height=page.rect.height)
                new_page.insert_image(new_page.rect, stream=jpeg)

                progress = min(95, int(((index + 1) / total_pages) * 90))
                emit({"progress": progress})

            compressed.save(output_path, deflate=True, garbage=4, clean=True)
        finally:
            compressed.close()

        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        combined.close()


if __name__ == "__main__":
    sys.exit(main())
