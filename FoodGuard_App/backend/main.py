"""Serveur web et API locale de FoodGuard."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .engine import ROOT, RANGES, FoodGuard, Prediction, Reading

FRONT = ROOT / "frontend"
NAMES = {"temperature": "Température (°C)", "humidity": "Humidité (%)",
         "light": "Lumière (lux)", "co2": "CO₂ (ppm)"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.model = FoodGuard()
    yield


app = FastAPI(title="FoodGuard AI", version="1.0.0",
              description="Classification locale des conditions de stockage. Le score Bad est une fraction de votes.",
              lifespan=lifespan, redoc_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    details = {}
    for error in exc.errors():
        key = str(error["loc"][-1])
        if key in RANGES:
            low, high = RANGES[key]
            details[key] = f"{NAMES[key]} — saisir un nombre entre {low} et {high}."
        elif key == "fruit":
            details[key] = "Choisir Tomato, Banana, Orange ou Pineapple."
        else:
            details["form"] = "Corps JSON incorrect ou champ inattendu."
    return JSONResponse(status_code=422, content={"detail": details})


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(FRONT / "index.html", headers={"Cache-Control": "no-store"})


@app.get("/api/health", summary="Vérifier le modèle chargé")
def health(request: Request):
    engine = request.app.state.model
    return {"status": "ok", "model": "FoodGuard-KNN", "k": engine.knn.n_neighbors,
            "threshold": engine.threshold, "train_rows": len(engine.rows), "ranges": RANGES}


@app.post("/api/predict", response_model=Prediction, summary="Analyser cinq mesures brutes")
def predict(data: Reading, request: Request):
    return request.app.state.model.predict(data)


app.mount("/assets", StaticFiles(directory=FRONT), name="assets")
