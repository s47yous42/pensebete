import sys, os, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from telegram_sync import handle, slugify, apply_structured, resolve_pending_delete, classify_answer

NOW = "2026-12-03T12:00:00+00:00"

class T(unittest.TestCase):
    def setUp(self):
        self.c = {"sections": []}

    def test_slug(self):
        self.assertEqual(slugify("IA Bâtiment"), "ia-batiment")

    def test_create_and_post(self):
        r, m = handle(self.c, "/rubrique IA Bâtiment", NOW)
        self.assertTrue(m)
        r, m = handle(self.c, "#ia batiment\nTitre\nVoir https://x.fr/a ok", NOW)
        self.assertTrue(m)
        self.assertEqual(len(self.c["sections"]), 1)
        it = self.c["sections"][0]["items"][0]
        self.assertEqual((it["title"], it["url"]), ("Titre", "https://x.fr/a"))

    def test_autocreate_and_delete(self):
        handle(self.c, "#BIM\nT\nC", NOW)
        self.assertEqual(self.c["sections"][0]["title"], "BIM")
        handle(self.c, "/supprimer bim", NOW)
        self.assertEqual(self.c["sections"], [])

    def test_bad_format(self):
        r, m = handle(self.c, "#BIM", NOW)
        self.assertFalse(m)

class S(unittest.TestCase):
    def test_structured(self):
        c = {"sections": []}
        r, m = apply_structured(c, {"action": "add_item", "section": "IA Bâtiment", "title": "T", "body": "B", "url": "javascript:x"}, "n")
        self.assertTrue(m)
        self.assertEqual(c["sections"][0]["items"][0]["url"], "")
        r, m = apply_structured(c, {"action": "none", "reply": "Quelle rubrique ?"}, "n")
        self.assertEqual((r, m), ("Quelle rubrique ?", False))
        r, m = apply_structured(c, {"action": "add_item", "section": "", "title": "x"}, "n")
        self.assertFalse(m)

class D(unittest.TestCase):
    def test_delete(self):
        c = {"sections": [{"id": "algerie", "title": "Algérie", "items": [{"id": "1"}]}]}
        r, m = apply_structured(c, {"action": "delete_section", "section": "algérie"}, "n")
        self.assertTrue(m)
        self.assertEqual(c["sections"], [])
        r, m = apply_structured(c, {"action": "delete_section", "section": "x"}, "n")
        self.assertFalse(m)

class G(unittest.TestCase):
    def mk(self):
        return {"sections": [{"id": "algerie", "title": "Algérie", "items": [{"id": "1"}]}]}, {}

    def test_confirm_flow(self):
        c, st = self.mk()
        r, m = apply_structured(c, {"action": "delete_section", "section": "Algérie"}, "n", st, "9", 1000)
        self.assertFalse(m); self.assertEqual(len(c["sections"]), 1); self.assertIn("pending_delete", st)
        r, m = resolve_pending_delete(c, st, "Oui.", "9", 1100)
        self.assertTrue(m); self.assertEqual(c["sections"], []); self.assertNotIn("pending_delete", st)

    def test_cancel_expire_other(self):
        for ans, ts, expect in (("Non merci", 1100, "annulée"), ("oui", 1000 + 601, None), ("Ajoute une note", 1100, None)):
            c, st = self.mk()
            handle(c, "/supprimer Algérie", "n", st, "9", 1000)
            res = resolve_pending_delete(c, st, ans, "9", ts)
            if expect: self.assertIn(expect, res[0])
            else: self.assertIsNone(res)
            self.assertEqual(len(c["sections"]), 1); self.assertNotIn("pending_delete", st)

    def test_other_chat_and_unknown(self):
        c, st = self.mk()
        handle(c, "/supprimer Algérie", "n", st, "9", 1000)
        self.assertIsNone(resolve_pending_delete(c, st, "oui", "other", 1001))
        c, st = self.mk()
        r, m = handle(c, "/supprimer Inconnue", "n", st, "9", 1000)
        self.assertNotIn("pending_delete", st)
        self.assertEqual(classify_answer("Oui, vas-y"), "yes")
        self.assertEqual(classify_answer("non non"), "no")
        self.assertIsNone(classify_answer("peut-être"))

if __name__ == "__main__":
    unittest.main()
