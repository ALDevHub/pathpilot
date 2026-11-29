const KEY = "pathpilot-v1";
const blank = () => ({profile:null, career:null, recs:null, insight:null, plan:null, done:{}, history:[], chat:[], assessed:null, gapNote:null, scores:[], days:[]});
let S = blank(), META, tab = "profile";
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Escape first, then turn the AI's **bold** into real bold and drop heading marks.
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,6} /gm, "");
const view = html => { $("#view").innerHTML = html; };
const aiBox = (t, title="AI mentor insight") => t ? `<div class="card ai"><b>${title}</b>\n${md(t)}</div>` : "";
async function api(path, data) {
  $("#busy").hidden = false;
  try {
    const r = await fetch("/api/" + path, data ? {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data)} : {});
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) { alert("Request failed (" + e.message + "). Check that the server is running and try again."); throw e; }
  finally { $("#busy").hidden = true; }
}
const ctx = extra => ({profile:S.profile, career:S.career, ...extra});
const TABS = [["profile","Profile"],["careers","Careers"],["assess","Skill check"],["gaps","Skill gaps"],["roadmap","Roadmap"],["projects","Projects"],["progress","Progress"],["interview","Interview"],["mentor","Mentor"]];
const locked = t => t !== "profile" && (!S.profile || (t !== "careers" && !S.career));
function go(t) {
  tab = locked(t) ? (S.profile ? "careers" : "profile") : t;
  $("#nav").innerHTML = TABS.map(([id,n]) => `<button data-t="${id}" class="${id===tab?"on":""}" ${locked(id)?"disabled":""}>${n}</button>`).join("");
  $("#nav").querySelectorAll("button").forEach(b => b.onclick = () => go(b.dataset.t));
  view(""); scrollTo(0,0); PAGES[tab]();
}
// Ignore responses that arrive after the user has moved to another tab.
const here = t => tab === t;

function profilePage() {
  const p = S.profile || {name:"",education:"",goal:"",interests:[],skills:{},hours:10,weeks:12};
  view(`<h1>Where are you now?</h1><p class="sub">Tell us about yourself. Everything stays in your browser.</p>
  <div class="card"><label for="name">Name</label><input id="name" value="${esc(p.name)}">
  <label for="edu">Education</label><input id="edu" placeholder="B.Tech Computer Science, 2nd year" value="${esc(p.education)}">
  <label>Interests (pick at least one)</label><div class="chips">${META.interests.map(i=>`<button type="button" class="chip ${p.interests.includes(i)?"on":""}" aria-pressed="${p.interests.includes(i)}">${esc(i)}</button>`).join("")}</div>
  <label for="goal">Career goal (or "not sure")</label><input id="goal" value="${esc(p.goal)}">
  <div class="grid"><div><label for="hours">Hours per week</label><input id="hours" type="number" min="1" max="60" value="${p.hours}"></div>
  <div><label for="weeks">Target timeline (weeks)</label><input id="weeks" type="number" min="4" max="52" value="${p.weeks}"></div></div></div>
  <div class="card"><h3>Your skills</h3><p class="sub">Rate what you know. The skill check will verify it.</p><div class="grid">
  ${Object.entries(META.skills).map(([id,n])=>`<div><label for="s_${id}">${esc(n)}</label><select id="s_${id}" data-s="${id}">${["None","Beginner","Intermediate","Advanced"].map((l,i)=>`<option value="${i}" ${(p.skills[id]||0)==i?"selected":""}>${l}</option>`).join("")}</select></div>`).join("")}
  </div></div><div class="row"><button id="go">Find my career paths</button><span><button class="alt" id="demo">Load sample student</button> <button class="alt" id="reset">Reset</button></span></div>`);
  document.querySelectorAll(".chip").forEach(c => c.onclick = () => c.setAttribute("aria-pressed", c.classList.toggle("on")));
  $("#demo").onclick = () => { S = blank(); S.profile = {name:"Asha",education:"B.Tech Computer Science, 2nd year",goal:"Not sure",interests:["Artificial Intelligence","Problem Solving"],skills:{python:2,math:1},hours:10,weeks:12}; profilePage(); };
  $("#reset").onclick = () => { if (confirm("Clear your profile and progress?")) { S = blank(); save(); go("profile"); } };
  $("#go").onclick = async () => {
    const interests = [...document.querySelectorAll(".chip.on")].map(c=>c.textContent);
    if (!interests.length) return alert("Pick at least one interest.");
    const skills = {}; document.querySelectorAll("[data-s]").forEach(s => +s.value && (skills[s.dataset.s] = +s.value));
    const num = (id,lo,hi,d) => Math.min(hi, Math.max(lo, Math.round(+$(id).value) || d));
    S.profile = {name:$("#name").value, education:$("#edu").value, goal:$("#goal").value, interests, skills, hours:num("#hours",1,60,10), weeks:num("#weeks",4,52,12)};
    const r = await api("recommend", {profile:S.profile});
    Object.assign(S, {recs:r.careers, insight:r.insight, plan:null, done:{}, gapNote:null, assessed:null}); save(); go("careers");
  };
}
function careersPage() {
  view(`<h1>Career paths for ${esc(S.profile.name || "you")}</h1><p class="sub">Match score combines your interests, skills and goal. Choose one to target. You can switch any time.</p>${aiBox(S.insight)}
  <div class="grid">${(S.recs||[]).map(c=>`<div class="card"><div class="row"><h3>${esc(c.name)}</h3><b>${c.score}%</b></div><div class="bar"><i style="width:${c.score}%"></i></div><p>${esc(c.summary)}</p><p class="sub">Why: ${esc(c.why)}</p><p>${c.skills.map(s=>`<span class="tag">${esc(s)}</span>`).join("")}</p><button data-c="${c.id}" class="${S.career===c.id?"":"alt"}">${S.career===c.id?"Selected ✓":"Choose this path"}</button></div>`).join("")}</div>`);
  document.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
    if (S.career !== b.dataset.c) Object.assign(S, {career:b.dataset.c, plan:null, done:{}, gapNote:null, assessed:null, history:[], chat:[], scores:[], days:[]});
    save(); go("assess");
  });
}
async function assessPage() {
  const {questions} = await api("quiz", ctx()); if (!here("assess")) return;
  const res = S.assessed ? `<div class="card"><h3>Your results</h3>${S.assessed.map(r=>`<p><b>${esc(r.name)}</b>: ${r.right}/2 correct. Self-rated ${r.claimed}/3, verified <b class="${r.level<r.claimed?"warn":"ok"}">${r.level}/3</b></p>`).join("")}<button id="next">See my skill gaps</button></div>` : "";
  view(`<h1>Skill check: ${esc(META.careers[S.career])}</h1><p class="sub">Two quick questions per skill. Leave a question blank if you don't know it.</p>${res}
  <form id="q">${questions.map((q,n)=>`<fieldset class="card"><span class="tag">${esc(q.name)}</span><p><b>${n+1}. ${esc(q.q)}</b></p>${q.options.map(o=>`<label class="opt"><input type="radio" name="${q.skill}:${q.i}" value="${esc(o)}">${esc(o)}</label>`).join("")}</fieldset>`).join("")}
  <div class="row"><button>Submit answers</button><button type="button" class="alt" id="skip">Skip, use my self-ratings</button></div></form>`);
  if ($("#next")) $("#next").onclick = () => go("gaps");
  $("#skip").onclick = () => go("gaps");
  $("#q").onsubmit = async e => {
    e.preventDefault();
    const answers = Object.fromEntries(new FormData(e.target));
    const r = await api("grade", ctx({answers}));
    Object.assign(S, {assessed:r.results, plan:null, done:{}, gapNote:null}); S.profile.skills = r.skills; save(); go("assess");
  };
}
async function gapsPage() {
  const g = await api("gaps", ctx({explain:!S.gapNote})); if (!here("gaps")) return;
  if (g.insight) { S.gapNote = g.insight; save(); }
  const missing = g.rows.filter(r=>r.gap).sort((a,b)=>b.gap-a.gap);
  view(`<h1>Skill gap analysis</h1><div class="card"><div class="big">${g.readiness}%</div>ready for ${esc(META.careers[S.career])}<div class="bar"><i style="width:${g.readiness}%"></i></div>
  <p>${missing.length?`Focus first on <b>${missing.slice(0,3).map(r=>esc(r.name)).join(", ")}</b>.`:"You meet every target level."}</p></div>${aiBox(S.gapNote)}
  <div class="card">${g.rows.map(r=>`<div class="row"><b>${esc(r.name)}</b><span class="${r.gap?"warn":"ok"}">${r.gap?`Level ${r.have} → ${r.need}`:"Strength ✓"}</span></div><div class="bar"><i style="width:${Math.min(100,100*r.have/r.need)}%"></i></div>`).join("")}</div>
  <button id="next">Build my roadmap</button>`);
  $("#next").onclick = () => go("roadmap");
}
const taskKey = (a,b) => a + "|" + b;
const allTasks = () => (S.plan?.phases||[]).flatMap((p,i)=>p.tasks.map((t,j)=>({k:taskKey(i,j), t, p})));
async function buildPlan() {
  const done = [...new Set([...S.history, ...allTasks().filter(x=>S.done[x.k]).map(x=>x.t)])];
  const plan = await api("roadmap", ctx({done}));
  Object.assign(S, {plan, history:done, done:{}}); save();
}
async function roadmapPage() {
  if (!S.plan) await buildPlan(); if (!here("roadmap")) return;
  view(`<div class="row"><h1>Your ${S.profile.weeks}-week roadmap</h1><button class="alt" id="re">Re-plan from my progress</button></div>
  <p class="sub">${S.profile.hours} hours per week · ${S.plan.source==="gemini"?"Generated by Gemini":"Generated by the built-in planner"}. ${esc(S.plan.note)}</p>
  ${S.plan.phases.map((p,i)=>`<div class="card"><span class="tag">Week ${p.start}${p.end>p.start?"–"+p.end:""}</span><h3>${esc(p.focus)}</h3>${p.tasks.map((t,j)=>`<label class="opt"><input type="checkbox" data-k="${taskKey(i,j)}" ${S.done[taskKey(i,j)]?"checked":""}>${esc(t)}</label>`).join("")}<p class="sub">Milestone: ${esc(p.milestone)} ${p.resource?`· <a href="${esc(p.resource)}" target="_blank" rel="noopener">Free resource</a>`:""}</p></div>`).join("")}`);
  document.querySelectorAll("[data-k]").forEach(c => c.onchange = async () => {
    c.checked ? S.done[c.dataset.k] = new Date().toISOString().slice(0,10) : delete S.done[c.dataset.k];
    const p = S.plan.phases[+c.dataset.k.split("|")[0]], i = c.dataset.k.split("|")[0];
    const today = new Date().toISOString().slice(0,10);
    if (c.checked && !S.days.includes(today)) S.days.push(today);
    save();
    // A finished phase raises that skill to the role's required level; the skill check can verify it.
    if (c.checked && p.skill && !p.rewarded && p.tasks.every((_,j)=>S.done[taskKey(i,j)])) {
      const row = (await api("gaps", ctx())).rows.find(r => r.id === p.skill); if (!row) return;
      p.rewarded = true; S.profile.skills[p.skill] = Math.max(row.have, row.need); S.gapNote = null; save();
      alert("Phase complete! Your skill level went up. Retake the skill check to verify it, or re-plan.");
    }
  });
  $("#re").onclick = async () => { await buildPlan(); go("roadmap"); };
}
async function projectsPage(custom) {
  const r = await api("projects", ctx({custom:!!custom})); if (!here("projects")) return;
  view(`<h1>Portfolio projects</h1><p class="sub">Ranked by your readiness level and the gaps they help close.</p>
  <div class="grid">${r.projects.map(p=>`<div class="card"><span class="tag">${["","Beginner","Intermediate","Advanced"][p.level]}</span><h3>${esc(p.title)}</h3><p>${esc(p.brief)}</p><b>Deliver</b><ul>${p.deliverables.map(d=>`<li>${esc(d)}</li>`).join("")}</ul><p class="sub">${p.practises.length?"Closes gaps in "+esc(p.practises.join(", ")):"Shows off your strengths"}</p></div>`).join("")}</div><br>
  ${META.ai?`<button id="idea">Invent a project for me (AI)</button><br><br>`:""}${aiBox(r.idea,"Your custom project")}${custom&&!r.idea?`<p class="warn">The AI could not respond. Please try again.</p>`:""}`);
  if ($("#idea")) $("#idea").onclick = () => projectsPage(true);
}
async function progressPage() {
  const g = await api("gaps", ctx()); if (!here("progress")) return;
  const tasks = allTasks(), n = tasks.filter(x=>S.done[x.k]).length, pct = tasks.length ? Math.round(100*n/tasks.length) : 0;
  const days = S.days.length;
  const next = tasks.find(x=>!S.done[x.k]);
  view(`<h1>Progress dashboard</h1><div class="grid">
  <div class="card"><div class="big">${g.readiness}%</div>Career readiness<div class="bar"><i style="width:${g.readiness}%"></i></div></div>
  <div class="card"><div class="big">${pct}%</div>${n} of ${tasks.length} tasks in current plan<div class="bar"><i style="width:${pct}%"></i></div></div>
  <div class="card"><div class="big">${S.history.length + n}</div>Tasks completed in total · ${days} active day(s)</div>
  <div class="card"><div class="big">${S.scores.length?(S.scores.reduce((a,b)=>a+b,0)/S.scores.length).toFixed(1):"–"}</div>Average interview score out of 10</div></div><br>
  <div class="card ai"><b>Your next best action</b>\n${next?esc(next.t):S.plan?"Plan complete. Re-plan or practise interviews.":"Create your roadmap to get started."}</div>
  <div class="card"><h3>Milestones</h3>${(S.plan?.phases||[]).map((p,i)=>{const ok=p.tasks.every((_,j)=>S.done[taskKey(i,j)]);return `<p class="${ok?"ok":""}">${ok?"✓":"○"} Week ${p.end}: ${esc(p.milestone)}</p>`}).join("")||"None yet."}</div>`);
}
async function interviewPage() {
  const {questions} = await api("interview", ctx()); if (!here("interview")) return;
  view(`<h1>Interview practice</h1><p class="sub">Answer in your own words and get feedback.</p>
  <div class="card"><label for="pick">Question</label><select id="pick">${questions.map((q,i)=>`<option value="${i}">${esc(q.name)}: ${esc(q.q)}</option>`).join("")}</select>
  <label for="ans">Your answer</label><textarea id="ans" rows="6"></textarea><br><br><button id="check">Get feedback</button></div><div id="fb"></div>
  <div class="card"><h3>Before you apply</h3><ul><li>Keep your resume to one page and link two strong projects.</li><li>Explain each project as problem, approach, result and what you learned.</li><li>Use the STAR method (situation, task, action, result) for behavioural questions.</li><li>Apply for internships once readiness passes about 60%; learn from every rejection.</li></ul></div>`);
  $("#check").onclick = async () => {
    const answer = $("#ans").value.trim(); if (!answer) return alert("Write an answer first.");
    const r = await api("feedback", {skill:questions[+$("#pick").value].skill, answer});
    S.scores.push(r.score); save(); if (!here("interview")) return;
    $("#fb").innerHTML = `<div class="card ai"><b>Score ${r.score}/10</b> <span class="tag">${esc(r.source)}</span>\nStrengths: ${md(r.strengths)}\nImprove: ${md(r.improve)}</div>`;
  };
}
function mentorPage() {
  view(`<h1>Career mentor</h1><p class="sub">Ask anything. The mentor knows your profile and skill gaps.</p><div class="card">${S.chat.map(m=>`<div class="msg ${m.me?"me":""}">${md(m.text)}</div>`).join("")||"Try: What should I do this week?"}</div>
  <form class="card" id="f"><label for="m">Your question</label><input id="m" autocomplete="off" maxlength="1000"><br><br><button>Send</button></form>`);
  $("#f").onsubmit = async e => {
    e.preventDefault(); const message = $("#m").value.trim(); if (!message) return;
    e.target.querySelector("button").disabled = true;
    const career = S.career, history = S.chat.slice(-6);
    try {
      const r = await api("chat", ctx({message, history}));
      if (S.career === career) { S.chat.push({me:true,text:message},{text:r.reply}); S.chat = S.chat.slice(-30); save(); }
    } finally { if (here("mentor")) mentorPage(); }
  };
}
const PAGES = {profile:profilePage, careers:careersPage, assess:assessPage, gaps:gapsPage, roadmap:roadmapPage, projects:()=>projectsPage(), progress:progressPage, interview:interviewPage, mentor:mentorPage};
api("meta").then(m => { META = m; $("#badge").textContent = m.ai ? "● Gemini AI connected" : "○ Offline mode (no API key)"; go(S.career ? "progress" : "profile"); });
