import json
import os
import shutil
import subprocess
import sys
import tempfile

import fitz


OFFICE_BIN = os.environ.get("OFFICE_BIN", "").strip()


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def detect_scanned_warning(pdf_path: str) -> list[str]:
    warnings: list[str] = []
    try:
        with fitz.open(pdf_path) as document:
            if document.page_count == 0:
                return ["Input PDF has no pages."]

            extracted_chars = 0
            for page in document:
                extracted_chars += len(page.get_text("text").strip())

            if extracted_chars < max(30, document.page_count * 8):
                warnings.append(
                    "This PDF appears scanned/image-based. Editable Word output quality may vary."
                )
    except Exception:
        pass

    return warnings


def resolve_office_binary() -> str | None:
    if OFFICE_BIN:
        if os.path.isabs(OFFICE_BIN) and os.path.exists(OFFICE_BIN):
            return OFFICE_BIN

        resolved = shutil.which(OFFICE_BIN)
        if resolved:
            return resolved

    candidates = [
        "libreoffice",
        "soffice",
        "libreoffice.exe",
        "soffice.exe",
    ]

    for candidate in candidates:
        resolved = shutil.which(candidate)
        if resolved:
            return resolved

    if os.name == "nt":
        common_roots = [
            os.environ.get("PROGRAMFILES", r"C:\Program Files"),
            os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)"),
        ]

        for root in common_roots:
            for relative in (
                r"LibreOffice\program\soffice.exe",
                r"LibreOffice\program\libreoffice.exe",
            ):
                candidate = os.path.join(root, relative)
                if os.path.exists(candidate):
                    return candidate

    return None


def main() -> int:
    if len(sys.argv) != 3:
        emit({"error": "Usage: pdf_to_word.py <output_docx_path> <input_pdf_path>"})
        return 1

    output_path = sys.argv[1]
    input_pdf = sys.argv[2]

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    office_binary = resolve_office_binary()
    if office_binary is None:
        emit(
            {
                "error": (
                    "LibreOffice not found. Install LibreOffice, add 'soffice' to PATH, "
                    "or set OFFICE_BIN to the full executable path."
                )
            }
        )
        return 1

    warnings = detect_scanned_warning(input_pdf)
    emit({"progress": 10})

    temp_dir = tempfile.mkdtemp(prefix="swiftpdf-pdf2word-")
    try:
        command = [
            office_binary,
            "--headless",
            "--convert-to",
            "docx",
            "--outdir",
            temp_dir,
            input_pdf,
        ]
        process = subprocess.run(command, capture_output=True, text=True)
        if process.returncode != 0:
            combined_error = (process.stderr or process.stdout or "").strip()
            raise RuntimeError(combined_error or "LibreOffice conversion failed.")

        emit({"progress": 85})
        basename = os.path.splitext(os.path.basename(input_pdf))[0]
        converted_path = os.path.join(temp_dir, f"{basename}.docx")
        if not os.path.exists(converted_path):
            raise RuntimeError("LibreOffice conversion completed but output DOCX was not found.")

        shutil.copyfile(converted_path, output_path)
        emit(
            {
                "progress": 100,
                "outputPath": output_path,
                "warnings": warnings,
                "metadata": {"scannedWarning": bool(warnings)},
            }
        )
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
