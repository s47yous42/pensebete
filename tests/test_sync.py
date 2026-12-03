import sys, os, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from telegram_sync import handle, slugify, apply_structured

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

if __name__ == "__main__":
    unittest.main()
