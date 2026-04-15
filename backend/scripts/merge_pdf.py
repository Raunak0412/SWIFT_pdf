import json
import os
import sys

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def main() -> int:
    if len(sys.argv) < 4:
        emit({"error": "Usage: merge_pdf.py <output_path> <pdf_path_1> <pdf_path_2> [...]"})
        return 1

    output_path = sys.argv[1]
    input_paths = sys.argv[2:]

    for input_path in input_paths:
        if not os.path.exists(input_path):
            emit({"error": f"Input file not found: {input_path}"})
            return 1

    merged = fitz.open()
    total = len(input_paths)

    try:
        for index, input_path in enumerate(input_paths):
            with fitz.open(input_path) as src:
                merged.insert_pdf(src)
            progress = min(95, int(((index + 1) / total) * 90))
            emit({"progress": progress})

        merged.save(output_path, deflate=True, garbage=3)
        emit({"progress": 100, "outputPath": output_path})
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1
    finally:
        merged.close()


if __name__ == "__main__":
    sys.exit(main())
