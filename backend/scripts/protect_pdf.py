import json
import os
import sys

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def main() -> int:
    if len(sys.argv) != 4:
        emit({"error": "Usage: protect_pdf.py <output_pdf_path> <password> <input_pdf_path>"})
        return 1

    output_path = sys.argv[1]
    password = sys.argv[2]
    input_pdf = sys.argv[3]

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    if len(password.strip()) < 1:
        emit({"error": "Password cannot be empty."})
        return 1

    try:
        emit({"progress": 20})
        with fitz.open(input_pdf) as document:
            document.save(
                output_path,
                encryption=fitz.PDF_ENCRYPT_AES_128,
                owner_pw=password,
                user_pw=password,
                permissions=fitz.PDF_PERM_ACCESSIBILITY,
                deflate=True,
                garbage=3,
            )

        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
