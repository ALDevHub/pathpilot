import os, sys, unittest
from unittest import mock
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.pop("GEMINI_API_KEY", None)
import app as A
from data import CAREERS, SKILLS, PROJECTS

P = {"interests": ["Artificial Intelligence", "Problem Solving"], "skills": {"python": 2, "math": 1}, "hours": 10, "weeks": 12}

class T(unittest.TestCase):
    def setUp(self): self.c = A.app.test_client()
    def post(self, url, **d): return self.c.post("/api/" + url, json={"profile": P, "career": "aiml", **d})

    def test_data(self):
        for c in CAREERS.values(): self.assertTrue(set(c["skills"]) <= set(SKILLS))
        for p in PROJECTS: self.assertTrue(set(p["skills"]) <= set(SKILLS))

    def test_recommend(self):
        top = [c["id"] for c in self.post("recommend").json["careers"][:2]]
        self.assertEqual(set(top), {"aiml", "ds"})

    def test_roadmap_covers_every_week(self):
        for cid in CAREERS:
            for w in (4, 7, 12, 52):
                r = self.post("roadmap", career=cid, profile={**P, "weeks": w}).json
                self.assertEqual(A.valid_phases(r, w) is not None, True, (cid, w))

    def test_grading_verifies_claims(self):
        ans = {"python:0": "tuple", "python:1": "2"}
        s = self.post("grade", answers=ans).json["skills"]
        self.assertEqual((s["python"], s["math"]), (2, 0))

    def test_other_endpoints(self):
        for u in ("quiz", "gaps", "projects", "interview"):
            self.assertEqual(self.post(u).status_code, 200)
        self.assertEqual(self.post("chat", message="hi").json["source"], "rules")
        self.assertEqual(self.c.post("/api/feedback", json={"skill": "python", "answer": "mutable"}).status_code, 200)
        self.assertEqual(self.c.get("/").status_code, 200)

    def test_bad_input(self):
        self.assertEqual(self.post("gaps", career="nope").status_code, 400)
        self.assertEqual(self.c.post("/api/gaps", data="x").status_code, 400)

    def test_ai_roadmap_used_only_if_valid(self):
        good = {"phases": [{"start": 1, "end": 12, "focus": "f", "milestone": "m", "tasks": ["t"]}]}
        with mock.patch("ai.ask", return_value=good):
            self.assertEqual(self.post("roadmap").json["source"], "gemini")
        with mock.patch("ai.ask", return_value={"phases": []}):
            self.assertEqual(self.post("roadmap").json["source"], "rules")

if __name__ == "__main__":
    unittest.main()
