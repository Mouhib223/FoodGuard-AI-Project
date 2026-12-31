# FoodGuard AI — Inspection Report & Implementation Roadmap

Status: **inspection complete, no application code written yet, no ML file touched, nothing committed.**

Date of inspection: 2026-12-31.

> **Update (2026-12-31, later):** the ML assets were delivered and verified end-to-end.
> `ml/foodguard_modele.joblib` (dict bundle: fitted pipeline + 1/3 threshold), both notebooks,
> the dataset, the prepared CSVs and `resultats_modelisation.json` are now in the repo, and
> `ml/test_model_predictions.py` reproduces the Colab outputs exactly (5/5 reference
> decisions, confusion matrix [913, 1, 0, 707], identical final metrics). Blockers B1–B5
> below are resolved; B6 (canonical repo choice) remains. See `ML_INTEGRATION.md`.

---

## 1. Inspection findings

### 1.1 Workspace layout

```
c:\Users\DELL\Desktop\FoodGuard AI Project\        ← outer folder (own .git, no commits)
└── FoodGuard-AI-Project\                          ← inner repo (own .git)
    └── (empty working tree — only .git)
```

* Outer repo: branch `main`, **no commits**, everything untracked.
* Inner repo: branch `main`, **no commits**, **zero objects**, working tree completely empty.
* Inner repo remote: `https://github.com/Mouhib223/FoodGuard-AI-Project.git`.
  A `git fetch origin` was executed (read-only) and returned **no refs**; the GitHub page itself
  confirms the remote repository is **empty** ("This repository is empty").
  So nothing can be recovered from the remote either.

### 1.2 Where the real ML material actually lives (outside the workspace)

A machine-wide read-only search (Desktop / Documents / Downloads) found, in `C:\Users\DELL\Downloads`:

| File | Role | Present? |
|---|---|---|
| `FoodGuard_AI_Preparation_Donnees.ipynb` (~1 MB, 111 cells) | CRISP-DM phase 3 — data preparation notebook (fully readable, code + outputs extracted) | ✅ |
| `FoodGuard_AI_Version_Equipe_Modelisation.pdf` (~1.1 MB, duplicated twice) | CRISP-DM phase 4 — team modeling report (text extracted from the embedded CID-encoded fonts) | ✅ |
| `foodguard_modele.joblib` | **Saved pipeline + threshold** | ❌ **missing everywhere** |
| `FoodGuard_AI_Modelisation.ipynb` | Modeling notebook referenced by the report | ❌ missing |
| `resultats_modelisation.json` | Chosen hyperparameters / metrics referenced by the report | ❌ missing |
| `foodguard_train_prepare.csv` / `foodguard_test_prepare.csv` | Prepared train/test splits produced by the preparation notebook | ❌ missing |
| `Dataset.csv` | Raw dataset (downloadable again — see §2.1) | ❌ missing locally |

The preparation notebook and the modeling report were read in place; nothing in Downloads was
modified. **The saved model artifact does not exist anywhere on this machine**, so no prediction
contract below can be executed yet — only documented from the sources, then verified the moment
the artifact is provided.

### 1.3 Tooling available on this machine

* Node `v24.22.0` + npm `11.19.1` — ✅ frontend work possible immediately.
* Python — ❌ **not installed** (only the Microsoft Store `python.exe` stub; no `py`, no `uv`,
  no conda). Any step that must load a `.joblib` (scikit-learn artifact) requires installing a
  real Python 3.11+ environment first. This is a hard blocker for the backend.

### 1.4 Git plan (unchanged so far)

* Branch `main`, zero commits in both repos, no stashes, nothing staged. Existing state preserved.
* Commit only after this roadmap is reviewed/approved, and commit application scaffolding and
  ML artifacts separately from code changes so the artifact is traceable.

---

## 2. The ML contract (reconstructed from the notebook and the report)

### 2.1 Dataset provenance

Nshekanabo Marius and Stanley Mugisha (2025), *A Multi-Parameter Dataset for Machine Learning
Based Fruit Spoilage Prediction in an IoT-Enabled Cold Storage System*, Mendeley Data,
DOI `10.17632/czz68d9fwj.1`, CC BY 4.0. Direct download URL used by the notebook:

```
https://data.mendeley.com/public-files/datasets/czz68d9fwj/files/d3fd328b-8b98-4bed-a423-7af706c1da21/file_downloaded
```

(Mendeley rejects requests without a browser-like `User-Agent` header.)

Raw columns as delivered: `Fruit`, `Temp`, `Humid (%)`, `Light (Fux)`, `CO2 (pmm)`, `Class`.
Note the misspellings "Fux" and "pmm" in the source; the notebook renames them.

### 2.2 Exact model input format

The saved pipeline is documented to receive **raw measurements** ("on donne les mesures brutes au
modèle enregistré") — i.e. a DataFrame row of five input fields, in this order/naming (post-rename
schema used by the pipeline):

| # | Model input | Unit / domain | Notes |
|---|---|---|---|
| 1 | `Fruit` | categorical: `Banana`, `Orange`, `Pineapple`, `Tomato` | one-hot encoded inside the pipeline |
| 2 | `Temp_C` | °C (integers 21–27 in the data) | renamed from `Temp` |
| 3 | `Humid_pct` | % relative humidity (71–95 in the data) | renamed from `Humid (%)` |
| 4 | `Light_lux` | lux | renamed from `Light (Fux)` |
| 5 | `CO2_ppm` | ppm | renamed from `CO2 (pmm)` |

**Column names matter, not just positions** — scikit-learn pipelines built over pandas
DataFrames key on column names. The API layer must send a DataFrame with exactly these five
column labels. Two naming variants (raw `Temp`/`Humid (%)`/… vs renamed) may exist in the
artifact; Phase 0 verification (§6) resolves which one the pipeline expects, by loading the
artifact and inspecting it — never by guessing.

### 2.3 Preprocessing performed inside the pipeline (phase-3 notebook, train-fit only)

1. **Target cleanup** (training-time, informational for the API): `BAD` → `Bad`; target encoded
   as `1 = Bad` (unfavorable storage conditions), `0 = Good`. "Bad" means unfavorable storage
   conditions, not that the fruit is already rotten.
2. **Cleaning rules** that define valid input ranges the API should enforce: duplicates removed;
   `CO2_ppm >= 100` kept; physical plausibility ranges used in the notebook — temperature in
   [-5, 40] °C, humidity in [0, 100] %, light >= 0 lux, CO2 > 0 (API may apply the tighter
   learned ranges as warnings, but must mirror the notebook's hard rules for parity).
3. **Feature engineering** (each computed from raw inputs, fitted on train only):
   * `Light_log = np.log1p(Light_lux)`
   * `VPD_kPa = e_s(Temp_C) * (1 - Humid_pct/100)` — saturation-vapour deficit (computed for
     analysis; it is redundant with humidity, r ≈ -0.98, and was **not** kept in the final
     selection).
   * `Lumiere_forte = 1[Light_lux > upper IQR bound fitted on train]` — also **not** kept in the
     final selection.
   * Fruit one-hot: `OneHotEncoder(handle_unknown="ignore", sparse_output=False)` producing
     `Fruit_Banana`, `Fruit_Orange`, `Fruit_Pineapple`, `Fruit_Tomato` (alphabetical order —
     to be confirmed against the artifact).
   * `StandardScaler` over numeric columns (fit on train), not applied to 0/1 columns.
4. **Final feature selection — 8 columns, exact order used by the model**:

```
Temp_C, Humid_pct, Light_log, CO2_ppm, Fruit_Banana, Fruit_Orange, Fruit_Pineapple, Fruit_Tomato
```

Selection was validated by forward/backward SFS, Lasso, RF importance and permutation
importance; 8 columns matched the 11-feature score to within a few thousandths (F1 ≈ 0.989).
The prepared splits were exported as `foodguard_train_prepare.csv` / `foodguard_test_prepare.csv`
(6,481 train rows / 1,621 test rows, stratified on `Fruit × Class`, ≈ 43.6 % Bad).

### 2.4 Model and prediction semantics (phase-4 report)

* Candidates compared on out-of-fold train predictions: always-Good reference, one-threshold
  rule, logistic regression, decision tree, KNN, SVM RBF, random forest, gradient boosting;
  GridSearchCV over the top three.
* **Retained model: KNN with `n_neighbors = 3`, uniform weights**, chosen over the
  marginally-better random forest for simplicity (KNN keeps the training rows in memory).
* **Decision threshold 1/3**: for each row KNN produces the fraction of Bad neighbors
  (`predict_proba` class "Bad"); the alert fires when **one Bad neighbor out of three is enough**
  (fraction of Bad neighbors ≥ 1/3). The threshold was chosen to maximize the F2 score
  (recall-weighted) on out-of-fold train predictions, deliberately trading precision for recall:
  a few more false alerts are accepted to miss fewer truly risky situations.
  The report states: "le pipeline et le seuil sont enregistrés dans `foodguard_modele.joblib`" —
  the artifact is expected to bundle **pipeline + threshold**.
* Predicted label semantics for the API:
  `label = "Bad" if P(class=Bad) >= 1/3 else "Good"`, where `P(class=Bad)` comes from
  `pipeline.predict_proba(...)` (never recomputed, never simulated).
  With k=3, `predict_proba` can only take values 0, 1/3, 2/3, 1 — the UI must present
  probabilities as such (three-neighbor vote share), not as a continuous confidence score.
* Stated limitations that the UI must disclose: near-perfect test scores are partly explained by
  sensor-noise-like repetition of light values (the train holds few distinct light values);
  never use the model on a fruit it has not seen without collecting data and retraining;
  the target's construction suggests threshold-based labelling.
* Documented usage contract of the notebook's helper (to be mirrored by the API):
  `alerte(fruit, temperature, humidity, light, co2) -> "Good" | "Bad"`.

**Hard rule for the whole project:** the application never invents or approximates a prediction.
Every label/probability shown in the UI must originate from `foodguard_modele.joblib` loaded in
the Python backend. If the artifact is missing or fails to load, the backend returns an explicit
503-style error and the frontend shows an "ML model unavailable" state — no fallback, no mock
predictions.

---

## 3. Proposed architecture

```
FoodGuard-AI-Project/
├── backend/                      # Python 3.11+ FastAPI service (sole owner of the model)
│   ├── app/
│   │   ├── main.py               # FastAPI app, CORS, routers, lifespan model loading
│   │   ├── config.py             # env: MODEL_PATH, THRESHOLD override (default: read from artifact)
│   │   ├── schemas.py            # Pydantic request/response models
│   │   ├── model_service.py      # joblib load (singleton), predict + predict_proba wrapper
│   │   └── routers/predict.py    # /api/predict endpoints
│   ├── artifacts/                # foodguard_modele.joblib lives here (git-LFS or manual)
│   ├── scripts/verify_model.py   # Phase-0 artifact introspection & contract assertions
│   ├── requirements.txt          # fastapi, uvicorn, scikit-learn, pandas, numpy, joblib, pydantic
│   └── tests/test_predict.py     # contract tests vs. known rows of the prepared CSVs
├── frontend/                     # React + TypeScript + Vite + Tailwind CSS
│   └── src/{pages,components,api,types,hooks}
├── data/                         # optional: Dataset.csv + prepared CSVs for tests (gitignored if large)
├── docs/                         # copied notebook + report PDF for provenance
└── PROJECT_ROADMAP.md
```

* **Backend owns the model.** The React app never sees the artifact; it calls HTTP endpoints only.
* **Model loading happens at startup** (FastAPI lifespan): the service refuses to serve
  predictions if loading fails (fail-fast, 503 on all predict routes with a clear message).
* **Threshold authority:** read from the bundled artifact when present (dict with `pipeline` +
  `seuil`/`threshold` keys, or a custom object); an env var may override it only after Phase-0
  verification confirms the artifact's stored value. Default decision rule: Bad iff
  `proba_bad >= threshold (1/3)`.
* **Version pinning:** scikit-learn/pandas/numpy versions must match the training environment
  recorded in the modeling notebook/`resultats_modelisation.json`; joblib artifacts are not
  guaranteed compatible across major sklearn upgrades.

### 3.1 Backend endpoints

| Method & path | Purpose | Request / response |
|---|---|---|
| `GET /api/health` | Liveness + model status | `{status, model_loaded, artifact_path}` |
| `GET /api/model/info` | Introspected contract (read-only) | `{model_type, n_neighbors, weights, classes, feature_names_in, threshold, sklearn_version}` |
| `POST /api/predict` | Single prediction from raw sensor input | req: `{fruit, temperature_c, humidity_pct, light_lux, co2_ppm}` → resp: `{prediction: "Good"\|"Bad", probability_bad, probability_good, neighbors: 3, threshold: 0.3333, fruit, inputs}` |
| `POST /api/predict/batch` | Multiple rows (same schema array) | resp: array of the above + per-row index |
| `GET /api/model/metrics` | Optional: metrics from `resultats_modelisation.json` if the file is restored | JSON passthrough |

Validation rules in Pydantic: fruit restricted to the four supported values; numeric ranges
mirroring §2.3 (temperature -5..40 °C, humidity 0..100 %, light ≥ 0, CO2 > 0); 422 with field
errors otherwise. Unknown categorical values are impossible by construction (enum), and the
pipeline's `handle_unknown="ignore"` remains a safety net, not an excuse.

### 3.2 Frontend pages (React + TypeScript + Tailwind)

1. **Dashboard / Home** — project purpose, model status widget (live `/api/health`), disclaimer
   that "Bad" = unfavorable storage conditions, not spoiled fruit.
2. **Predict page (core screen)** — form for the five inputs (fruit select + four numeric fields
   with units and validity hints), submit → prediction card showing label, the 3-neighbor vote
   breakdown (probability_bad displayed as "x of 3 neighbors Bad"), and the applied 1/3 threshold.
   Present probabilities as vote fractions (0, 1/3, 2/3, 1).
3. **Batch / compare page** — paste or upload several readings, table of results with per-row
   Bad share, sortable and exportable to CSV client-side.
4. **Model info page** — read-only display of `/api/model/info` (k=3, uniform weights, feature
   list, threshold 1/3, dataset attribution incl. Mendeley DOI + CC BY 4.0), plus the documented
   limitations (sensor noise, unseen fruit warning).
5. Shared components: API error banner with the explicit "ML model unavailable" state, numeric
   input with unit labels, loading states, and a typed API client (`src/api/client.ts`) plus
   shared domain types (`src/types/prediction.ts`).

### 3.3 Data flow

```
Browser form (validated, typed)
  → POST /api/predict (JSON: fruit, temperature_c, humidity_pct, light_lux, co2_ppm)
    → Pydantic validation (422 on bad input)
    → model_service: build one-row pandas DataFrame [Fruit, Temp_C, Humid_pct, Light_lux, CO2_ppm]
    → pipeline.predict_proba(df)   # artifact does one-hot + log1p + scaling + KNN internally
    → label = "Bad" if proba_bad >= 1/3 else "Good"
  ← JSON {prediction, probability_bad, probability_good, threshold, neighbors}
  → React renders label + 3-neighbor vote breakdown
```

No prediction state is fabricated client-side; the frontend only formats backend output.

---

## 4. Blockers and missing items (must resolve before Phase 2)

| # | Blocker | Resolution path |
|---|---|---|
| B1 | `foodguard_modele.joblib` absent everywhere (workspace, Downloads, GitHub remote empty) | Obtain from the teammate who trained it (the report's file list proves it exists), place in `backend/artifacts/`; alternatively retrain via Phase R below |
| B2 | `FoodGuard_AI_Modelisation.ipynb` absent | Same provenance; needed to confirm exact sklearn/pandas versions, ColumnTransformer layout, and how the threshold is bundled in the joblib |
| B3 | `resultats_modelisation.json` absent | Same provenance; feeds `/api/model/metrics` |
| B4 | Prepared CSVs absent | Re-download `Dataset.csv` (URL in §2.1) and re-run the preparation notebook — it is fully available — to regenerate them; they also power backend contract tests |
| B5 | No Python runtime on this machine | Install Python 3.11+ (enable real `python`/`py`, or install `uv`) before any backend work |
| B6 | Nested git repos (outer folder and inner project both have `.git`, remote repo empty) | Decide the canonical repo (recommend the inner `FoodGuard-AI-Project`, remote already configured) and treat the outer folder as a plain container |

Assumptions requiring Phase-0 verification against the artifact (do **not** hard-code until
verified): one-hot column order; whether the pipeline consumes renamed (`Temp_C`…) or raw
(`Temp`…) column names; whether the joblib bundle is a bare Pipeline, a `dict`, or a custom
class holding `pipeline` + `seuil`; and the exact `classes_` ordering (`predict_proba` column
for "Bad" must be located by class name, not assumed index 1).

---

## 5. Phased roadmap

**Phase 0 — Artifact verification (no app code).**
Install Python; write `backend/scripts/verify_model.py` that loads the artifact, prints
`type`, pipeline `steps`, `feature_names_in_`, `classes_`, `n_neighbors`, `weights`, and the
bundled threshold; runs one real row from a prepared CSV through `predict`/`predict_proba` and
echoes the numbers. Acceptance: printed contract matches §2 (5 raw inputs; 8 transformed
features; k=3 uniform; threshold 1/3; classes Good/Bad). Any mismatch updates this document
before coding starts.

**Phase R (fallback, only if B1 cannot be satisfied) — Reproduce the model.**
Re-download the dataset, re-run the preparation notebook to regenerate the prepared CSVs, then
port the modeling notebook's steps (pipeline: log1p light, one-hot fruit, StandardScaler, KNN
k=3 uniform; threshold grid-maximizing F2 on out-of-fold predictions) into a new notebook/script
and save `foodguard_modele.joblib`. Acceptance: regenerated artifact passes Phase 0 and its
test-set metrics match the report's near-perfect recall/F2 profile. (This reproduces rather than
invents — allowed only under this explicit fallback.)

**Phase 1 — Backend scaffold.**
FastAPI app with `/api/health`, config, Pydantic schemas, structured logging, CORS for the Vite
dev origin, pytest fixtures. Model loading deferred behind the Phase-0-verified service.
Acceptance: `uvicorn` boots, health returns `model_loaded: false` gracefully while B1 is open.

**Phase 2 — Prediction service.**
Implement `/api/predict` and `/api/predict/batch` on top of `model_service`; enforce the 1/3
decision rule sourced from the artifact; 503 with explicit reason when the model is not loaded;
422 field validation. Acceptance: predictions for known CSV rows equal the pipeline's own outputs
(compared programmatically), including probabilities 0/1/3/2/3/1.

**Phase 3 — Frontend scaffold.**
Vite + React + TypeScript + Tailwind; typed API client; pages per §3.2 with routing; health
banner and "ML model unavailable" state. Acceptance: build passes; Predict page round-trips
against the running backend and renders the vote breakdown.

**Phase 4 — Polish & docs.**
Model info page content, dataset attribution (DOI + CC BY 4.0), limitations copy, README with
run instructions for both halves, `.gitignore` (venv, node_modules, large CSVs), optional
git-LFS for the artifact. Acceptance: end-to-end demo of Good and Bad cases with visible
probabilities and threshold.

**Phase 5 — Git.**
First commits on `main` of the inner repo: (a) roadmap, (b) scaffolding, (c) artifacts/docs.
Nothing is committed until this roadmap and the Phase-0 contract are approved.

---

## 6. Immediate next actions (owner: user)

1. Provide `foodguard_modele.joblib` (and ideally the modeling notebook +
   `resultats_modelisation.json`) from the teammate's environment — this unblocks B1–B3.
2. Confirm the canonical Git repository (inner `FoodGuard-AI-Project` recommended).
3. Approve this roadmap, or amend the page/endpoint list; then implementation begins at Phase 0.
