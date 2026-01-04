# GenAI Data Quality Platform

Lightweight Flask + Pandas app for analyzing tabular CSV datasets with AI-powered insights and visualizations.

## Quick start

Prereqs: Python 3.8+ and pip

1. (Recommended) Create and activate a virtual environment:

   Windows (PowerShell):
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Run the app:

   ```bash
   python app.py
   ```

4. Open the UI in your browser: http://localhost:5000

## Usage

- Upload a CSV using the upload panel. The UI must be served from the Flask server (http://localhost:5000) for uploads to work.
- Click `Run Analysis` to compute Data Quality Scores (DQS), generate visualizations, and AI insights.
- Use the `Chart Type` selector to change the distribution/outlier visualization (includes `Boxplot` if plugin available).
- Click `Export for Tableau (CSV)` to download a column-level CSV you can import into Tableau.

## Files of interest

- `app.py` — Flask routes and API endpoints.
- `data_processor.py` — Dataset analysis, visualizations and DQS calculations.
- `database.py` — SQLite storage and `_json_serializer` helper (converts NumPy / pandas types to JSON-serializable values).
- `template/` — Frontend HTML/CSS/JS. Main files: `index.html`, `script.js`, `styles.css`.
- `uploads/` — Uploaded CSV files.

## Notes & troubleshooting

- If the browser reports "file not uploading":
  - Ensure the Flask server is running (`python app.py`) and you opened the UI from http://localhost:5000 (not `file://`).
  - Check DevTools → Network / Console for errors (CORS, blocked request, JS errors).
- The code includes a `default` JSON serializer in `database.py` to handle `numpy.int64`, `pandas.Timestamp`, arrays, etc. If you still see serialization errors, confirm that objects returned by analysis are converted with `json.dumps(..., default=_json_serializer)`.
- The app ships with a Chart.js boxplot plugin loaded from CDN. If boxplots do not render, the UI will fall back to an outlier-count bar chart.

## Running small checks (examples)

Run a quick DQS test using the included processor (from project root):

```bash
python - <<'PY'
from data_processor import DataProcessor
import pandas as pd
import numpy as np
df = pd.DataFrame({'a': np.array([1,2,3], dtype='int64'), 'b':[1.2,2.5,3.1]})
print(DataProcessor().calculate_data_quality_scores(df))
PY
```

## Next improvements (optional)

- Add automated tests and CI.
- Export direct Tableau Hyper files (requires `tableauhyperapi`).
- Server-side pagination/sample endpoints for previewing very large CSVs.

If you want, I can add a `requirements-dev.txt` and a small test runner next.

---
Generated/updated by development helper on Jan 04, 2026.
