import io
import json
import os
import shutil
import sys
import tempfile
import zipfile

import fitz
from PIL import Image


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def save_jpg(pix: fitz.Pixmap, file_path: str) -> None:
    mode = "RGB" if pix.n < 4 else "RGBA"
    image = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
    if image.mode != "RGB":
        image = image.convert("RGB")
    image.save(file_path, format="JPEG", quality=92, optimize=True)
    image.close()


def save_png(pix: fitz.Pixmap, file_path: str) -> None:
    png_bytes = pix.tobytes("png")
    with open(file_path, "wb") as output:
        output.write(png_bytes)


def main() -> int:
    if len(sys.argv) != 5:
        emit({"error": "Usage: pdf_to_image.py <output_zip_path> <dpi> <format:jpg|png> <input_pdf_path>"})
        return 1

    output_zip = sys.argv[1]
    dpi = int(sys.argv[2])
    image_format = sys.argv[3].lower()
    input_pdf = sys.argv[4]

    if image_format not in ("jpg", "png"):
        emit({"error": f"Unsupported image format: {image_format}"})
        return 1

    if dpi not in (72, 150, 300):
        emit({"error": f"Unsupported resolution: {dpi}"})
        return 1

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    temp_dir = tempfile.mkdtemp(prefix="swiftpdf-images-")

    try:
        with fitz.open(input_pdf) as document:
            if document.page_count == 0:
                emit({"error": "Input PDF has no pages."})
                return 1

            scale = dpi / 72
            matrix = fitz.Matrix(scale, scale)
            generated_paths: list[str] = []

            for index, page in enumerate(document):
                pix = page.get_pixmap(matrix=matrix, alpha=False)
                output_name = f"page_{index + 1:03d}.{image_format}"
                output_path = os.path.join(temp_dir, output_name)
                if image_format == "jpg":
                    save_jpg(pix, output_path)
                else:
                    save_png(pix, output_path)
                generated_paths.append(output_path)

                progress = min(95, int(((index + 1) / document.page_count) * 90))
                emit({"progress": progress})

        with zipfile.ZipFile(output_zip, "w", zipfile.ZIP_DEFLATED) as archive:
            for file_path in generated_paths:
                archive.write(file_path, os.path.basename(file_path))

        emit({"progress": 100, "outputPath": output_zip})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
