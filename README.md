# IFC Viewer — v0.4.0

Visualiseur BIM / IFC autonome dans le navigateur. Version 0.4 : ouverture de maquettes locales, navigation 3D et structure spatiale.

## Démarrage

### GitHub Pages

Dans **Settings → Pages**, choisir **Deploy from a branch**, puis **main** et **/ (root)**. Enregistrer. Après le déploiement, ouvrir https://lmguen26.github.io/ifc_viewer/.

### Windows — local

Cloner le dépôt, puis double-cliquer sur `launch.bat` (Python 3 requis). Autrement :

```powershell
git clone https://github.com/lmguen26/ifc_viewer.git
cd ifc_viewer
python -m http.server 8080 --bind 127.0.0.1
```

Ouvrir http://127.0.0.1:8080. Ne pas ouvrir index.html directement avec file://.

## Fonctionnalités

- Ouverture locale d'un fichier .ifc ou glisser-déposer.
- Construction de la géométrie à partir de Web-IFC (WebAssembly).
- Navigation orbitale, zoom, déplacement, vues 3D / dessus / face / droite, cadrage et plein écran.
- Couleurs, transparence, grille, axes et mode filaire.
- Nom, taille, schéma IFC, nombre d'identifiants géométriques distincts et triangles.
- Scène synthétique de démonstration, indépendante du parseur IFC.
- Libération des ressources lors du changement de maquette.

## Nouveautés 0.2.0

- Arborescence projet, site, bâtiment, étage, espace et zones IFC, selon les entités disponibles.
- Relations explicites IFCRELAGGREGATES, IFCRELNESTS et IFCRELCONTAINEDINSPATIALSTRUCTURE, y compris les assemblages intermédiaires pour le rattachement des géométries.
- Sélection d'un nœud : isolation de ses géométries descendantes et cadrage automatique.
- Restauration de la maquette complète, statistiques visibles et catégorie des objets hors structure.
- Scène synthétique à trois étages pour essayer la navigation sans fichier IFC.
- Les espaces sans géométrie ou contenu explicitement rattaché restent visibles dans l'arbre, mais ne permettent pas d'isolation. Pas d'association par proximité ni par limites de pièces.

## Nouveautés 0.3.0

- Clic sur un composant dans la vue 3D : surbrillance de toutes ses géométries, lecture de son Express ID et GlobalId.
- Inspecteur des attributs IFC, types associés, Property Sets et quantités déclarées.
- Distinction des jeux de propriétés d'occurrence et de type ; aucune fusion implicite.
- Inspection des nœuds spatiaux, même sans géométrie.
- Copie du GUID, désélection par bouton, clic dans le vide ou Échap.
- Le modèle Web-IFC reste ouvert en mémoire pour la lecture à la demande. Il est fermé au remplacement ou à la fermeture de la maquette.
- Les unités explicites simples sont affichées quand disponibles ; aucune conversion ou déduction automatique des unités du projet.

## Nouveautés 0.4.0

- Filtre par classe IFC, combiné avec la sélection spatiale.
- Isolation de l'objet sélectionné ; retour à la maquette complète.
- Opacité globale relative à l'opacité originale des matériaux.
- Plan de coupe unique X/Y/Z, position relative aux limites de la maquette et inversion.
- Mesure 3D entre deux points cliqués sur des surfaces visibles ; marqueurs et segment.
- Les mesures utilisent les coordonnées géométriques du moteur Web-IFC (supposées en mètres), sans accrochage aux sommets ni validation métrologique.
- Coupe visuelle sans bouchons de section ; pas de calcul de surface de coupe.

## Architecture

| Fichier | Rôle |
| --- | --- |
| index.html | Interface et import map |
| styles.css | Interface responsive |
| viewer.js | Rendu, caméra, import et gestion des maquettes |
| analysis-tools.js | Filtres, isolation, opacité, coupe et mesures |
| inspector.js | Index des relations de propriétés et inspection des entités |
| spatial.js | Extraction des relations IFC et rendu de l’arborescence |
| launch.bat | Serveur HTTP local Windows |
| samples/wall.ifc | Petit modèle IFC4 de test |

Dépendances épinglées : Three.js 0.170.0, Web-IFC 0.0.68 (via jsDelivr). Aucun serveur d'application ni installation npm. Le fichier IFC sélectionné n'est pas envoyé au réseau par le code de l'application. Une connexion Internet est toutefois nécessaire au chargement des bibliothèques ; un hébergement interne des dépendances est recommandé pour un usage professionnel sensible. Le dépôt est public : ne pas committer de maquettes confidentielles.

## Qualification manuelle

1. Ouvrir la page dans Edge ou Chrome avec WebGL2.
2. Cliquer sur Scène de démonstration : vérifier le rendu du bâtiment synthétique et isoler chacun des trois étages.
3. Vérifier rotation, déplacement, zoom, cadrage, vues et mode filaire.
4. Télécharger samples/wall.ifc depuis le dépôt et l'ouvrir : vérifier un mur rectangulaire, le schéma IFC4 et l’arbre Projet > Site > Building > Ground Floor. Sélectionner l’étage, puis restaurer la maquette.
5. Ouvrir un véritable IFC2x3 puis IFC4 provenant d'un export Revit non confidentiel.
6. Remplacer et fermer les maquettes ; vérifier les erreurs avec un fichier vide ou invalide.
7. Vérifier dans les outils développeur (Network) qu'aucune maquette locale n'est téléversée.

## Qualification complémentaire 0.3

- Dans la démo, cliquer sur une colonne et vérifier la surbrillance ; changer d’étage puis restaurer la maquette.
- Dans samples/wall.ifc, sélectionner le mur #24 et vérifier sa classe, son GUID et ses attributs.
- Avec un export Revit contenant des Psets et quantités, comparer les valeurs d’occurrence et de type avec un visualiseur de référence.
- Fermer la maquette, en ouvrir une autre et vérifier l’absence de données de l’ancien fichier.

## Qualification complémentaire 0.4

- Dans la démo, filtrer IFCWALL puis sélectionner et isoler un mur.
- Régler l'opacité puis rétablir 100 % ; contrôler la sélection et la désélection.
- Tester les trois axes de coupe et leur inversion ; sélectionner une surface non masquée.
- Mesurer deux points et effacer la mesure ; comparer avec une dimension connue du modèle.
- Réinitialiser les outils et restaurer la maquette complète, puis changer de fichier.

## Limites

Version 0.3.0 non qualifiée sur de véritables maquettes Revit. Le support IFC2x3 / IFC4 / IFC4x3 dépend des entités et représentations prises en charge par Web-IFC. Le traitement de la géométrie se fait sur le fil principal et peut bloquer temporairement l'interface ; les très grandes maquettes ne sont pas encore optimisées. Les coordonnées sont recentrées pour le rendu. Pas de fédération, de validation des Property Sets dans cette version. Les vues prédéfinies utilisent une caméra perspective.

## Suite

- 0.5 : export JSON/CSV et inventaires.
