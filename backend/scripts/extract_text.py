import json
import os
import sys

import fitz
from PIL import Image, ImageOps

try:
    import pytesseract  # type: ignore
except Exception:
    pytesseract = None

try:
    import pillow_heif  # type: ignore

    pillow_heif.register_heif_opener()
except Exception:
    pillow_heif = None


LANGUAGE_MAP = {
    "auto": "eng+hin",
    "en": "eng",
    "hi": "hin",
}


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def ocr_image_file(image_path: str, language: str) -> str:
    if pytesseract is None:
        raise RuntimeError("pytesseract is not installed. Install it to enable OCR extraction.")

    image = Image.open(image_path)
    image = ImageOps.exif_transpose(image)
    text = pytesseract.image_to_string(image, lang=language)
    image.close()
    return text


def ocr_pdf_file(pdf_path: str, language: str) -> str:
    if pytesseract is None:
        raise RuntimeError("pytesseract is not installed. Install it to enable OCR extraction.")

    pages_text: list[str] = []
    with fitz.open(pdf_path) as document:
        total = max(1, document.page_count)
        for index, page in enumerate(document):
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
            mode = "RGB" if pix.n < 4 else "RGBA"
            image = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
            if image.mode != "RGB":
                image = image.convert("RGB")
            page_text = pytesseract.image_to_string(image, lang=language)
            pages_text.append(page_text.strip())
            image.close()

            progress = 25 + min(65, int(((index + 1) / total) * 65))
            emit({"progress": progress})

    return "\n\n".join(item for item in pages_text if item)


def extract_pdf_text(pdf_path: str) -> str:
    pages: list[str] = []
    with fitz.open(pdf_path) as document:
        total = max(1, document.page_count)
        for index, page in enumerate(document):
            text = page.get_text("text").strip()
            if text:
                pages.append(text)
            progress = min(20, int(((index + 1) / total) * 20))
            emit({"progress": progress})
    return "\n\n".join(pages)


def main() -> int:
    if len(sys.argv) != 4:
        emit({"error": "Usage: extract_text.py <output_txt_path> <ocr_language:auto|en|hi> <input_path>"})
        return 1

    output_path = sys.argv[1]
    ocr_language = sys.argv[2]
    input_path = sys.argv[3]

    if not os.path.exists(input_path):
        emit({"error": f"Input file not found: {input_path}"})
        return 1

    language = LANGUAGE_MAP.get(ocr_language)
    if language is None:
        emit({"error": f"Unsupported OCR language: {ocr_language}"})
        return 1

    extension = os.path.splitext(input_path)[1].lower()
    if extension not in (".pdf", ".jpg", ".jpeg", ".png", ".webp", ".heic"):
        emit({"error": f"Unsupported file extension for extraction: {extension}"})
        return 1

    warnings: list[str] = []

    try:
        extracted_text = ""
        if extension == ".pdf":
            extracted_text = extract_pdf_text(input_path)
            if len(extracted_text.strip()) < 20:
                warnings.append("Low embedded text detected. OCR fallback was applied.")
                extracted_text = ocr_pdf_file(input_path, language)
        else:
            emit({"progress": 20})
            extracted_text = ocr_image_file(input_path, language)

        if not extracted_text.strip():
            raise RuntimeError("No text could be extracted from the provided file.")

        emit({"progress": 95})
        with open(output_path, "w", encoding="utf-8") as output:
            output.write(extracted_text)

        emit({"progress": 100, "outputPath": output_path, "warnings": warnings})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
