import sys
from typing import Any, List


def extract_tables(pdf_path: str) -> List[Any]:
    """
    Extracts line-item tables using Camelot (best for digital PDFs).
    Runs both 'lattice' and 'stream' flavors and de-duplicates similar tables.
    """
    extracted_dfs = []
    try:
        import camelot

        seen_signatures = set()
        flavor_configs = [
            ("lattice", {"line_scale": 40}),
            ("stream", {"row_tol": 10, "column_tol": 10}),
        ]
        for flavor, options in flavor_configs:
            try:
                tables = camelot.read_pdf(
                    pdf_path,
                    pages="1-end",
                    flavor=flavor,
                    strip_text="\n",
                    **options,
                )
            except Exception as flavor_exc:
                print(
                    f"[Warning] Camelot {flavor} failed for {pdf_path}: {flavor_exc}",
                    file=sys.stderr,
                )
                continue

            for t in tables:
                df = t.df
                shape = tuple(df.shape)
                head = ""
                try:
                    head = "|".join(df.iloc[0].astype(str).tolist()) if len(df.index) > 0 else ""
                except Exception:
                    head = ""
                signature = (shape, head.strip().lower())
                if signature in seen_signatures:
                    continue
                seen_signatures.add(signature)
                extracted_dfs.append(df)

    except Exception as e:
        print(
            f"[Warning] Camelot extraction failed for {pdf_path}: {e}", file=sys.stderr
        )

    return extracted_dfs


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        dfs = extract_tables(sys.argv[1])
        for i, df in enumerate(dfs):
            print(f"--- Table {i+1} ---", file=sys.stderr)
            print(df.to_string(), file=sys.stderr)
