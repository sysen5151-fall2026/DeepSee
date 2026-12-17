# DeepSee local demo v2.1

A self contained, offline demo of the DeepSee clinician workflow that follows the current
Innoslate model: first level functions F.1 to F.6 on subsystems P.1 to P.6, and F.3 Perform
Clinical Analysis decomposed into F.3.1 to F.3.4 on components P.3.1 to P.3.4.

No install, no internet, no backend. Synthetic data only; do not enter real patient information.
Prototype, not a medical device.

## Run it

**Mac:** double click `index.html`, or in Terminal:

```bash
cd ~/Downloads/deepsee-local-demo
open index.html
```

Optional local server (same behavior): `python3 -m http.server 8000 --bind 127.0.0.1`, then open
http://localhost:8000.

**Windows:** double click `index.html`, or in PowerShell `start .\index.html`.

Use Chrome, Edge or Safari at about 1280×720 or larger.

## What the demo shows

| Screen | Model element | Requirements |
| --- | --- | --- |
| Sign in with a demo role | F.0.1 Authenticate Users and Enforce Access Permissions, access matrix (C.2) | SR12 |
| Workspace step 1 | F.1 Collect Case Information, P.1 Case Intake Subsystem (I.1, I.2 → IO.4) | SR6 |
| Workspace step 2 | F.2 Review and Confirm Inputs, P.2 Input Validation Subsystem (→ IO.5) | SR6 |
| Workspace step 3 | F.3 Perform Clinical Analysis, P.3, running F.3.1, F.3.2, F.3.3, F.3.4 live | SR1, SR2, SR13 |
| Workspace step 4 | F.4 Present Explainable Clinical Results, P.4 (IO.8, IO.9) | SR1, SR6, SR16 |
| Workspace step 5 | F.5 Record Clinician Decision, P.5 (IO.14) | SR5 |
| Workspace step 6, Records | F.6 Manage Review Records, P.6 (IO.16 Save Confirmation, O.3 audit) | SR18 |
| Reports | F.6.3 Generate Operational Performance Report (O.4) | SR10, SR2 |
| Model | First and second level tables, SR table, Figures 1 to 3 | All |
| Peer review | Proposed cross hospital peer review: check a DeepSee result from another hospital against the X-ray, earn credits, spend them on reviews of your own cases. Not yet in the Innoslate model | SR5, SR16; SR11 needs a team decision |
| As built | The seven OpsCon elements from the Innoslate Asset Diagram for the Universe context, where each lives in the repository, and its status (working, partial, not yet built), plus what changed from the concept and what is left | Lab 13 |

The **Model trace** button in the top bar shows or hides the F, P, IO and SR chips on every screen.

### The four cases

| Case | Story | What F.3 does |
| --- | --- | --- |
| A, SYN-1001 | 67 M, fever and cough, right lower zone opacity | Classifier 0.91 → Pneumonia 0.95 ranks first, region marked |
| B, SYN-1002 | 34 F, fever, headache, loss of smell, clear film | Classifier 0.12 → COVID-19 0.95 ranks first from patient context |
| C, SYN-1003 | 45 F, mild cough, normal vitals, clear film | Normal 0.98 ranks first |
| D, SYN-1004 | 72 M, rotated and underexposed bedside film | F.3.1 rejects the image under C.3 → F.3.3 Unavailable → IO.12 |

The **Demo control** on step 3 also forces a classifier failure or a timeout (the clock runs
20 times faster, so 60 simulated seconds take 3 real seconds). Both end in F.3.3 Unavailable and the
SR13 notice, never in a made up result.

### Roles (access matrix)

| User | Role | Cases and analysis | Finalize | Reports | Peer review |
| --- | --- | --- | --- | --- | --- |
| Dr. Alex Rivera | Clinician | Yes | Yes | Yes | Yes |
| Sam Chen | Resident observer | Yes | No, saves as pending | No | No |
| Jordan Lee | Hospital leadership | No | No | Yes, counts only | No |

## Peer review network (new in v2.1, proposed)

Doctors at other hospitals check whether a DeepSee result matches the X-ray. The idea is to give a
small hospital a second pair of eyes on a hard case.

**What a reviewer sees:** the X-ray, the DeepSee ranked result with its severity, one line saying
whether the image itself supports the result, and the region DeepSee marked. Nothing else. Patient
name, patient ID, exam ID, age, sex, vitals, symptoms, the clinical indication, the sending hospital
and the clinician's own interpretation are withheld. Each shared case gets a new random code.

**Credits:**

* Each review you give earns 1 credit.
* Each reviewer you request for your own case costs 1 credit, up to 3 reviewers per case.
* Everyone starts with 0 credits, so you give a review before you can ask for one.

**How to show it:**

1. Sign in as Dr. Alex Rivera, finish and save a case in the workspace (case B is the best one).
2. On the saved step select **Request peer review**. The page shows what reviewers will see and
   what stays in the hospital. With 0 credits the share button is off.
3. Select **Review a case to earn one**. Review two of the four cases from other hospitals
   (Agree, Disagree or Cannot tell, with an optional comment).
4. Open **My shared cases**, pick the number of reviewers, tick the confirmation and share.
5. Select **Demo control: simulate the replies**. The replies show the verdict of each reviewer.
6. **Credits** shows the balance and the history. Records, the audit trail and Reports show the
   peer review events as counts and outcomes.

| Case from another hospital | DeepSee result | What the film shows |
| --- | --- | --- |
| PEER-7F3K | Pneumonia 0.93, region marked | Left lower zone opacity. The result fits. |
| PEER-2M9Q | COVID-19 0.95 from patient context, classifier 0.10 | Clear lungs. The image does not support the result. |
| PEER-5H8D | Normal 0.71, classifier 0.31 | A faint right upper zone opacity the classifier missed. |
| PEER-9T4C | Normal 0.92 | Clear lungs. The result fits. |

**What is simulated:** the other hospitals, their four cases and their replies are scripted, and
the replies to your case follow a simple rule (does the image support what DeepSee ranked first).
No request leaves the browser.

**Open questions for the team before this is built:**

* **SR11 Patient Data Containment.** A real network sends an image outside the hospital. The image
  would be de-identified, but SR11 does not allow it today, so the requirement needs a decision.
* **De-identification.** A real film can carry a burned in name, date or accession number, and
  DICOM headers hold identifiers. The demo only asks the clinician to confirm the image is clean.
* **Model.** The feature needs a new external element (peer reviewers at other hospitals), a new
  function and new risks in Innoslate. The demo labels it as proposed.

## Real versus simulated

* **Same logic as the product:** F.3.2 is a line by line port of
  `backend/core/imaging_service/knowledge_base.py`; ranking and severity follow `views.py`; the
  0.5 threshold and the model name come from `model_predict.py`.
* **Simulated:** F.3.1 uses a classifier score prepared with each synthetic image (no neural network
  runs in the page). X-rays are schematic drawings. Times are simulated. Users, records and audit
  events are stored in this browser only (local storage) and can be cleared from Records.
* **Not connected:** medical references and citations.

## Finding from the port (open item)

With several symptoms present, the knowledge layer multiplies likelihood ratios without
normalizing, so both Pneumonia and COVID-19 reach the 0.95 cap and the ranking ties. Example: case
B with cough and heart rate 96 added gives Pneumonia 0.95 and COVID-19 0.95. The demo cases avoid the
tie; the knowledge layer needs normalization before SR3 and SR4 can be evaluated.

## Files

| Path | Contents |
| --- | --- |
| `index.html` | All screens |
| `css/styles.css`, `css/v2.css` | Styles (system fonts, no external assets) |
| `js/data.js` | Model IDs, access matrix, synthetic cases and images |
| `js/engine.js` | F.3.1 to F.3.4 and the knowledge layer port |
| `js/store.js` | F.6 review records and audit trail, plus peer review credits, reviews given and cases shared |
| `js/app.js` | Screens and workflow |
| `assets/` | Logo, synthetic X-rays (including the four `peer-*.png` films), Figures 1 to 3 |
| `tools/` | Scripts that draw the synthetic X-rays. Not needed to run the demo |
| `fallback-screenshots/` | Screens from the tested build |
| `PRESENTER-SCRIPT.md` | Five minute Lab 13 demo: repository and run, OpsCon to as built, what is left |
| `PRESENTER-SCRIPT-milestone2.md` | 2:45 product segment for Milestone 2 |

## Tested

Automated browser test for v2.1 (Chromium, Playwright), served over localhost and opened from disk:
38 checks, no console errors, no network requests leaving the machine. It covers the peer review
flow end to end (credits earned and spent, the share preview, the reviewer view with no
identifiers, simulated replies, the credit history, access by role, state after a reload) together
with a full workspace run to a saved record, the unavailable path, records, the audit trail,
reports, the model view and the as built view. The 19 checks of the earlier build (all four cases,
the failure and timeout paths, validation, finalize rules for each role, export) were run on v2.0.
