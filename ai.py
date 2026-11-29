"""Gemini REST client. Every caller has a rule-based fallback, so the app never breaks."""
import json, logging, os, urllib.request

MODELS = [m for m in (os.getenv("GEMINI_MODEL"), "gemini-3.8-flash", "gemini-3.5-flash-lite") if m]

def enabled():
    return bool(os.getenv("GEMINI_API_KEY"))

def ask(prompt, as_json=False):
    """Return text (or parsed JSON) from Gemini, or None if unavailable."""
    if not enabled():
        return None
    body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}]}
    if as_json:
        body["generationConfig"] = {"responseMimeType": "application/json"}
    for model in MODELS:
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            data=json.dumps(body).encode(),
            headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
        try:
            with urllib.request.urlopen(req, timeout=45) as r:
                parts = json.load(r)["candidates"][0]["content"]["parts"]
            text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
            if text:
                return json.loads(text) if as_json else text
        except Exception as e:  # network, quota, model or format errors
            logging.warning("Gemini %s failed: %s", model, e)
    return None
