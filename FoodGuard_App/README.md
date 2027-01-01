# FoodGuard AI • Simulateur local

Le serveur FastAPI charge le pipeline KNN sauvegardé dans `model/foodguard_modele.joblib` au démarrage. L’interface en français fonctionne en HTML, CSS et JavaScript sur le même serveur, sans Node.js. Les mesures saisies restent sur cet ordinateur. Les vingt dernières analyses manuelles sont conservées dans le stockage local du navigateur si disponible. Elles sont effaçables depuis Historique.

## Utilisation sous Windows

1. Dans le dossier extrait, double-cliquer sur **Lancer_FoodGuard.cmd**. Le serveur attend que le modèle soit chargé puis ouvre [le simulateur](http://127.0.0.1:8000/). S’il est déjà lancé, le même bouton rouvre l’application.
2. Cliquer sur **Charger un exemple**, choisir un cas, puis sélectionner **Comparer les trois voisins**. Chaque exemple lance son analyse automatiquement. Pour des mesures personnelles, modifier les valeurs puis cliquer sur **Analyser les conditions**.
3. Pour arrêter l’instance démarrée avec le lanceur, double-cliquer sur **Arreter_FoodGuard.cmd** dans le même dossier. Dans une console active, Ctrl+C fonctionne également.

Sur un nouveau poste, installer Python 3.12 64 bits avec son lanceur `py`. Au premier démarrage, le script crée un environnement `.venv` local et installe les paquets de `requirements.txt` depuis PyPI. Internet est nécessaire à cette installation initiale. Sur ce PC, l’environnement du dossier de projet a été préparé. Ne pas transférer le dossier .venv sur un autre ordinateur.

## Démonstration pour la soutenance

| Fruit | °C | HR % | Lux | CO₂ ppm | Votes Bad | Réponse |
|---|---:|---:|---:|---:|---:|---|
| Tomate | 24 | 95 | 12 | 360 | 0 / 3 | Good |
| Tomate | 24 | 95 | 13 | 360 | 1 / 3 | Bad |
| Ananas | 24 | 95 | 11 | 340 | 2 / 3 | Bad |
| Banane | 24 | 95 | 13 | 260 | 3 / 3 | Bad |
| Tomate | 23 | 95 | 14,91822 | 261 | 3 / 3 | Bad, fausse alerte de référence |
| Orange | 4 | 90 | 12 | 330 | — | Hors plage |

Les quatre premières lignes sont des scénarios de démonstration. Les deux tomates à 12 et 13 lux illustrent le basculement au seuil de ⅓. Cela ne définit pas un seuil universel de lumière. Chaque ligne est comparée aux voisins les plus proches sur l’ensemble des variables transformées. Le score est la fraction de voisins Bad. La classification porte sur les conditions de stockage uniquement.

## API et code

- [GET /api/health](http://127.0.0.1:8000/api/health) indique le nombre de voisins, le seuil, la taille et les bornes du train.
- [Documentation interactive](http://127.0.0.1:8000/docs) permet de tester **POST /api/predict**. Swagger UI utilise les ressources externes par défaut de FastAPI. L’interface principale et le calcul fonctionnent sans connexion une fois les dépendances installées.
- Le JSON accepte les mêmes valeurs numériques que le notebook, avant encodage et standardisation. Utiliser des nombres JSON et les fruits Tomato, Pineapple, Banana ou Orange.

```json
{"fruit":"Tomato","temperature":24,"humidity":95,"light":13,"co2":360}
```

La réponse donne `decision`, `score_bad`, `bad_votes`, `threshold`, `neighbours` et `seen_regime`. La clé `seen_regime` indique si le triplet exact fruit, température et humidité figure dans le train. Une combinaison absente déclenche un avertissement. Les mesures hors des plages globales, les valeurs absentes ou un fruit non couvert donnent une erreur HTTP 422.

Le fichier `backend/engine.py` gère le chargement et les votes. Les voisins sont reconstruits à partir des exemples conservés par le KNN avec les transformations inverses. Cette explication dépend des attributs internes de scikit-learn 1.7.2. La décision provient de `pipeline.predict_proba(...)` et du seuil chargé. L’empreinte du modèle est vérifiée avant chargement. Si un autre modèle est exporté, valider sa provenance, sa structure et sa performance avant de mettre à jour les tests, les bornes, les références et l’empreinte.

## Développement et tests

Depuis ce dossier dans PowerShell avec Python 3.12 et les dépendances installées, exécuter les commandes suivantes.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe run.py --no-browser
```

Pour installer manuellement sur une autre machine, créer un environnement avec `python -m venv .venv`, l’activer puis exécuter `python -m pip install -r requirements.txt`. Pour le test de reproduction intégrale, garder le fichier `../FoodGuard_Audit/Dataset.csv` à côté du dossier de l’application. Ce test est ignoré si le CSV manque. Les autres utilisent le modèle embarqué.

Le serveur écoute uniquement sur 127.0.0.1. Ce prototype local renvoie les mesures des voisins. Une publication publique demanderait une analyse des droits d’accès et de la diffusion de ces données.

## Provenance

Modèle régénéré à partir de FoodGuard_AI_Revise.ipynb et des données de Nshekanabo Marius et Stanley Mugisha (2025), [Mendeley Data, DOI 10.17632/czz68d9fwj.1](https://data.mendeley.com/datasets/czz68d9fwj/1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Transformation des catégories et des mesures, déduplication, exclusion expérimentale des CO₂ sous 100 ppm et entraînement du KNN décrits dans le notebook de l’audit.
