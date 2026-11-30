# Génération du rapport Word

```bash
python3 rapport/illustrations.py
python3 rapport/gen_commandes.py
node rapport/build_rapport.js && python3 rapport/finaliser.py rapport/Rapport_Projet3_Universite_Hodan.docx
python3 rapport/paginer.py rapport/Rapport_Projet3_Universite_Hodan.docx rapport/pages.json
node rapport/build_rapport.js rapport/pages.json && python3 rapport/finaliser.py rapport/Rapport_Projet3_Universite_Hodan.docx
```
La 2e passe remplit la table des matières et les listes avec les numéros de page calculés.
