"""Deterministic, explainable career logic (also the fallback when AI is unavailable)."""
from data import SKILLS, CAREERS, PROJECTS

def clamp(v, lo, hi, default):
    try:
        return max(lo, min(hi, int(v)))
    except (TypeError, ValueError):
        return default

def clean_profile(p):
    p = p if isinstance(p, dict) else {}
    skills = p.get("skills") if isinstance(p.get("skills"), dict) else {}
    interests = p.get("interests") if isinstance(p.get("interests"), list) else []
    return dict(
        name=str(p.get("name", ""))[:60], education=str(p.get("education", ""))[:120],
        goal=str(p.get("goal", ""))[:300],
        interests=[str(i)[:60] for i in interests][:10],
        skills={k: clamp(v, 0, 3, 0) for k, v in skills.items() if k in SKILLS},
        hours=clamp(p.get("hours"), 1, 60, 10), weeks=clamp(p.get("weeks"), 4, 52, 12))

def recommend(profile):
    out = []
    for cid, c in CAREERS.items():
        need = c["skills"]
        have = sum(min(profile["skills"].get(s, 0), l) for s, l in need.items()) / sum(need.values())
        shared = [i for i in profile["interests"] if i in c["interests"]]
        interest = len(shared) / max(1, min(len(profile["interests"]), len(c["interests"])))
        goal = 1 if c["name"].lower() in profile["goal"].lower() else 0
        score = round(min(100, 55 * interest + 45 * have + 25 * goal))
        why = []
        if shared: why.append("matches your interest in " + ", ".join(shared))
        known = [SKILLS[s]["name"] for s in need if profile["skills"].get(s, 0) > 0]
        if known: why.append("you already have " + ", ".join(known[:3]))
        out.append(dict(id=cid, name=c["name"], summary=c["summary"], score=score,
                        why="; ".join(why) or "little overlap with your profile so far",
                        skills=[SKILLS[s]["name"] for s in need]))
    return sorted(out, key=lambda x: -x["score"])

def gaps(profile, cid):
    rows = []
    for s, need in CAREERS[cid]["skills"].items():
        have = profile["skills"].get(s, 0)
        rows.append(dict(id=s, name=SKILLS[s]["name"], need=need, have=have, gap=max(0, need - have)))
    total = sum(r["need"] for r in rows)
    ready = round(100 * sum(min(r["have"], r["need"]) for r in rows) / total)
    return dict(rows=rows, readiness=ready)

def roadmap(profile, cid):
    """Allot weeks in proportion to gap size, in prerequisite order."""
    todo = [r for r in gaps(profile, cid)["rows"] if r["gap"]]
    weeks, hours = profile["weeks"], profile["hours"]
    capstone = max(1, weeks // 6)
    learn = weeks - capstone
    if len(todo) > learn:  # short timeline: biggest gaps first
        keep = {r["id"] for r in sorted(todo, key=lambda r: -r["gap"])[:learn]}
        skipped = [r["name"] for r in todo if r["id"] not in keep]
        todo = [r for r in todo if r["id"] in keep]
    else:
        skipped = []
    phases, start = [], 1
    if todo:
        total = sum(r["gap"] for r in todo)
        alloc = [1] * len(todo)
        for _ in range(learn - len(todo)):
            i = max(range(len(todo)), key=lambda i: todo[i]["gap"] / total * learn - alloc[i])
            alloc[i] += 1
        for r, n in zip(todo, alloc):
            s = SKILLS[r["id"]]
            h = n * hours
            phases.append(dict(start=start, end=start + n - 1, focus=s["name"], skill=r["id"],
                milestone=f"Show {s['name']} at level {r['need']}/3 in the skill check",
                tasks=[f"{s['learn']} (~{max(1, round(h*.5))} h)", f"{s['practice']} (~{max(1, round(h*.4))} h)",
                       f"Retake the {s['name']} skill check and note weak points (~{max(1, round(h*.1))} h)"],
                resource=s["url"]))
            start += n
    title = projects(profile, cid)[0]["title"]
    phases.append(dict(start=start, end=weeks, focus="Capstone and job readiness", skill=None,
        milestone=f"Publish '{title}'",
        tasks=[f"Build '{title}' end to end", "Write a README and push to GitHub",
               "Practise 5 interview questions and update your resume"], resource=""))
    note = ("Timeline is tight, so these are deferred: " + ", ".join(skipped)) if skipped else ""
    return dict(phases=phases, note=note)

def projects(profile, cid):
    g = {r["id"]: r for r in gaps(profile, cid)["rows"]}
    ready = gaps(profile, cid)["readiness"]
    level = 1 if ready < 35 else 2 if ready < 70 else 3
    out = []
    for p in PROJECTS:
        rel = [s for s in p["skills"] if s in g]
        if not rel: continue
        score = len(rel) / len(p["skills"]) * 3 + sum(g[s]["gap"] > 0 for s in rel) - 2 * abs(p["level"] - level)
        out.append(dict(p, score=score, skills=[SKILLS[s]["name"] for s in p["skills"]],
                        practises=[g[s]["name"] for s in rel if g[s]["gap"]]))
    return sorted(out, key=lambda x: -x["score"])[:4]

def grade_answer(skill, answer):
    keys = SKILLS[skill]["keys"]
    low = answer.lower()
    hit = [k for k in keys if k in low]
    score = min(10, round(10 * len(hit) / max(1, len(keys) - 1)))
    missing = [k for k in keys if k not in low]
    return dict(score=score, strengths="You covered: " + (", ".join(hit) or "none of the key ideas yet"),
                improve="Consider discussing: " + (", ".join(missing) or "a concrete example from your project"))
