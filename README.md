# Suivi Coupe du Monde FIFA 2026

Application web (React + Vite) de suivi de la Coupe du Monde FIFA 2026 :
consultation des matchs par phase, scores en temps réel (simulé), classements
de groupes, tableau final, et un assistant conversationnel (mode simulé,
sans clé API).

## Démarrage

```bash
npm install
npm run dev
```

Puis ouvrir l'URL affichée (en général http://localhost:5173).

## Build de production

```bash
npm run build
npm run preview
```

## Structure

- `src/App.jsx` — composant principal (données, couche service simulée,
  moteur temps réel, composants d'affichage, assistant IA).
- `src/main.jsx` — point d'entrée React.
- `src/index.css` — reset minimal (les styles de l'application sont injectés
  par le composant lui-même).

## Notes

- Les données proviennent d'une couche service simulée (`worldCupApi`),
  conformément au cahier des charges technique (pas de back-end serveur).
- L'assistant IA répond à partir des données réelles de l'application via
  une logique simulée par mots-clés (`aiAssistant`), remplaçable par un
  vrai appel API sans toucher à l'affichage.

Projet M1-DI — ENSITECH — 2025-2026.
