#!/usr/bin/env python3
"""Envoie les confirmations Telegram en attente, après la publication du site."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from telegram_sync import send

token = os.environ["TELEGRAM_BOT_TOKEN"]
ok = os.environ.get("DEPLOY_RESULT") == "success"
site = os.environ.get("SITE_URL", "")
for item in json.loads(os.environ.get("PENDING") or "[]"):
    if ok:
        text = item["text"] + "\n✅ Publié sur le site" + (f" : {site}" if site else "")
    else:
        text = item["text"] + "\n⚠️ Enregistré, mais la publication du site a échoué. Elle sera refaite au prochain message ou via Actions → Run workflow."
    send(token, item["chat_id"], text)
