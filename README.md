<div align="center">

# 🍃 AerFlow

### Real Cities. Real Impact. Breathe Better.

**An AI-Powered Atmospheric Traffic Digital Twin & What-If Scenario Planner**

[![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![AWS Serverless](https://img.shields.io/badge/AWS-Serverless_SAM-FF9900?style=for-the-badge&logo=amazon-aws&logoColor=white)](https://aws.amazon.com/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-3.6-2D9CDB?style=for-the-badge&logo=maplibre&logoColor=white)](https://maplibre.org/)

<p align="center">
  <a href="#-the-aerflow-paradigm">The Paradigm</a> •
  <a href="#-core-superpowers">Superpowers</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-interactive-scenarios">Scenarios</a> •
  <a href="#-quickstart">Quickstart</a> •
  <a href="#-configuration">Configuration</a> •
  <a href="#-scientific-validation">Validation</a>
</p>

</div>

---

## 🌍 The AerFlow Paradigm

> *"A street's air shouldn't be a mystery. AerFlow turns live traffic telemetry and meteorological vectors into a street-level atmospheric twin that citizens, schools, and city planners can test **before** altering the physical city."*

Traditional air quality monitoring relies on sparse, stationary monitoring stations that only report **yesterday's consequences**. They tell you the air is bad, but they cannot tell you:
* *Which street canyon is trapping the emissions?*
* *What happens if heavy freight is diverted from the hospital gate to an outer arterial avenue?*
* *Will closing a school corridor overload parallel residential lanes?*

**AerFlow solves this.** By coupling **micro-scale Gaussian plume physics** with **live TomTom traffic speeds**, **Open-Meteo wind vectors**, and **Groq LLM scenario synthesis**, AerFlow gives city leaders an interactive digital sandbox to evaluate traffic interventions in sub-second real time.

---

## ✨ Core Superpowers

### 🤖 1. Natural Language AI Scenario Planner
Describe high-level urban interventions in conversational English. AerFlow’s LLM interpreter maps unstructured intent directly into validated, closed-world road segment identifiers:
> *"Divert 80% of heavy trucks away from Mangalam Hospital to the nearest bypass corridor"*  
> *"Pedestrianize Connaught Place and measure PM2.5 relief on surrounding metro stations"*

### 🏥 2. Landmark-First Receptor Protection
No more guessing street names or segment IDs. Select any detected local landmark (**Hospitals**, **Clinics**, **Schools**, or **Parks**) directly from the AI Planner. AerFlow automatically:
- Identifies the road corridor directly fronting the facility.
- Finds high-capacity bypass routes (250m–1200m away).
- Computes estimated clean-air improvements (`~38% cleaner air`) with zero road overload warnings.

### 🌪️ 3. Gaussian Plume Line-Source Physics
Emissions are modeled per street segment using real-world traffic intensity, vehicle class mixes (trucks, buses, cars, 2-wheelers), and dynamic road categorization. Plumes are calculated via micro-scale line-source dispersion:
$$\chi(x, y, z) = \frac{q}{2\pi u \sigma_y \sigma_z} \exp\left( -\frac{y^2}{2\sigma_y^2} \right) \left[ \exp\left( -\frac{(z-H)^2}{2\sigma_z^2} \right) + \exp\left( -\frac{(z+H)^2}{2\sigma_z^2} \right) \right]$$
Superimposed onto **Copernicus CAMS** regional background concentrations.

### ⚖️ 4. Multi-Segment Balanced Corridor Optimizer
Unlike naive algorithms that choke a single side-street with 100% diverted traffic, AerFlow's corridor engine expands closures into continuous 400m–850m segments and pairs them with multi-piece high-capacity arterial routes, keeping load factors safe ($\le 2.2\times$).

### 🔬 5. Multi-Pollutant Atmospheric Scaling
Toggle seamlessly between atmospheric pollutants:
- **$\text{PM}_{2.5}$**: Particulate matter dispersion (vehicle exhaust + tire/brake wear).
- **$\text{NO}_x$**: Nitrogen oxides with heavy-diesel truck weighting ($2.8\times$ baseline emission factor).
- **$\text{CO}$**: Carbon monoxide urban street-level accumulation ($5.0\times - 6.5\times$ baseline factor).

### 🗺️ 6. Cinematic 3D Digital Twin Map
Interactive vector styling powered by **MapLibre GL JS**:
- Real-time wind particle telemetry displaying direction and velocity ($m/s$).
- Dynamic color-ramped difference heatmaps (**Emerald Green** for cleaner air, **Crimson** for displacement).
- Street-level receptor exposure table tracking individual school and hospital AQI deltas.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Data_Feeds["📡 Real-Time Telemetry Feeds"]
        TT["TomTom Orbis API<br/>(Live Speeds & Flow)"]
        OM["Open-Meteo API<br/>(Wind u & Dir)"]
        CAMS["Copernicus CAMS<br/>(PM2.5 Background)"]
        OSM["OpenStreetMap / Overpass<br/>(Receptors & Polylines)"]
    end

    subgraph AWS_Cloud["☁️ AWS Serverless Cloud Architecture"]
        COLL["Lambda: plume-collector<br/>(30-min Cron Snapshot)"]
        S3[("Amazon S3<br/>Snapshot Bucket")]
        ENG["Lambda: plume-engine<br/>(Gaussian Dispersion Solver)"]
        AGENT["Lambda: plume-agent<br/>(Groq LLM Scenario Router)"]
        APIGW["HTTP API Gateway<br/>(/snapshot, /scenario, /interpret)"]
    end

    subgraph Client["💻 AerFlow Client Platform"]
        APP["React 19 + Vite Frontend<br/>(TailwindCSS & Glassmorphism)"]
        MAP["MapLibre GL Digital Twin<br/>(Interactive Plume Heatmap)"]
        AI_UI["AI Scenario Planner<br/>(Landmark Protection UI)"]
    end

    TT & OM & CAMS --> COLL
    COLL -->|Store Latest Snapshot| S3
    S3 --> ENG
    ENG <--> AGENT
    OSM --> AGENT
    APIGW --> ENG
    APIGW --> AGENT
    Client <-->|REST + x-api-token| APIGW
```

---

## 📂 Repository Structure

```text
AerFlow/
├── .env                          # Backend credentials & API keys (gitignored)
├── template.yaml                 # AWS SAM CloudFormation serverless definition
├── src/
│   ├── collector/                # Telemetry ingestion Lambda (TomTom + Open-Meteo)
│   │   └── app.py
│   ├── engine/                   # Micro-scale dispersion physics engine
│   │   ├── app.py                # Lambda handler for /snapshot, /scenario
│   │   ├── model.py              # Gaussian line-source solver & traffic indexing
│   │   └── config/               # Emission factors & vehicle fleet mixes
│   └── agent/                    # Natural language intelligence Lambda
│       ├── app.py                # Router for /interpret, /explain, /chat
│       ├── interpret.py          # Groq LLM closed-world parser & validator
│       └── road_names.py         # Overpass polyline & street name matcher
├── frontend/                     # Modern React + Vite web application
│   ├── .env.local                # Frontend API endpoint & token configuration
│   ├── src/
│   │   ├── components/           # LeftSidebar, ResultsPanel, MapEngine, Header
│   │   ├── services/             # optimizer.ts, api.ts (Corridor expansion & API)
│   │   └── types/                # TypeScript data interfaces
│   ├── package.json
│   └── vite.config.ts
└── tools/                        # Diagnostic, calibration & test utilities
    ├── golden_test.py            # Automated regression test suite against baselines
    ├── diagnose.py               # Live endpoint inspector & connectivity check
    ├── calibrate.py              # CAMS background sensor calibration
    └── settings.py               # Dynamic settings loader (resolves from .env)
```

---

## ⚡ Quickstart

### Prerequisites
- **Node.js** $\ge 18$ & `npm`
- **Python** $\ge 3.11$ (Python 3.13 recommended)
- **AWS SAM CLI** *(Optional, for cloud deployment)*

### 1. Run the Frontend Locally

```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

Open your browser at **`http://localhost:3000`**.

### 2. Run Backend Golden Tests

Verify simulation logic and numerical parity against regression baselines:

```bash
# In the project root:
python tools/golden_test.py --check
```

Expected output:
```text
Checking /scenario against golden baseline...
  [PASS] Scenario 'full_diversion' matches baseline.
  [PASS] Scenario 'pure_closure' matches baseline.
  [PASS] Scenario 'half_diversion' matches baseline.

ALL GOLDEN TESTS PASSED!
```

### 3. Deploy Backend to AWS Serverless (AWS SAM)

AerFlow's backend runs on AWS Serverless (Lambda, API Gateway HTTP API, Amazon S3):

```bash
# 1. Build the Lambda microservices
sam build

# 2. Deploy to AWS (guided interactive setup)
sam deploy --guided
```

Once deployed, copy the `ApiUrl` output into `frontend/.env.local` as `VITE_API_URL`.

---

## ⚙️ Environment Configuration

AerFlow uses two configuration files to keep client and backend secrets isolated:

### 1. Root `.env` (Backend & Cloud Tools)

| Variable | Description | Where to Obtain |
| :--- | :--- | :--- |
| `ApiToken` | Shared API token validated on incoming requests (`x-api-token`). | Generate any random 32-character string. |
| `TomTomKey` | API Key for TomTom Traffic Flow and Vector Tiles. | Free tier at [TomTom Developer Portal](https://developer.tomtom.com/). |
| `AWS_ACCESS_KEY_ID` | AWS IAM Access Key for S3 storage and Lambda deployment. | AWS Console > IAM > Users > Security Credentials. |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM Secret Access Key. | Created alongside the Access Key ID. |
| `GROQ_API_KEY` | API Key for ultra-low latency LLM inference. | Free tier at [Groq Cloud Console](https://console.groq.com/). |

### 2. Frontend `.env.local` (`frontend/.env.local`)

| Variable | Description | Default / Format |
| :--- | :--- | :--- |
| `VITE_API_URL` | Deployed AWS API Gateway endpoint URL. | `https://<api-id>.execute-api.<region>.amazonaws.com` |
| `VITE_API_TOKEN` | Token sent in `x-api-token` header. | Matches `ApiToken` from root `.env`. |

---

## 🔬 Scientific Validation & Physics Model

AerFlow is built on peer-reviewed atmospheric dispersion principles:
- **Vehicle Emission Modeling:** Fleet emission profiles based on ARAI (Automotive Research Association of India) urban vehicle mix standards.
- **Atmospheric Stability Classification:** Pasquill-Gifford stability parameters dynamically calculated using solar elevation and Open-Meteo wind velocities.
- **Zero Hallucination Guarantee:** The AI Agent is strictly bound to a closed-world candidate set—it can only stage road segments that physically exist in the active geographic viewport.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for details.

---

<div align="center">
  <sub>Built with ❤️ for cleaner, more breathable cities.</sub>
</div>
