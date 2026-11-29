# PathPilot: AI-Powered Career Development Platform

From career confusion to a structured plan: where you stand, where you want to go, and what to do next.

## Demo video
[Watch the demo video](https://drive.google.com/file/d/10Agn-danfKKcMuMhdFxGdwTLMlM1jjpI/view?usp=sharing)

## Features
| Need | In PathPilot |
|---|---|
| Onboarding | Education, interests, goal, skills, weekly hours, timeline |
| Career discovery | 10 tech paths with an explainable match score and AI insight |
| Skill assessment | Quiz that **verifies self-ratings** against evidence |
| Skill gaps | Readiness score, strengths, gaps, AI explanation |
| Roadmap | AI weekly plan with tasks, milestones and free resources |
| Projects | Ranked by level and gaps, plus an AI-invented project |
| Progress | Dashboard, next best action; **re-plan** adapts to completed work |
| Opportunities | Interview practice with feedback, mentor chat |

## How the AI works
Google Gemini (`gemini-3.8-flash`, falling back to `gemini-3.5-flash-lite`) receives the student's profile, skill gaps and completed tasks. It produces career insight, gap explanations, roadmaps, project ideas, interview feedback and mentor replies. AI roadmaps are validated (every week covered, no overlaps) before use. If there is no key or the API fails, a transparent rule-based engine takes over; career matching, gap scoring and quiz grading are rule-based by design so they stay explainable.

## Setup
Requires Python 3.9+.
```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export GEMINI_API_KEY=your_key     # PowerShell: $env:GEMINI_API_KEY="your_key"
python app.py                      # open http://localhost:5000
```
Get a key from https://aistudio.google.com. Optional: `GEMINI_MODEL` overrides the first model tried. Never commit your key.

Tests: `python -m unittest discover tests`

Hosting (e.g. Render): build `pip install -r requirements.txt`, start `gunicorn app:app --timeout 120`, add `GEMINI_API_KEY`.

## Tech stack
Python, Flask, vanilla JavaScript, HTML/CSS, Gemini REST API, Gunicorn. No database: progress is stored in the browser (`localStorage`).

## Structure
`app.py` routes · `engine.py` scoring and planning · `ai.py` Gemini client · `data.py` career, skill, quiz and project data · `static/` UI · `tests/`

## Tools and services used
Google Gemini API (runtime AI) · Claude by Anthropic (AI assistance in writing the code and content) · linked free learning resources belong to their respective owners.

## Limitations and next steps
Two quiz questions per skill give only a rough estimate; data stays on one device; no login. Next: larger adaptive question bank, accounts, resume analysis.
