# Pense-bête

Site statique (GitHub Pages) alimenté depuis un bot Telegram créé avec BotFather.

## Mise en route
1. BotFather : `/newbot` → copie le token.
2. Récupère ton ID Telegram (bot `@userinfobot`).
3. Repo → Settings → Secrets and variables → Actions : `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_IDS` (IDs séparés par des virgules).
4. Settings → Pages → Source : **GitHub Actions**.
5. Fusionne dans `main` : le site se déploie, puis le bot est relevé toutes les ~5 min.

## Utilisation (dans Telegram)
- `/rubrique Nom` crée une rubrique · `/supprimer Nom` · `/liste` · `/aide`
- Ajouter un article :
```
#IA Bâtiment
Titre de l'article
Contenu… https://lien-optionnel
```
Seuls les IDs autorisés peuvent publier.

## Voix + Claude
Un message vocal (ou texte libre) est transcrit par Groq Whisper, puis Claude choisit la rubrique et rédige l'article.
Secrets supplémentaires : `GROQ_API_KEY` (groq.com), `ANTHROPIC_API_KEY` (console.anthropic.com).
Claude ne modifie que le contenu (`site/data/content.json`), jamais le code du site.
