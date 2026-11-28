# Carcassonne — Comptage des points

Application web autonome (HTML/CSS/JavaScript, aucune dépendance) pour comptabiliser
les points de **Béatrice** et **Philippe** lors de parties de Carcassonne, et afficher
des statistiques basées sur les valeurs saisies.

## Utilisation

Ouvrir simplement `index.html` dans un navigateur (double-clic, aucune installation ni
connexion Internet requises). Les parties sont enregistrées localement dans le
navigateur (`localStorage`).

## Fonctionnalités

- **Partie en cours** : saisie des points **au fur et à mesure des actions** via **un champ de points dédié à chaque joueur** (Béatrice et Philippe côte à côte — plusieurs saisies à la suite pour un même joueur, aucune pour l'autre en laissant son champ vide), avec cumul en direct et détail facultatif (ville, route, abbaye…) ; « Terminer la partie » enregistre la somme des saisies comme une partie.
- **Saisie rapide** : date, score de Béatrice, score de Philippe, note facultative. **Sous les champs de score**, le **cumul actuel de chaque joueur** est affiché en permanence, puis pendant la saisie le détail « total actuel + points saisis = nouveau total ».
- **Historique** : liste des parties avec le vainqueur, le **cumul des points après chaque partie**, modifiable et supprimable.
- **Statistiques** :
  - nombre de parties jouées et leader au total ;
  - total et moyenne de points par joueur ;
  - nombre et pourcentage de victoires, matchs nuls ;
  - meilleure partie de chaque joueur ;
  - plus grande marge de victoire ;
  - série de victoires en cours.
- **Graphiques** (SVG, sans bibliothèque externe) :
  - scores par partie (barres groupées, 30 dernières parties) ;
  - évolution des totaux cumulés ;
  - répartition des victoires (camembert).
- **Sauvegarde** : export et import des parties au format JSON, réinitialisation complète.

## Structure

- `index.html` — page principale
- `assets/style.css` — styles
- `assets/app.js` — logique (stockage, statistiques, graphiques, formulaire)

## Développement

La logique de statistiques (`computeStats`, `cumulativeSeries`, etc.) est testable sous Node :

```bash
node --check assets/app.js
node -e "const {computeStats}=require('./assets/app.js'); console.log(computeStats([{id:'1',date:'2026-01-01',beatrice:80,philippe:75,createdAt:1}]))"
```
