<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1F2A5A,50:6D28D9,100:F97316&height=190&section=header&text=CityPilot&fontSize=64&fontColor=FFFFFF&animation=fadeIn&fontAlignY=36&desc=An%20Autonomous%20AI%20Delivery%20Agent%20Under%20Uncertainty%20and%20Competition&descAlignY=58&descSize=17" width="100%" alt="CityPilot banner" />

<img src="assets/logo/logo-512.png" width="96" alt="CityPilot logo" />

# CityPilot: An Autonomous AI Delivery Agent Under Uncertainty and Competition

<a href="https://github.com/AsjidSiddique/CITYPILOT">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=3000&pause=900&color=6D28D9&center=true&vCenter=true&width=900&lines=Search+algorithms+written+from+scratch;Rival+agent+with+Minimax+and+Alpha-Beta;Fleet+scheduling+with+CSP+and+delay+risk+with+a+Bayesian+network;An+LLM+dispatcher+with+a+validation+layer" alt="Typing SVG" />
</a>

<br/>

<a href="https://citypilot-silk.vercel.app/"><img src="https://img.shields.io/badge/Live%20demo-citypilot--silk.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Live demo" /></a>
<a href="https://github.com/AsjidSiddique/CITYPILOT"><img src="https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="Source" /></a>

<br/>

<img src="https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js" />
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
<img src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" />
<img src="https://img.shields.io/badge/LangGraph-1C3C3C?style=flat-square&logo=langchain&logoColor=white" alt="LangGraph" />
<img src="https://img.shields.io/badge/NumPy-013243?style=flat-square&logo=numpy&logoColor=white" alt="NumPy" />
<img src="https://img.shields.io/badge/pgmpy-Bayesian%20network-6D28D9?style=flat-square" alt="pgmpy" />
<img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
<br/>
<img src="https://img.shields.io/github/last-commit/AsjidSiddique/CITYPILOT?style=flat-square&color=6D28D9" alt="Last commit" />
<img src="https://img.shields.io/github/repo-size/AsjidSiddique/CITYPILOT?style=flat-square&color=6D28D9" alt="Repo size" />
<img src="https://img.shields.io/github/languages/top/AsjidSiddique/CITYPILOT?style=flat-square&color=6D28D9" alt="Top language" />

</div>

---

## 📑 Table of contents

[About](#-about) · [At a glance](#-at-a-glance) · [Screenshots](#-screenshots) · [Features](#-features) · [Architecture](#-architecture) · [Results](#-results) · [Tech stack](#-tech-stack) · [Getting started](#-getting-started) · [Configuration](#-configuration) · [Deploy](#-deploy) · [Project structure](#-project-structure) · [Testing](#-testing) · [Links](#-links) · [Authors](#-authors)

---

## 🧭 About

**CityPilot** is a delivery company run by AI. A truck plans routes on a city grid with search algorithms written from scratch, plays against a rival with Minimax and Alpha-Beta, slips and replans, and is driven in plain English by an LLM dispatcher. On top of that, a control tower schedules a whole fleet with constraint satisfaction, estimates the risk of delays with a Bayesian network, and re-schedules when a disruption happens.

It was built for **CS-370 Artificial Intelligence** at the Military College of Signals (NUST): the Open Ended Lab (OEL) and the Semester Project, Smart City Delivery Control Tower.

> **What it demonstrates:** classical AI (search, adversarial search, CSP, probabilistic reasoning) in one working system, an LLM agent with tool validation, experiments with confidence intervals, and a full-stack product (Next.js + FastAPI) deployed on Vercel and Railway.

---

## ⚡ At a glance

| | |
|---|---|
| **Three parts** | ① LLM Agent (OEL) · ② Planning dashboard (OEL) · ③ Control Tower (semester project) |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, IBM Plex fonts |
| **Backend** | FastAPI, NumPy, SciPy, pgmpy, LangGraph (Python 3.10+) |
| **From scratch** | BFS, DFS, UCS, DLS, IDS, Greedy, A\*, Minimax, Alpha-Beta, backtracking (MRV + forward checking), min-conflicts, rejection sampling |
| **LLM providers** | Google AI Studio (Gemini), Groq, OpenRouter, Grok, or a built-in simulated model |
| **App** | Installable PWA: manifest, offline page, service worker, install card, update toast |
| **Hosting** | Vercel (website) · Railway (API, one worker) |
| **Reproducible** | `python run_all.py` and `python run_tower.py` rebuild every table and figure |

---

## 🖼️ Screenshots

<div align="center">

| Home | LLM Agent |
|---|---|
| <img src="assets/screenshots/home.png" alt="Home page" /> | <img src="assets/screenshots/agent.png" alt="LLM Agent page" /> |

| Planning dashboard | Control Tower |
|---|---|
| <img src="assets/screenshots/planner.png" alt="Planning dashboard" /> | <img src="assets/screenshots/tower.png" alt="Control Tower" /> |

</div>

---

## ✨ Features

**① LLM Agent (`/agent`)**
- 20 saved plain-language requests, easiest first, or type your own
- A road shows where the agent is: Request, LLM, Validator, Tool, Answer
- The run log shows the prompt, the LLM's JSON, the validator's verdict, the tool run and the answer
- *Plan on the map* and *Plan & run on the map* send the plan to the dashboard

**② Planning dashboard (`/`)**
- BFS, UCS, Greedy and A\* with our own heuristic, on the city map
- Twists: fuel with charging stations, wind drift, rush hour, traffic; an interceptor rival and slips with replanning
- Run, Step, Plan, benchmark all algorithms, heat map of the heuristic, Monte Carlo experiments, viva mode
- A live city generator: the map rebuilds as you move the sliders

**③ Control Tower (`/tower`)**
- **Task 1 Rival:** Minimax and Alpha-Beta on a 7×7 window, 40 games with 95% confidence intervals
- **Task 2 Schedule:** CSP with six rules, backtracking (MRV + forward checking) against min-conflicts
- **Task 3 Risk:** a 7-node Bayesian network learned from 4,000 simulated deliveries, exact inference in pgmpy, our own rejection sampler, risk-aware route costs
- **Task 4 System:** a daily simulation, an LLM dispatcher with four tools and a validator, and a comparison of C0, C1 and C2
- A guided 10-step live demo with a presenter bar

**Installable app (PWA)**
- Install CityPilot from the browser or the in-app card; it opens full screen from the home screen or desktop
- Saved pages open with a weak connection, an offline page explains what needs the server
- A new deploy updates installed apps by itself; a progress bar, online dot and animated header keep the app responsive

**Local server first, cloud as fallback**
- The website looks for a CityPilot server on your PC first and uses the Railway server only if none is running; it switches by itself if the local server stops
- Start it with `python backend/scripts/start_local.py`; with the app installed, CityPilot then works with no internet

**Works on a weak connection**
- Time limits, automatic retries and clear messages instead of endless spinners
- Cached answers, saved pages and a "saved data" fallback when the server is unreachable
- gzip and ETag/304 on the server (the city answer shrinks from 16.7 KB to 2.8 KB), a header badge with live connection quality and a Lite mode for 2G or data saver

**Quality**
- Group names and CMS IDs on every screen, table and figure
- Responsive design, keyboard control in demo mode, themes with a contrast test

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U([User]) --> W[Next.js website<br/>Vercel]
    W -->|HTTPS + CORS| A[FastAPI<br/>Railway · 1 worker]
    A --> P[Planners<br/>BFS · UCS · IDS · Greedy · A*]
    A --> G[Rival game<br/>Minimax · Alpha-Beta]
    A --> C[Fleet CSP<br/>MRV + FC · min-conflicts]
    A --> R[Risk network<br/>pgmpy + rejection sampling]
    A --> L[LLM dispatcher<br/>LangGraph + validator]
    L --> X[(LLM provider<br/>Gemini · Groq · OpenRouter)]
    C --> S[Daily simulation loop]
    R --> S
    P --> S
    G --> S
```

The tower loop for one simulated day: *parcels → CSP schedule → risk-aware planner → vehicles move (slips and the rival) → disruption → reschedule*.

---

## 📊 Results

All numbers come from the shipped instance (39×39 grid, interceptor rival, slip 0.12) and are regenerated by the run scripts.

| Area | Result |
|---|---|
| Vectorised cost map | **341×** faster than a Python loop |
| Own heuristic (A\*) | **2,342** nodes against **24,130** for UCS, same optimal cost 180; 0 consistency violations in 123,248 transitions |
| Alpha-Beta with our ordering | saves **71%** of Minimax nodes at depth 5 (9×9 window) |
| Slips | route cost grows from 180 to 1,190 as the slip probability goes from 0 to 0.5 |
| Games (slip 0.12) | 40 games, **65%** wins, 95% CI 49.5 to 77.9% |
| LLM dispatcher (simulated model) | success **90% → 98%** with the validator |
| C1 against C0 | on-time rate **+16.1 points** (95% CI 11.4 to 20.8) over 20 days |
| C2 against C1 | no measurable gain (+0.0 points) on this instance |

Honest notes: the dispatcher numbers use the built-in simulated LLM, the evaluation-weight grid is almost flat on the small game window, and the three rival types give identical results there. The test report states these limits.

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Website | Next.js 14, React, TypeScript, Canvas map, IBM Plex fonts |
| API | FastAPI, Uvicorn, NumPy, SciPy, pandas |
| AI | own search, game, CSP and sampling code; pgmpy (exact inference); LangGraph (dispatcher) |
| LLM | Gemini, Groq, OpenRouter, Grok or the simulated model; keys stay in the browser tab |
| Tests | pytest (38), Vitest (123 incl. contrast and network-layer tests), smoke test for deployments |
| Deploy | Docker on Railway, Vercel for the frontend |

---

## 🚀 Getting started

### Prerequisites
- **Python 3.10+** and **Node.js 18+**

### Run it (two terminals)

```bash
# 1. API on port 8000
cd backend
pip install -r requirements.txt
python -m uvicorn api.server:app --port 8000

# 2. Website on port 3000
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000/start**. The API health check is at `http://localhost:8000/api/health`.

**First start.** A window asks for the members' names and CMS IDs, then for an LLM provider and key. Choose the simulated model to try everything offline.

### Reproduce every result

```bash
cd backend
python run_all.py       # OEL tables and figures, about 3 minutes  -> results/
python run_tower.py     # semester project tables and figures, about 1 minute -> results/tower/
python scripts/smoke_test.py http://127.0.0.1:8000   # check a running API
```

---

## ⚙️ Configuration

Real environment variables always win over files.

| Where | Variable | Meaning |
|---|---|---|
| Backend | `OEL_GROUP` | `Name:CMS;Name:CMS`, printed on every screen |
| Backend | `OEL_CORS_ORIGINS` | allowed website origins, comma separated |
| Backend | `OEL_CORS_REGEX` | optional pattern, for example Vercel previews |
| Backend | `OEL_ADMIN_TOKEN` | optional secret for editing the group |
| Backend | `OEL_PROJECT_SETTINGS` | optional JSON that overrides the Control Tower project values |
| Backend | `OEL_LLM`, `OEL_MODEL`, `OEL_API_KEY` | default LLM of the server |
| Frontend | `NEXT_PUBLIC_API_BASE` | backend URL (empty locally, the Railway URL on Vercel) |

Never commit an API key or a `.env` file.

---

## 🌐 Deploy

- **Website:** Vercel, root directory `frontend`, variable `NEXT_PUBLIC_API_BASE` = your Railway URL. Live at **https://citypilot-silk.vercel.app/**
- **API:** Railway, root directory `backend` (uses `backend/Dockerfile`), one worker, at least 1 GB of memory, then set `OEL_CORS_ORIGINS` to `https://citypilot-silk.vercel.app`
- **Check:** `python backend/scripts/smoke_test.py https://YOUR-API.up.railway.app --origin https://citypilot-silk.vercel.app` must pass every check

Keep the API on **one worker and one replica**: the current city, the tower state and the comparison job live in memory.

---

## 🗂️ Project structure

```text
CITYPILOT/
├── README.md
├── backend/                    # FastAPI server + all the AI code (Python)
│   ├── algorithms/             # the AI, written from scratch
│   │   ├── world/              #   cost map, PEAS, terrain
│   │   ├── search/             #   BFS, DFS, UCS, DLS, IDS, Greedy, A*, heuristics
│   │   ├── game/               #   Minimax, Alpha-Beta, rival game, evaluation
│   │   ├── llm_agent/          #   LangGraph dispatcher, validator, simulated LLM
│   │   └── tower/              #   CSP, risk network, simulation, dispatcher, settings
│   ├── api/                    # HTTP layer: server.py, routes/, schemas
│   ├── data/                   # official instance (instance.pkl), group, loader
│   ├── map/                    # city generator for the live map
│   ├── experiments/            # what run_all.py runs
│   ├── results/                # tables and figures (results/tower/ for the project)
│   ├── scripts/                # helper commands
│   │   ├── make_instance.py    #   build or inspect an instance
│   │   ├── set_group.py        #   set names and CMS IDs
│   │   ├── smoke_test.py       #   check a running or deployed API
│   │   ├── start_local.py      #   run the server on this PC (the website finds it first)
│   │   └── demos/              #   small runnable demos (search, game, LLM)
│   ├── tests/                  # pytest
│   ├── run_all.py              # reproduce the OEL results
│   ├── run_tower.py            # reproduce the semester-project results
│   └── Dockerfile  railway.toml  requirements.txt  requirements-deploy.txt
├── frontend/                   # Next.js website and PWA (TypeScript)
│   ├── app/                    # pages: / (planning dashboard) · /start · /agent · /tower
│   ├── components/             # agent/ · tower/ · panels/ · dialogs/ · pwa/ · ui/
│   ├── lib/                    # API client, PWA provider, themes, demo script
│   ├── styles/                 # CSS: tokens, base, one file per page, motion.css
│   ├── public/                 # logo, icons, manifest, offline page, service worker, map script
│   ├── scripts/                # sw.template.js (public/sw.js is generated on build)
│   └── tests/                  # Vitest
├── .github/workflows/          # keep-alive ping for the Railway API
├── notebooks/                  # four demo notebooks, one per OEL part
└── assets/                     # logo files and README screenshots
```

---

## 🧪 Testing

```bash
cd backend  && python -m pytest tests -q        # 45 tests, about a minute
cd frontend && npx vitest run                   # 123 tests, needs the API on port 8000
cd frontend && npm run build                    # production build check
```

---

## 🔗 Links

| | |
|---|---|
| **🌐 Live demo** | [citypilot-silk.vercel.app](https://citypilot-silk.vercel.app/) |
| **💻 Source code** | [github.com/AsjidSiddique/CITYPILOT](https://github.com/AsjidSiddique/CITYPILOT) |
| **🧑‍💻 Portfolio** | [asjid-siddique-chi.vercel.app](https://asjid-siddique-chi.vercel.app) |
| **💼 LinkedIn** | [linkedin.com/in/asjidsiddique469](https://www.linkedin.com/in/asjidsiddique469/) |
| **🐙 GitHub profile** | [github.com/AsjidSiddique](https://github.com/AsjidSiddique) |

### 🚀 More projects

| Project | What it is | Source |
|---|---|---|
| **FloodSense** | Flood risk prediction and early warning, Urdu + English | [GitHub](https://github.com/AsjidSiddique/FloodSense) |
| **Viro.pk** | Live e-commerce platform and PWA | [GitHub](https://github.com/AsjidSiddique/VIRO) |
| **PCBDefect-X** | Deep-learning PCB defect detection | [GitHub](https://github.com/AsjidSiddique/PCBDefect-X) |
| **FraudShield** | Explainable fraud detection | [GitHub](https://github.com/AsjidSiddique/Fraudshield) |
| **TaskFlow** | Java / JavaFX task manager | [GitHub](https://github.com/AsjidSiddique/TaskFlow) |

---

## 👨‍💻 Authors

<div align="center">

**Asjid Siddique** (CMS 511847) and **Ibrahim Masood** (CMS 511880), BESE 30-C, Military College of Signals, NUST

<a href="https://asjid-siddique-chi.vercel.app"><img src="https://img.shields.io/badge/Portfolio-1F2A5A?style=for-the-badge&logo=vercel&logoColor=white" alt="Portfolio" /></a>
<a href="https://github.com/AsjidSiddique"><img src="https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" /></a>
<a href="https://www.linkedin.com/in/asjidsiddique469/"><img src="https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn" /></a>

<br/><br/>

⭐ If this project helped you, consider giving the repo a star.

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:F97316,50:6D28D9,100:1F2A5A&height=110&section=footer" width="100%" alt="footer" />

</div>
