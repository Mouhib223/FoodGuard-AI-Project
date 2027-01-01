# FoodGuard AI • Dossier de révision

## Par où commencer

1. Ouvrir **Audit_et_plan_FoodGuard.html** dans un navigateur. Il contient le bilan, les analyses, le plan, le simulateur de vote et 22 questions corrigées. Les réponses se déplient et sont toutes affichées à l’impression.
2. Lire **rapport_eda_foodguard.html** pour le profil du CSV brut.
3. Ouvrir **FoodGuard_AI_Revise.ipynb** dans Jupyter ou Colab. Ses 81 cellules de code ont été exécutées dans l’ordre en Python 3.12.14, en local. Les résultats sont inclus. Le Colab de départ et le notebook d’origine ont été conservés sans modification.

Pour réviser rapidement, lire les sections 2.4–2.5, 3, 5.3, 6.5, 8.3–8.5 et 9.1–9.5 du notebook, puis répondre sans aide aux questions du rapport. Les sections 8 et 9 expliquent notamment pourquoi un rappel de 100 % sur le test initial et un rappel moyen de 84,28 % sur des régimes inédits peuvent coexister.

## Reproduire l’exécution

Dans Colab, importer le notebook puis déposer Dataset.csv dans le dossier courant du runtime. Le téléchargement Mendeley est prévu en secours. Pour reproduire exactement les scores, utiliser les versions de requirements.txt dans un environnement compatible. La version de scikit-learn peut notamment modifier les plis groupés. Dans une session vierge et compatible, on peut déposer requirements.txt, exécuter une cellule avec `%pip install -r requirements.txt`, redémarrer la session et relancer depuis le début. Le notebook ne monte aucun Drive. Récupérer les sorties générées avant que la session ne soit effacée.

Sous Windows, avec Python 3.12 installé, ouvrir PowerShell dans une **copie du dossier** pour conserver les sorties de référence. Pour vérifier les exports sans relancer l’entraînement, utiliser les commandes suivantes.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe verifier_modele.py
```

Pour travailler en local dans Jupyter, installer JupyterLab dans le même environnement puis ouvrir le notebook depuis ce dossier.

```powershell
.\.venv\Scripts\python.exe -m pip install jupyterlab
.\.venv\Scripts\python.exe -m jupyterlab FoodGuard_AI_Revise.ipynb
```

Le notebook relancé réécrit ses CSV préparés, les tableaux d’analyses, le profil, le modèle et le JSON. Le rapport d’audit est un document de synthèse statique de l’exécution livrée. Si les données, versions ou paramètres changent, vérifier le texte et les résultats avant toute présentation.

## Fichiers et limites

- **Dataset.csv** reproduit sans changement le fichier retrouvé dans les téléchargements. Source de Nshekanabo Marius et Stanley Mugisha, 2025, [Mendeley Data v1](https://data.mendeley.com/datasets/czz68d9fwj/1), DOI 10.17632/czz68d9fwj.1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **foodguard_train_prepare.csv** et **foodguard_test_prepare.csv** sont les dérivés nettoyés, transformés et séparés, avec huit colonnes explicatives et la cible Class. La section 8 du notebook repart des cinq entrées brutes renommées.
- **foodguard_modele.joblib** a été régénéré avec le notebook révisé. Ce fichier contient un dictionnaire avec pipeline et seuil. Les contrôles d’entrée de la fonction alerte sont extérieurs au dictionnaire. Charger uniquement son propre modèle de confiance. Le KNN conserve les données d’apprentissage transformées.
- **verifier_modele.py** contrôle le schéma, les deux CSV préparés, le seuil 1/3, la matrice [913, 1, 0, 707] et les trois exemples de la soutenance.
- **resultats_modelisation.json**, **validation_groupes.csv** et **explications_locales.csv** contiennent les résultats révisés. Le JSON indique la précision moyenne sous average_precision et les nouvelles validations sous quasi. Vérifier les noms si l’équipe dispose d’un lecteur d’un ancien format.
- Le rapport des phases métier, une application FastAPI/React exécutable et la vidéo ne figuraient pas dans la copie initiale inspectée. Le plan de récupération et de vérification est dans la section 7 du rapport. Ce dossier ne contient aucun déploiement en ligne.

Le modèle estime la classe des conditions mesurées pour quatre fruits. Son score représente la fraction des trois voisins votant Bad. Les essais locaux et les simulations ne constituent pas une validation sur un autre entrepôt.

