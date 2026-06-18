import json
import os
import shutil
import subprocess
import sys
import tempfile


ALLOWED_EXTENSIONS = {".docx", ".pptx", ".xlsx"}
OFFICE_BIN = os.environ.get("OFFICE_BIN", "").strip()


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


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
        emit({"error": "Usage: office_to_pdf.py <output_pdf_path> <input_office_path>"})
        return 1

    output_path = sys.argv[1]
    input_path = sys.argv[2]

    if not os.path.exists(input_path):
        emit({"error": f"Input file not found: {input_path}"})
        return 1

    extension = os.path.splitext(input_path)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        emit({"error": f"Unsupported Office extension: {extension}"})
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

    emit({"progress": 10})
    temp_dir = tempfile.mkdtemp(prefix="swiftpdf-office2pdf-")
    try:
        command = [
            office_binary,
            "--headless",
            "--convert-to",
            "pdf",
            "--outdir",
            temp_dir,
            input_path,
        ]
        process = subprocess.run(command, capture_output=True, text=True)
        if process.returncode != 0:
            combined_error = (process.stderr or process.stdout or "").strip()
            raise RuntimeError(combined_error or "LibreOffice conversion failed.")

        basename = os.path.splitext(os.path.basename(input_path))[0]
        converted_path = os.path.join(temp_dir, f"{basename}.pdf")
        if not os.path.exists(converted_path):
            raise RuntimeError("LibreOffice conversion completed but output PDF was not found.")

        emit({"progress": 85})
        shutil.copyfile(converted_path, output_path)
        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
