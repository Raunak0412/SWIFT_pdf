import json
import os
import sys

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def parse_delete_spec(spec: str, total_pages: int) -> set[int]:
    selected: set[int] = set()
    cleaned = spec.strip()
    if not cleaned:
        return selected

    for chunk in cleaned.split(","):
        part = chunk.strip()
        if not part:
            continue

        if "-" in part:
            left, right = part.split("-", 1)
            start = int(left)
            end = int(right)
        else:
            start = int(part)
            end = start

        if start < 1 or end < 1 or start > total_pages or end > total_pages:
            raise ValueError(f"Delete range out of bounds: {part}")
        if end < start:
            raise ValueError(f"Invalid delete range: {part}")

        for page_number in range(start, end + 1):
            selected.add(page_number - 1)

    return selected


def main() -> int:
    if len(sys.argv) != 4:
        emit({"error": "Usage: delete_pages.py <output_pdf_path> <delete_spec> <input_pdf_path>"})
        return 1

    output_path = sys.argv[1]
    delete_spec = sys.argv[2]
    input_pdf = sys.argv[3]

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    warnings: list[str] = []

    try:
        with fitz.open(input_pdf) as source:
            total_pages = source.page_count
            if total_pages == 0:
                raise RuntimeError("Input PDF has no pages.")

            pages_to_delete = parse_delete_spec(delete_spec, total_pages)
            if not pages_to_delete:
                warnings.append("No pages selected for deletion. Output PDF is unchanged.")

            if len(pages_to_delete) >= total_pages:
                raise RuntimeError("Cannot delete all pages from the PDF.")

            output = fitz.open()
            try:
                kept_pages = 0
                for index in range(total_pages):
                    if index in pages_to_delete:
                        continue
                    output.insert_pdf(source, from_page=index, to_page=index)
                    kept_pages += 1

                    progress = min(95, int((kept_pages / max(1, total_pages - len(pages_to_delete))) * 90))
                    emit({"progress": progress})

                output.save(output_path, deflate=True, garbage=3)
            finally:
                output.close()

        emit(
            {
                "progress": 100,
                "outputPath": output_path,
                "warnings": warnings,
                "metadata": {"deletedPages": len(pages_to_delete)},
            }
        )
        return 0
    except Exception as exc:
        emit({"error": str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
