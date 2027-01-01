"""Adaptateur du pipeline KNN exporté par FoodGuard_AI_Revise.ipynb."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from typing import Literal

import joblib
import numpy as np
import pandas as pd
import sklearn
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "model" / "foodguard_modele.joblib"
MODEL_HASH = "450a7289743a71e1f67bfeac51bf79e36e9baa03c28061306f51bc0a1908cb9f"
Fruit = Literal["Tomato", "Banana", "Orange", "Pineapple"]
Label = Literal["Good", "Bad"]
COLUMNS = ["Fruit", "Temp_C", "Humid_pct", "Light_lux", "CO2_ppm"]
# Bornes globales observées dans le train de cette version du modèle.
RANGES = {"temperature": (21, 27), "humidity": (71, 95),
          "light": (4.22124279, 268.4478082), "co2": (103, 478)}


class Reading(BaseModel):
    fruit: Fruit
    temperature: float = Field(ge=21, le=27, description="Température en °C")
    humidity: float = Field(ge=71, le=95, description="Humidité relative en %")
    light: float = Field(ge=RANGES["light"][0], le=RANGES["light"][1], description="Lumière en lux")
    co2: float = Field(ge=103, le=478, description="CO₂ en ppm")
    model_config = ConfigDict(
        extra="forbid", strict=True, allow_inf_nan=False,
        json_schema_extra={"examples": [
            {"fruit": "Tomato", "temperature": 24, "humidity": 95, "light": 13, "co2": 360}
        ]},
    )

    def as_row(self):
        return [self.fruit, self.temperature, self.humidity, self.light, self.co2]


class Neighbour(BaseModel):
    fruit: Fruit
    temperature: int
    humidity: int
    light: float
    co2: int
    label: Label
    distance: float


class Prediction(BaseModel):
    decision: Label
    score_bad: float
    bad_votes: int
    threshold: float
    neighbours: list[Neighbour]
    seen_regime: bool


class FoodGuard:
    def __init__(self):
        if sklearn.__version__ != "1.7.2":
            raise RuntimeError("Le pipeline livré requiert scikit-learn 1.7.2.")
        binary = MODEL.read_bytes()
        if sha256(binary).hexdigest() != MODEL_HASH:
            raise RuntimeError("Le modèle ne correspond pas à l’export vérifié du projet.")
        package = joblib.load(BytesIO(binary))
        self.pipeline = package["pipeline"]
        self.threshold = float(package["seuil"])
        self.prep = self.pipeline.named_steps["prep"]
        self.knn = self.pipeline.named_steps["modele"]
        if not (list(self.pipeline.feature_names_in_) == COLUMNS and
                self.knn.n_neighbors == 3 and self.knn.weights == "uniform" and
                list(self.knn.classes_) == [0, 1] and self.threshold == 1 / 3):
            raise RuntimeError("Le contrat du modèle a changé.")

        # Pour l'explication uniquement, on reconstitue les mesures des voisins.
        # _fit_X et _y sont internes à la version épinglée de scikit-learn.
        fitted = self.knn._fit_X
        self.labels = self.knn._y.astype(int)
        steps = self.prep.named_transformers_
        light = np.expm1(steps["lumiere"]["echelle"].inverse_transform(fitted[:, :1])).ravel()
        t, h, co2 = steps["mesures"].inverse_transform(fitted[:, 1:4]).round().astype(int).T
        fruits = steps["fruit"].inverse_transform(fitted[:, 4:]).ravel()
        self.rows = list(zip(fruits, t.tolist(), h.tolist(), light.round(9).tolist(), co2.tolist()))
        self.regimes = {row[:3] for row in self.rows}
        limits = np.array([t, h, light, co2])
        if len(self.rows) != 6481 or not np.allclose(
            np.c_[limits.min(1), limits.max(1)], list(RANGES.values())
        ):
            raise RuntimeError("Le domaine ne correspond pas au train attendu.")

    def predict(self, reading: Reading) -> Prediction:
        row = reading.as_row()
        data = pd.DataFrame([row], columns=COLUMNS)
        # La décision dépend du seuil enregistré. predict() utiliserait la majorité.
        score = float(self.pipeline.predict_proba(data)[0, 1])
        distances, indices = self.knn.kneighbors(self.prep.transform(data))
        neighbours = []
        for idx, distance in zip(indices[0], distances[0]):
            f, t, h, light, co2 = self.rows[idx]
            neighbours.append(Neighbour(fruit=f, temperature=t, humidity=h,
                light=light, co2=co2, label="Bad" if self.labels[idx] else "Good",
                distance=float(distance)))
        count = sum(n.label == "Bad" for n in neighbours)
        if not np.isclose(score, count / 3):
            raise RuntimeError("Désaccord entre le modèle et les votes des voisins.")
        return Prediction(decision="Bad" if score >= self.threshold else "Good",
                          score_bad=score, bad_votes=count, threshold=self.threshold,
                          neighbours=neighbours, seen_regime=tuple(row[:3]) in self.regimes)
