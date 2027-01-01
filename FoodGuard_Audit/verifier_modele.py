"""Contrôle du modèle de cette distribution. Ne charger que son propre fichier joblib de confiance."""
from pathlib import Path
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import train_test_split
import sklearn

def verifier():
    ici = Path(__file__).resolve().parent
    reference = json.loads((ici / "resultats_modelisation.json").read_text(encoding="utf-8"))
    if sklearn.__version__ != reference["versions"]["sklearn"]:
        raise RuntimeError("Utiliser la version de scikit-learn fournie dans requirements.txt.")
    paquet = joblib.load(ici / "foodguard_modele.joblib")
    modele = paquet["pipeline"]
    seuil = paquet["seuil"]
    assert seuil == reference["seuil"] == 1/3
    df = pd.read_csv(ici / "Dataset.csv").rename(columns={
        "Temp":"Temp_C","Humid (%)":"Humid_pct","Light (Fux)":"Light_lux","CO2 (pmm)":"CO2_ppm"})
    df["Class"] = df.Class.str.strip().str.capitalize()
    df = df.drop_duplicates().query("CO2_ppm >= 100").reset_index(drop=True)
    assert len(df)==8102
    train,test = train_test_split(df, test_size=.2, random_state=42, stratify=df.Fruit+"_"+df.Class)
    champs = list(modele.feature_names_in_)
    assert champs == ["Fruit","Temp_C","Humid_pct","Light_lux","CO2_ppm"]
    assert list(modele.classes_) == [0,1]
    # Les colonnes préparées ne sont pas dans l'ordre interne du ColumnTransformer.
    noms = [s.split("__",1)[1] for s in modele[0].get_feature_names_out()]
    noms = ["Light_log" if nom=="Light_lux" else nom for nom in noms]
    for cle,partie in [("train",train),("test",test)]:
        export = pd.read_csv(ici / ("foodguard_"+cle+"_prepare.csv"))
        assert len(export)==len(partie) and export.shape[1]==9
        np.testing.assert_array_equal(export.Class, partie.Class.eq("Bad").astype(int))
        np.testing.assert_allclose(export[noms].values,modele[0].transform(partie[champs]),atol=1e-10)
    scores = modele.predict_proba(test[champs])[:,1]
    matrice = confusion_matrix(test.Class.eq("Bad"),scores>=seuil).ravel().tolist()
    assert matrice == reference["confusion"] == [913,1,0,707]
    print("Train, test, seuil et matrice de confusion vérifiés.",matrice)
    exemples = pd.DataFrame([["Tomato",23,89,7.636059,301],["Tomato",26,95,242.231983,286],
                             ["Tomato",23,95,14.91822,261]],columns=champs)
    votes = modele.predict_proba(exemples)[:,1]
    np.testing.assert_array_equal(votes,[0.,1.,1.])
    print(exemples.assign(votes_Bad=(votes*3).astype(int),decision=np.where(votes>=seuil,"Bad","Good")).to_string(index=False))
    print("La dernière ligne correspond à la fausse alerte.")
if __name__=="__main__":
    verifier()

