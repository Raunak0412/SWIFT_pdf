import json
import os
import shutil
import subprocess
import sys
import tempfile


ALLOWED_EXTENSIONS = {".docx", ".pptx", ".xlsx"}


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def resolve_office_binary() -> str | None:
    return shutil.which("libreoffice") or shutil.which("soffice")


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
                "error": "LibreOffice not found on PATH. Install LibreOffice and expose 'soffice' or 'libreoffice'."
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
