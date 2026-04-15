import json
import os
import sys
from statistics import mean


def emit(payload: dict) -> None:
    print(json.dumps(payload), flush=True)


def convert_with_camelot(input_pdf: str, output_xlsx: str) -> tuple[float | None, str]:
    import camelot  # type: ignore

    tables = camelot.read_pdf(input_pdf, pages="all")
    if tables.n == 0:
        raise RuntimeError("No tables detected in PDF.")

    tables.export(output_xlsx, f="excel")
    accuracies = []
    for table in tables:
        report = getattr(table, "parsing_report", {})
        accuracy = report.get("accuracy")
        if isinstance(accuracy, (int, float)):
            accuracies.append(float(accuracy))

    confidence = mean(accuracies) if accuracies else None
    return confidence, "camelot"


def convert_with_tabula(input_pdf: str, output_xlsx: str) -> tuple[float | None, str]:
    import pandas as pd  # type: ignore
    import tabula  # type: ignore

    tables = tabula.read_pdf(input_pdf, pages="all", multiple_tables=True)
    if not tables:
        raise RuntimeError("No tables detected in PDF.")

    with pd.ExcelWriter(output_xlsx, engine="openpyxl") as writer:
        for idx, frame in enumerate(tables):
            sheet_name = f"Table{idx + 1}"
            frame.to_excel(writer, index=False, sheet_name=sheet_name[:31])

    return None, "tabula"


def main() -> int:
    if len(sys.argv) != 3:
        emit({"error": "Usage: pdf_to_excel.py <output_xlsx_path> <input_pdf_path>"})
        return 1

    output_xlsx = sys.argv[1]
    input_pdf = sys.argv[2]

    if not os.path.exists(input_pdf):
        emit({"error": f"Input file not found: {input_pdf}"})
        return 1

    emit({"progress": 10})

    errors: list[str] = []
    try:
        confidence, engine = convert_with_camelot(input_pdf, output_xlsx)
        emit(
            {
                "progress": 100,
                "outputPath": output_xlsx,
                "metadata": {"confidence": confidence, "engine": engine},
            }
        )
        return 0
    except Exception as exc:
        errors.append(f"Camelot failed: {exc}")

    emit({"progress": 60})
    try:
        confidence, engine = convert_with_tabula(input_pdf, output_xlsx)
        emit(
            {
                "progress": 100,
                "outputPath": output_xlsx,
                "metadata": {"confidence": confidence, "engine": engine},
            }
        )
        return 0
    except Exception as exc:
        errors.append(f"Tabula failed: {exc}")

    emit(
        {
            "error": (
                "Unable to extract tables to Excel. "
                "Install camelot-py or tabula-py (+ Java), pandas, and openpyxl. "
                + " | ".join(errors)
            )
        }
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
