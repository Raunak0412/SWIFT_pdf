import json
import os
import shutil
import sys
import tempfile
import zipfile

import fitz


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def parse_ranges(spec: str, total_pages: int) -> list[tuple[int, int]]:
    result: list[tuple[int, int]] = []
    for raw in spec.split(","):
        part = raw.strip()
        if not part:
            continue

        if "-" in part:
            start_raw, end_raw = part.split("-", 1)
            start = int(start_raw)
            end = int(end_raw)
        else:
            start = int(part)
            end = start

        if start < 1 or end < 1 or start > total_pages or end > total_pages:
            raise ValueError(f"Range out of bounds: {part}")
        if end < start:
            raise ValueError(f"Invalid range: {part}")

        result.append((start - 1, end - 1))

    if not result:
        raise ValueError("No valid split ranges provided.")
    return result


def build_segments(mode: str, split_range: str, split_every: int, total_pages: int) -> list[tuple[int, int]]:
    if total_pages == 0:
        return []

    if mode == "range":
        return parse_ranges(split_range, total_pages)
    if mode == "every-n-pages":
        if split_every <= 0:
            raise ValueError("splitEvery must be >= 1")
        segments = []
        page = 0
        while page < total_pages:
            end = min(total_pages - 1, page + split_every - 1)
            segments.append((page, end))
            page = end + 1
        return segments
    if mode == "individual-pages":
        return [(index, index) for index in range(total_pages)]

    raise ValueError(f"Unsupported split mode: {mode}")


def main() -> int:
    if len(sys.argv) != 6:
        emit(
            {
                "error": "Usage: split_pdf.py <output_zip_path> <mode> <split_range> <split_every> <input_pdf_path>"
            }
        )
        return 1

    output_zip = sys.argv[1]
    mode = sys.argv[2]
    split_range = sys.argv[3]
    split_every = int(sys.argv[4])
    input_pdf = sys.argv[5]

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    temp_dir = tempfile.mkdtemp(prefix="swiftpdf-split-")
    created_files: list[str] = []

    try:
        with fitz.open(input_pdf) as source:
            segments = build_segments(mode, split_range, split_every, source.page_count)
            if not segments:
                raise ValueError("No pages available to split.")

            total_segments = len(segments)
            for index, (start, end) in enumerate(segments):
                part_path = os.path.join(temp_dir, f"part_{index + 1:02d}_{start + 1}-{end + 1}.pdf")
                with fitz.open() as part_doc:
                    part_doc.insert_pdf(source, from_page=start, to_page=end)
                    part_doc.save(part_path, deflate=True, garbage=3)
                created_files.append(part_path)

                progress = min(95, int(((index + 1) / total_segments) * 90))
                emit({"progress": progress})

        with zipfile.ZipFile(output_zip, "w", zipfile.ZIP_DEFLATED) as archive:
            for file_path in created_files:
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
