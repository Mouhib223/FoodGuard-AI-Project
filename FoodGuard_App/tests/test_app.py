"""Tests fonctionnels avec le véritable pipeline, sans réentraînement."""
import unittest
from fastapi.testclient import TestClient
from backend.main import app

REFERENCE = dict(fruit="Tomato", temperature=24, humidity=95, light=12, co2=360)


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app).__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)

    def test_health(self):
        info = self.client.get("/api/health").json()
        self.assertEqual((info["k"], info["threshold"], info["train_rows"]), (3,1/3,6481))

    def test_ui_and_model_not_public(self):
        for path in ["/", "/docs", "/openapi.json", "/assets/app.js", "/assets/fruits.svg", "/assets/style.css"]:
            self.assertEqual(self.client.get(path).status_code, 200)
        self.assertEqual(self.client.get("/model/foodguard_modele.joblib").status_code, 404)

    def test_reference_votes(self):
        for fruit,t,h,light,co2,votes in [
            ("Tomato",24,95,12,360,0), ("Tomato",24,95,13,360,1),
            ("Pineapple",24,95,11,340,2), ("Banana",24,95,13,260,3),
            ("Orange",22,95,7,350,0), ("Tomato",23,95,14.91822,261,3),
            ("Tomato",23,89,7.636059,301,0), ("Tomato",26,95,242.231983,286,3),
        ]:
            with self.subTest(fruit=fruit, light=light):
                response = self.client.post("/api/predict",json=dict(
                    fruit=fruit,temperature=t,humidity=h,light=light,co2=co2))
                self.assertEqual(response.status_code, 200)
                result = response.json()
                self.assertEqual(result["decision"], "Bad" if votes else "Good")
                self.assertEqual(result["score_bad"], votes/3)
                self.assertEqual(result["bad_votes"], votes)
                neighbours = result["neighbours"]
                self.assertEqual(len(neighbours),3)
                self.assertEqual(sum(n["label"]=="Bad" for n in neighbours),votes)
                distances = [n["distance"] for n in neighbours]
                self.assertEqual(distances,sorted(distances))
                if light == 14.91822:
                    self.assertEqual([n["co2"] for n in neighbours],[306,306,307])

    def test_invalid(self):
        for changes in [dict(temperature=4),dict(temperature=True),dict(fruit="Mango"),
                        dict(humidity=None),dict(co2=99),dict(light=-2),dict(humidity=96),
                        dict(unknown="test"),dict(co2="301"),dict(light=269)]:
            with self.subTest(changes=changes):
                response = self.client.post("/api/predict",json=REFERENCE|changes)
                self.assertEqual(response.status_code,422)
                self.assertNotIn("decision",response.json())
        self.assertEqual(self.client.post("/api/predict",json={}).status_code,422)

    def test_unknown_regime(self):
        result = self.client.post("/api/predict",json=REFERENCE|{"temperature":24.5})
        self.assertEqual(result.status_code,200)
        self.assertFalse(result.json()["seen_regime"])

    def test_all_reference_rows(self):
        # L'audit accompagne le projet local. Le ZIP de l'application fonctionne aussi seul.
        from backend.engine import ROOT, COLUMNS
        source = ROOT.parent / "FoodGuard_Audit" / "Dataset.csv"
        if not source.exists():
            self.skipTest("Dataset.csv du dossier d’audit non fourni")
        import pandas as pd
        import numpy as np
        from sklearn.model_selection import train_test_split
        from sklearn.metrics import confusion_matrix
        df = pd.read_csv(source)
        df.columns = COLUMNS+["Class"]
        df.Class = df.Class.str.strip().str.capitalize()
        df = df.drop_duplicates().query("CO2_ppm >= 100").reset_index(drop=True)
        train,test = train_test_split(df,test_size=.2,random_state=42,stratify=df.Fruit+"_"+df.Class)
        engine = app.state.model
        self.assertEqual(len(engine.rows),len(train))
        self.assertEqual([r[0] for r in engine.rows],train.Fruit.tolist())
        np.testing.assert_allclose([r[1:] for r in engine.rows],train[COLUMNS[1:]].values,atol=1e-8)
        np.testing.assert_array_equal(engine.labels,train.Class.eq("Bad").astype(int))
        predictions = engine.pipeline.predict_proba(test[COLUMNS])[:,1] >= engine.threshold
        self.assertEqual(confusion_matrix(test.Class.eq("Bad"),predictions).tolist(),[[913,1],[0,707]])
