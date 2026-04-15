import json
import os
import sys

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def main() -> int:
    if len(sys.argv) < 4:
        emit({"error": "Usage: rotate_pdf.py <output_path> <rotation> <pdf_path_1> [pdf_path_2 ...]"})
        return 1

    output_path = sys.argv[1]
    rotation = int(sys.argv[2])
    input_paths = sys.argv[3:]

    if rotation not in (90, 180, 270):
        emit({"error": f"Unsupported rotation value: {rotation}"})
        return 1

    for input_path in input_paths:
        if not os.path.exists(input_path):
            emit({"error": f"Input file not found: {input_path}"})
            return 1

    combined = fitz.open()

    try:
        total_inputs = len(input_paths)
        for index, input_path in enumerate(input_paths):
            with fitz.open(input_path) as src:
                combined.insert_pdf(src)
            emit({"progress": min(40, int(((index + 1) / total_inputs) * 40))})

        total_pages = max(1, combined.page_count)
        for index, page in enumerate(combined):
            page.set_rotation((page.rotation + rotation) % 360)
            emit({"progress": 40 + min(55, int(((index + 1) / total_pages) * 55))})

        combined.save(output_path, deflate=True, garbage=3)
        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        combined.close()


if __name__ == "__main__":
    sys.exit(main())
