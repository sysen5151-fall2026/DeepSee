<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/deepsee-banner-dark.svg">
    <img alt="DeepSee: on-premise AI clinical decision support for the diagnoses that get missed" src="docs/brand/deepsee-banner.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/sysen5151-fall2026/DeepSee/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/sysen5151-fall2026/DeepSee/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/sysen5151-fall2026/DeepSee/actions/workflows/integration.yml"><img alt="Integrated build" src="https://github.com/sysen5151-fall2026/DeepSee/actions/workflows/integration.yml/badge.svg"></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15.3-0d766e">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-0d766e">
  <img alt="Django 5.2" src="https://img.shields.io/badge/Django-5.2-0d766e">
  <img alt="TensorFlow 2.19" src="https://img.shields.io/badge/TensorFlow-2.19-0d766e">
  <img alt="Status: prototype" src="https://img.shields.io/badge/status-prototype-e6a33d">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-15383f"></a>
</p>

<p align="center">
  <a href="#quick-start-demo-mode-no-backend">Quick start</a> ·
  <a href="#connected-mode-local-inference-service">Reproducible build</a> ·
  <a href="#the-clinician-workflow">Workflow</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#model">Model</a> ·
  <a href="#verification">Verification</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

## Operational Concept

Source: the team's Innoslate model (DeepSee project), [Asset Diagram for the Universe context](https://cloud.innoslate.com/cornell/p/758/diagrams/asset/199263),
retrieved 18 Nov 2026. The model defines the operational concept through this diagram and the
descriptions of its elements and interfaces. Those descriptions are copied below without
rewording. The model holds no separate narrative paragraph.

> **X.C.1 DeepSee Operational Environment.** The operational environment (context) in which
> DeepSee is used: the people, data sources, network and workstation resources that interact
> with DeepSee but are outside its boundary.

```mermaid
flowchart LR
  CDS["X.C.1.3<br/>Clinical Data Source"]:::partial
  CL["X.C.1.1<br/>Clinician"]:::working
  NET["X.C.1.2<br/>Hospital IT / Local Network"]:::partial
  DEV["X.C.1.5<br/>Development and Maintenance Team"]:::partial
  PRIV["X.C.1.6<br/>Authorized Privacy and Compliance Reviewers"]:::notbuilt
  LEAD["X.C.1.7<br/>Authorized Hospital Leadership"]:::notbuilt
  C0["C.0<br/>DeepSee Clinical Decision Support System"]:::working
  CDS -- "Clinical Data Input" --> C0
  CDS -- "Case Image and Context Retrieval" --- CL
  CL -- "Clinical Review Interaction" --- C0
  NET -- "On-Premise Network Interface" --- C0
  DEV -- "Model and Rule Updates" --- C0
  C0 -- "Authorized Review and Audit Access" --> PRIV
  C0 -- "Operational Performance Reporting" --> LEAD
  classDef working fill:#7ED321,stroke:#3d6b0f,color:#10240a
  classDef partial fill:#F8E71C,stroke:#8a7f00,color:#2b2700
  classDef notbuilt fill:#F28B82,stroke:#9c3b33,color:#3a0d09
```

Green is working, yellow is partial, red is not yet built. The same colors are set on the
diagram in Innoslate.

### OpsCon to as built

Status on 18 Nov 2026. Interface descriptions in the second column are the model's own text.

| OpsCon element | Interface in the model | Where it lives in this repository | Status |
| --- | --- | --- | --- |
| C.0 DeepSee Clinical Decision Support System | The system itself | `frontend/` (clinician workspace), `backend/core/` (local analysis service, Chest X-ray CNN, knowledge layer) | **Working.** The primary use case UC.1 is implemented end to end. P.4 to P.6 are partial: the overlay is drawn in the browser, the decision has no authorization check, and review records stay in the browser. |
| X.C.1.1 Clinician | **Clinical Review Interaction.** "In: credentials, case selection, confirmed inputs, review decision and note. Out: case summary, pneumonia finding (suspected or not suspected) with model score and evidence, context indicators labelled as not image findings, analysis unavailable notice, save confirmation, exported case PDF." | `frontend/app/`, `frontend/components/ui/`, `backend/core/auth_service/` | **Working** |
| X.C.1.3 Clinical Data Source | **Clinical Data Input.** "One frontal chest radiograph (PNG or JPEG) and the available patient context, supplied for the selected case. Nothing is written back." **Case Image and Context Retrieval.** "The clinician obtains the frontal chest radiograph and available patient context from the clinical data source before supplying them to DeepSee." | `frontend/components/ui/ImageUploader.tsx`, samples in `frontend/assets/x-ray-images/` | **Partial.** The clinician selects an image file on the workstation and types the patient context. No PACS or EHR connection. |
| X.C.1.2 Hospital IT / Local Network | **On-Premise Network Interface.** "Represents the hospital-managed local network infrastructure supporting the DeepSee deployment. Clinical data exchanges are modeled separately through the clinical data and clinician interaction conduits. Case data remains within the hospital network." | `docs/adr/0001-initial-toolchain.md`, `frontend/.env.example`, `backend/.env.example` | **Partial.** Frontend and backend run on one local machine and no public AI endpoint is called. No hospital network deployment and no egress test. |
| X.C.1.5 Development and Maintenance Team | **Model and Rule Updates.** "Versioned model files, knowledge rules and software releases delivered to the local deployment; verification evidence returned." | `.github/workflows/`, `tests/`, `backend/core/imaging_service/model/`, `backend/core/imaging_service/knowledge_base.py` | **Partial.** CI and 25 requirement tests run on every push; the model is versioned as `cnn-pneumonia-v1`. No update, rollback or revalidation procedure. |
| X.C.1.6 Authorized Privacy and Compliance Reviewers | **Authorized Review and Audit Access.** "Provides O.3 Review / Audit Records from C.0 DeepSee to authorized privacy and compliance personnel under applicable access and data protection policies." | None. Saved reviews stay in the clinician's browser (`frontend/utils/caseHistory.ts`). | **Not yet built** |
| X.C.1.7 Authorized Hospital Leadership | **Operational Performance Reporting.** "Provides O.4 Performance Reports from C.0 DeepSee to authorized hospital leadership for operational review." | None | **Not yet built** |

Requirement level status is in [SPEC.md](SPEC.md). Function to module to test traceability is in
[docs/traceability.md](docs/traceability.md).

## Prototype overview

DeepSee puts a ranked, explainable differential beside the clinician at the moment of review. It runs inside the care setting's own network, keeps protected health information local, and leaves every decision with a person.

This repository holds the SYSEN 5151 (Fall 2026) course prototype: a clinician workspace built with Next.js and a local inference service built with Django and TensorFlow. It builds on an open-source [chest X-ray CDSS project](docs/ORIGINAL_CDSS_README.md), credited under [License](#license), and adds the DeepSee clinical hierarchy, privacy signalling, decision capture, and local case history.

> **Disclaimer.** DeepSee is an educational prototype. It is not a medical device and has not been clinically validated. All outputs must be reviewed by qualified healthcare professionals alongside clinical findings and other diagnostic tests.

## Quick start (demo mode, no backend)

```bash
git clone https://github.com/sysen5151-fall2026/DeepSee.git
cd DeepSee/frontend
npm install
npm run dev
```

Open http://localhost:3000, sign in with any username and password, and run a review. Demo mode runs a mock model in the browser and makes no network calls. Sample chest X-rays are in `frontend/assets/x-ray-images/`.

Demo mode is a stub for looking at the screens. The integrated build with the real CNN, and the steps to reproduce it on a clean machine, are under [Connected mode](#connected-mode-local-inference-service).

## The clinician workflow

Every screen below is captured from the demo-mode prototype by the end-to-end smoke test (`frontend/e2e/smoke.js`).

<table>
  <tr>
    <td width="42%" valign="top">
      <h3>1 · Sign in to a local workspace</h3>
      <p>Authentication happens against the on-premise service, never a public identity provider. The header always states the current mode: <b>Demo mode · mock model</b> or <b>Local processing</b>.</p>
    </td>
    <td width="58%"><img src="docs/screenshots/login.png" alt="Clinician sign-in with demo-mode notice" width="100%"></td>
  </tr>
  <tr>
    <td valign="top">
      <h3>2 · Bring the case together</h3>
      <p>A three-step rail guides the review: frontal chest X-ray, then patient context (birthdate, sex, temperature, blood pressure, heart rate, cough, headache, smell/taste), then a confirmation view before inference. The image stays on the workstation.</p>
    </td>
    <td>
      <img src="docs/screenshots/analyze-imaging.png" alt="Imaging upload step" width="100%">
      <img src="docs/screenshots/analyze-context.png" alt="Patient context step" width="100%">
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>3 · Review before analysis</h3>
      <p>Inputs are summarised side by side with the image so the clinician confirms what the model will see. Nothing runs until <b>Run clinical analysis</b> is pressed.</p>
    </td>
    <td><img src="docs/screenshots/analyze-review.png" alt="Review inputs before running analysis" width="100%"></td>
  </tr>
</table>

### 4 · Case interpretation

The result screen follows clinical hierarchy: a plain-language summary, the ranked differential with model confidence, an attention overlay on the image, an evidence trail that separates model output from clinical input and rule-based refinement, next-step prompts, and a **clinician decision** panel. The citation layer is labelled *not connected* rather than fabricated.

<p align="center"><img src="docs/screenshots/result-decision.png" alt="Case interpretation with ranked differential, attention overlay, evidence trail and a recorded clinician decision" width="100%"></p>

<table>
  <tr>
    <td width="42%" valign="top">
      <h3>5 · Record the decision, export, reopen</h3>
      <p>Accept, reject, or mark the leading suggestion indeterminate, add a note, and export a PDF that carries the decision and the decision-support disclaimer. Reviews are kept in the browser on the clinician's workstation under <b>Recent reviews</b> and can be reopened with their decision intact.</p>
    </td>
    <td width="58%"><img src="docs/screenshots/cases.png" alt="Recent reviews saved on this workstation" width="100%"></td>
  </tr>
  <tr>
    <td valign="top">
      <h3>Transparency pages</h3>
      <p><b>System information</b> states what DeepSee does and does not do, the architecture, a model card, and a status table for every capability. <b>Support</b> offers session diagnostics with no patient data and a one-click way to clear local reviews on a shared workstation.</p>
    </td>
    <td>
      <a href="docs/screenshots/about.png"><img src="docs/screenshots/about.png" alt="System information page" width="49%"></a>
      <a href="docs/screenshots/support.png"><img src="docs/screenshots/support.png" alt="Support page" width="49%"></a>
    </td>
  </tr>
</table>

## Connected mode (local inference service)

This is the integrated build: the clinician workspace, the REST API, the Chest X-ray CNN and
the knowledge layer running together on one machine. It is the build the demonstration uses.
Nothing here needs an API key, an account with an outside service, or a network connection
after the dependencies are installed.

### What you need

| | Version | Check |
| --- | --- | --- |
| Git | any recent | `git --version` |
| Python | 3.10, 3.11 or 3.12 (TensorFlow 2.19 does not install on 3.13) | `python --version` |
| Node.js | 20 | `node --version` |
| Disk | roughly 3 GB for the Python and Node packages | |

### Pinned versions

Every dependency is pinned. Python packages are pinned by exact version in
`backend/core/requirements.txt`. Node packages are pinned by `frontend/package-lock.json`,
which `npm ci` installs exactly; use `npm ci`, not `npm install`, so the lock file is obeyed.

| Part | Package | Version |
| --- | --- | --- |
| Analysis service | Django | 5.2 |
| | djangorestframework | 3.16.0 |
| | djangorestframework-simplejwt | 5.5.0 |
| | django-cors-headers | 4.7.0 |
| | tensorflow | 2.19.0 |
| | numpy | 1.26.4 |
| | Pillow | 11.2.1 |
| Clinician workspace | next | 15.3.1 |
| | react, react-dom | 19.1.0 |
| | typescript | 5.8.3 |
| | tailwindcss | 3.4.17 |
| Test browser | playwright | 1.63.0 |

### Build and run on a machine that has never seen the project

Terminal 1, the analysis service:

```bash
git clone https://github.com/sysen5151-fall2026/DeepSee.git
cd DeepSee/backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
python -m pip install -r core/requirements.txt
cd core
python manage.py migrate --noinput
python manage.py runserver 127.0.0.1:8000 --noreload
```

Terminal 2, the clinician workspace:

```bash
cd DeepSee/frontend
npm ci
NEXT_PUBLIC_DEPLOYMENT_PROFILE=workstation-local NEXT_PUBLIC_API_URL=http://localhost:8000 npm run build
npm run start -- --port 3000
```

On Windows PowerShell set the two variables first with `$env:NEXT_PUBLIC_DEPLOYMENT_PROFILE="workstation-local"`
and `$env:NEXT_PUBLIC_API_URL="http://localhost:8000"`, then run `npm run build`. The two values are
read at build time, so rebuild after changing them. Leave both unset for the browser only demo.

Open **http://localhost:3000** (not `127.0.0.1:3000`: the service accepts requests from the
`localhost` origin only). The header must read **Local processing**. If it reads
**Demo mode · mock model**, the two variables were not set when the workspace was built.

### Data: how it is initialized, and the sample

* **Data store.** `python manage.py migrate` creates an empty SQLite database at
  `backend/core/db.sqlite3`. There is no seed file and none is needed: the only stored data is
  clinician accounts. Create one account on the **Register** page.
* **Sample films.** Four chest X-ray films are in `frontend/assets/x-ray-images/`. They are
  research images, not patient records from a care setting; the file names follow the public
  NIH ChestX-ray14 set, whose README is in `docs/`.
* **Patient context.** Typed into the workspace. Two contexts used by the checks and the
  demonstration are written out in [docs/demo-script.md](docs/demo-script.md).
* **Saved reviews.** Kept in the browser on the workstation (see the stub table below). Clear
  them from the **Support** page.

No film in the sample set is read as positive by the image model (see the run record). A
positive image result cannot be demonstrated from repository data alone.

### Model

`backend/core/imaging_service/model/pneumonia_model.keras` (10 MB), version label
`cnn-pneumonia-v1`. It is in the repository, so nothing is downloaded. The service loads it
once when it starts; the first analysis after a start takes a little longer than the rest.
The knowledge layer is `backend/core/imaging_service/knowledge_base.py`. No language model
and no hosted model is called.

### Check the build

With both terminals running, from `frontend/`:

```bash
npx playwright install chromium     # once
node e2e/integrated-uc1.cjs
```

This runs the primary use case UC.1 in a real browser against the real service and checks the
REST API and front end interfaces. It prints one line per check, writes
`integration-evidence/interface-verification.md` with the expected and observed value of every
check, and saves screenshots beside it. It creates two disposable accounts in the local
database. Then stop the service (Ctrl+C in terminal 1) and run the absence check:

```bash
PHASE=backend-down node e2e/integrated-uc1.cjs
```

The Chapter 11 checks of the workstation profile still apply. The profile accepts only a
loopback API origin and rejects HTTP redirects. On a disposable local test database, from
`frontend/`:

```bash
node --test tests/deployment-config.test.cjs
node e2e/workstation-api.cjs
```

The second check creates a synthetic account and sends repository fixture images to the
running loopback service. It measures API round trips, not browser display time.

### Clean machine run

The workflow [`.github/workflows/integration.yml`](.github/workflows/integration.yml) performs
exactly the steps above on a new GitHub hosted machine for every pull request and every push to
`main`, and publishes the record in the job summary and as the `integration-evidence`
artifact. The run that verified this build is recorded in
[docs/interface-verification.md](docs/interface-verification.md).

### What is real and what is a stub in this build

The primary use case UC.1 runs end to end on real parts. Secondary use cases that are stubbed
or not built are listed here and marked in the Innoslate model.

| Use case or capability | Model element | In this build | Status |
| --- | --- | --- | --- |
| UC.1 Clinician Reviews a Chest X-ray Case | F.1 to F.6 | Workspace, REST API, CNN and knowledge layer, on real parts. Three parts inside it are stubs, listed in the next three rows. | **Real** |
| Decision record and review record (UC.1.17, UC.1.18) | F.5, F.6 | Kept in browser storage on the workstation (`deepsee.cases.v1`). Not sent to the service, no authorization check, lost if the browser data is cleared. | **Stub** |
| Overlay on the film | F.4 | A brightness map drawn in the browser. It does not come from the model. The screen says so. | **Stub** |
| Biomedical references in the explanation | F.3.4, knowledge source | Shown as "Not connected". No citation is returned. | **Not built** |
| UC.5 Authenticate User | F.0.1 | Real accounts and tokens from the service. No roles, and no token renewal route: the clinician signs in again after 12 hours. | **Real, partial** |
| UC.6 Handle Analysis Unavailable | F.3.3, IO.12 | Real. The service returns the notice and the workspace shows it with no result. | **Real** |
| UC.2 Reopen or Export a Saved Review | F.6 | Works from browser storage only; the PDF is made in the browser. No server record. | **Stub** |
| UC.3 Administer Local Deployment and Access | F.0 | No product route. The Django admin page covers part of it. | **Not built** |
| UC.4 Update and Revalidate Model and Knowledge Rules | F.0 | No update, rollback or revalidation procedure. | **Not built** |
| Case intake from the clinical data source | X.C.1.3 | The clinician picks an image file and types the context. No PACS or EHR connection. | **Stub** |
| Audit records and reviewer access (SR18) | X.C.1.6 | None. | **Not built** |
| Operational performance report (SR10) | X.C.1.7 | None. | **Not built** |
| Demo mode | none | A mock model in the browser, used only when the workspace is built without the two variables above. It is not part of the integrated build, and connected mode never falls back to it. | **Stub, separate** |

Endpoint details: [backend/README.md](backend/README.md). Interface contract:
[contracts/api-v1.yaml](contracts/api-v1.yaml).

## Architecture

```mermaid
flowchart LR
  subgraph Workstation["Clinician workstation"]
    UI["Clinician workspace<br/>Next.js 15 · React 19"]
    LS[("Local case history<br/>browser storage")]
    UI --- LS
  end
  subgraph Network["Hospital network (on-premise)"]
    API["Local inference service<br/>Django REST · JWT"]
    CNN["Chest X-ray CNN<br/>TensorFlow"]
    KB["Knowledge base<br/>Bayesian rules · ontology (planned)"]
    API --> CNN
    API --> KB
  end
  UI -- "image + vitals (LAN only)" --> API
  API -- "ranked differential" --> UI
  X["Public AI endpoints"]:::blocked
  UI -. "never" .-> X
  classDef blocked fill:#fff5f4,stroke:#c0625d,color:#a1443f,stroke-dasharray: 4 3
```

| Layer | Stack | Responsibility |
| --- | --- | --- |
| Clinician workspace | Next.js 15, React 19, TypeScript, Tailwind | Guided review flow, evidence trail, decision capture, PDF export, local history |
| Local inference service | Django 5.2, DRF, SimpleJWT, TensorFlow 2.19 | Authentication, CNN inference, knowledge-base refinement, ranked differential |
| Knowledge layer | Bayesian priors and likelihoods | Updates pneumonia and COVID-19 probabilities from vitals, symptoms, age, sex |

## Repository layout

```
README.md              Operational concept from the model, as built status, prototype overview
SPEC.md                Stakeholder requirements SR1 to SR18 with status, data and response contracts

frontend/              Next.js clinician workspace (see frontend/README.md)
backend/               Django analysis service and CNN model (see backend/README.md)
  core/imaging_service/clinical_analysis/   F.3 Perform Clinical Analysis, one module per function F.3.1 to F.3.4
tests/                 Requirement tests, named by requirement ID (pytest)
contracts/api-v1.yaml  Interface contract (OpenAPI) for F.3 and its internal flows

clinician_interface/   Boundary anchor: Clinician
imaging_source/        Boundary anchor: chest X-ray image source
workstation_store/     Boundary anchor: clinician workstation store (retired in the model)
knowledge_source/      Boundary anchor: biomedical knowledge source (not connected)

docs/
    traceability.md    Function to module to requirement to test
    requirements-f3.md Requirement flow down for F.3
    route-table.md     Product entry points mapped to use case steps
    demo-script.md     Five minute demonstration script for the primary use case
    interface-verification.md  REST API and front end interface checks, clean machine run record, integration defects
    context.md         External-system boundary inventory (September context, see divergence)
    ch10/              Modeling and simulation data: Innoslate results, replica script, measured timings
    environment.md     Toolchain record
    prompt-log.md      AI-assisted work provenance
    adr/0001-initial-toolchain.md
    brand/, screenshots/, UI_DESIGN_NOTES.md, original project report, dataset README
.github/workflows/     ci.yml (frontend typecheck and build, backend syntax check), tests.yml (requirement tests),
                       integration.yml (clean machine build, UC.1 end to end, interface checks)
```

The four boundary directories are named for elements in the Innoslate model
rather than for the technology behind them, per Lab Manual §1.4.2. They contain
documentation only; each one points at the code that implements that boundary
today. See the mapping table at the end of [docs/context.md](docs/context.md).

## Model

The current image model is the five-block CNN from the original project, trained on the Kaggle chest X-ray pneumonia dataset (about 5,000 images) with a reported accuracy of 89.9%. It is a binary pneumonia classifier with no localisation output. A multi-finding model on NIH ChestX-ray14 labels is the planned replacement; the dataset README is in `docs/`.

Model confidence is a property of the classifier, not the probability that a patient has the disease. The interface says so wherever a number appears.

## Verification

| Check | Command | Status |
| --- | --- | --- |
| Type check | `cd frontend && npm run typecheck` | Passes |
| Production build | `cd frontend && npm run build` | Passes, 12 routes |
| End-to-end smoke test (demo flow) | `cd frontend && npm run start` then `npm run e2e` | 21 checks pass |
| Backend syntax | `python -m compileall backend/core` | Passes |
| Requirement tests (F.3) | `python -m pytest tests -v` | 25 tests pass |
| Integrated build: UC.1 end to end, REST API and front end interfaces | `cd frontend && node e2e/integrated-uc1.cjs` with the service and the workspace running | 37 required checks pass, 5 findings recorded ([record](docs/interface-verification.md)) |

The smoke test drives a real browser (installed Edge by default; see `frontend/e2e/smoke.js`) through sign-in, upload, patient context, analysis, decision capture, local history, reopening a case, and sign-out. CI runs the type check, build, backend syntax check, and requirement tests on every push.

The smoke test runs in demo mode against the mock model. The integrated build check runs the same use case against the real service and CNN, on a new machine for every pull request (`.github/workflows/integration.yml`).

## Model and product divergence

The Innoslate model is the specification and the product follows it. Where the
two currently differ, the difference is recorded here rather than resolved by
quietly editing one to match the other.

The runnable prototype implements a **narrower** diagnostic path than the DeepSee
architecture describes. What runs today is chest X-ray analysis by a binary
pneumonia classifier, refined by an in-product Bayesian table over vitals and
symptoms. The broader architecture (ontology-linked evidence retrieval with
source citations, and multi-finding classification) is named on the context
diagram as planned and is listed under [Roadmap](#roadmap). It is not
implemented, and the interface labels it *not connected* rather than fabricating
citations.

A second, deliberate divergence: §1.4.2 asks for one top-level directory per
boundary element. The boundary directories exist and carry that naming, but the
working code stays in `frontend/` and `backend/`, which are named for technology.
Moving it would break CI, every documented command and every import, for no
traceability that the mapping table in [docs/context.md](docs/context.md) does
not already provide. Recorded as assumption 4 in
[docs/prompt-log.md](docs/prompt-log.md).

A third divergence, found on 18 Nov 2026: the context in the model was revised after this
repository's boundary documents were written. The model retired the clinician workstation store
as an external element (saved reviews are now inside the system) and added three elements: the
development and maintenance team, privacy and compliance reviewers, and hospital leadership.
[docs/context.md](docs/context.md) and the four boundary directories still describe the
September context. The table under [Operational Concept](#operational-concept) follows the
current model; the older documents are due for update in the integration work.

## Roadmap

- Ontology-linked evidence retrieval with source citations in the result payload
- Multi-finding classifier (NIH ChestX-ray14) with Grad-CAM attention maps from the model itself
- Server-side case records with audit trail, replacing browser-only history
- DICOM ingestion and PACS integration
- Audit records and reviewer access for privacy and compliance staff (SR18)
- Operational performance report for hospital leadership (SR10)
- Clinical validation study design

## Brand

<p>
  <img src="docs/brand/deepsee-mark.svg" alt="DeepSee mark" width="72" align="left" hspace="12">
  The mark is a vital-sign trace inside a lens on deep teal: <em>seeing the signal</em>. Assets live in <code>docs/brand/</code>: <code>deepsee-mark.svg</code> and <code>deepsee-mark.png</code> (icon), <code>deepsee-logo.svg</code> and <code>deepsee-logo-dark.svg</code> (horizontal lockup), <code>deepsee-banner.svg</code> and <code>deepsee-banner-dark.svg</code> (README header). Colours: teal <code>#0d766e</code>, ink <code>#15363d</code>, surface <code>#f5f8f7</code>, priority amber <code>#e6a33d</code>.
</p>
<br clear="left">

## Design principles

See [docs/UI_DESIGN_NOTES.md](docs/UI_DESIGN_NOTES.md). In short: clinical hierarchy over marketing UI, human-in-the-loop made explicit, privacy made visible, calm medical visual system, and explainability without fabrication.

## License

MIT. See [LICENSE](LICENSE). The original CDSS chest X-ray project is by Mahmoud Mansy and team (Cairo University, Faculty of Engineering).
