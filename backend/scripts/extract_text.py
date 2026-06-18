import json
import os
import sys

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def extract_pdf_text(pdf_path: str) -> str:
    """Extract embedded text from a PDF using PyMuPDF (no OCR needed)."""
    pages: list[str] = []
    with fitz.open(pdf_path) as document:
        total = max(1, document.page_count)
        for index, page in enumerate(document):
            text = page.get_text("text").strip()
            if text:
                pages.append(text)
            progress = 10 + min(85, int(((index + 1) / total) * 85))
            emit({"progress": progress})
    return "\n\n".join(pages)


def main() -> int:
    if len(sys.argv) != 3:
        emit({"error": "Usage: extract_text.py <output_txt_path> <input_pdf_path>"})
        return 1

    output_path = sys.argv[1]
    input_path = sys.argv[2]

    if not os.path.exists(input_path):
        emit({"error": f"Input file not found: {input_path}"})
        return 1

    extension = os.path.splitext(input_path)[1].lower()
    if extension != ".pdf":
        emit({"error": f"Only PDF files are supported for text extraction. Got: {extension}"})
        return 1

    try:
        extracted_text = extract_pdf_text(input_path)

        if not extracted_text.strip():
            emit({"error": "No embedded text found in this PDF. Scanned/image-based PDFs are not supported for text extraction."})
            return 1

        emit({"progress": 95})
        with open(output_path, "w", encoding="utf-8") as output:
            output.write(extracted_text)

        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
