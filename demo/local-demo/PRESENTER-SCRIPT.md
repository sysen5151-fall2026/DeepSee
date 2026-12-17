# Lab 13 product demo: from OpsCon to as built (5 minutes)

Progress check on Wed 18 Nov. Not graded, no slides. Three parts: repository and run (about 2 min),
OpsCon to as built (about 2 min), what is left (about 1 min).

**Before your turn**

1. Open `index.html`, sign in as **Dr. Alex Rivera**, leave Model trace on, and open Records →
   **Clear all** so the run starts empty.
2. Open three browser tabs next to the demo: the GitHub repository with the README showing, the
   Innoslate Asset Diagram for the Universe context (the colored one), and the repository's Issues tab.
3. Keep terminals and any `.env` file off screen.

| Time | Click | Say |
| --- | --- | --- |
| 0:00 | GitHub tab: README top, then **Repository layout** | "This is our repository. The README opens with the operational concept copied from our Innoslate model. `frontend/` is the clinician workspace, `backend/core/` is the analysis service, F.3 has one module per function, and the tests are named by requirement ID." |
| 0:35 | Demo tab: Workspace, pick **Case A**, **Continue**, **Confirm inputs** | "One scenario from our OpsCon: a clinician reviews a chest X-ray case. The case comes from the clinical data source and the clinician confirms the inputs." |
| 0:55 | **Run analysis** (Normal run), point at each row | "F.3 runs its four functions in order: the CNN score, the knowledge layer ranking, the availability check against the 60 second limit, and the explanation." |
| 1:20 | **View results (F.4)**, **Record decision**, Accept, **Finalize**, **Save** | "The result comes with its explanation and the notice that the clinician stays responsible. The clinician decides, and saving returns the confirmation." |
| 1:50 | Stay on the saved step | "To be clear about what is real: in this offline build the classifier score is prepared with the image. The knowledge layer is the same logic as `knowledge_base.py` in the repository, and the real CNN is in `backend/core/imaging_service/model`." |
| 2:00 | Innoslate tab: the colored asset diagram | "This is our OpsCon. Green is working: DeepSee itself and the clinician interaction. Yellow is partial: the data source is a file upload with no PACS, the network is one local machine, and the maintenance team has CI and tests but no update procedure. Red is not yet built: audit access for privacy reviewers and the report for hospital leadership." |
| 2:50 | Demo tab: **As built** | "Same seven elements, with where each one lives in the repository. The last column is what this offline demo does instead: the audit trail and the report exist here only as simulations in the browser." |
| 3:30 | Point at **One thing that changed from the concept** | "One change from our concept: the model retired the clinician workstation store and moved saved reviews inside the system. The code still keeps them in browser storage, so that change is modeled and not yet built." |
| 4:00 | Issues tab (or the **What is left** card) | "What is left is tracked as six issues: audit records, the performance report, PACS intake, the model update procedure, a real local network deployment, and bringing our context documents in line with the model. These feed the integrated build due 7 December." |
| 4:50 | Close | "Working today: the workflow and the analysis logic. Next: the red and yellow elements." |

**If asked "is the CNN real?"** "In this offline demo the classifier score comes with the synthetic
image. In the repository, F.3.1 runs the Keras model in `backend/core/imaging_service/model`, and
connected mode needs the backend running."

**If asked how one part is implemented** (every member should have one answer ready): F.3.3 is one
function, `evaluate_analysis_availability`, that takes the analysis status and the 60 second
criterion and returns either Available or the unavailable notice; it has its own requirement tests.

**Extra if time allows:** Case D shows the Unavailable branch; Demo control → "No result within 60 s"
shows the timeout in 3 seconds.

**Fallback:** open `fallback-screenshots/` in order 02, 04, 05, 07, 14.

## Add on: peer review network (about 90 seconds)

New in v2.1. It is a proposal: it is not in the Innoslate model or the repository yet, and the
other hospitals are scripted. Say so when you show it.

**Before your turn:** Records → **Clear all**, so credits start at 0. Then finish and save **Case B**
(Accept, Finalize, Save) and stay on the saved step.

| Time | Click | Say |
| --- | --- | --- |
| 0:00 | Saved step: **Request peer review** | "A small hospital may not see enough hard cases to judge a result alone. So we let doctors at other hospitals check it. Here is what leaves: the X-ray and the DeepSee result. Everything on the right stays: the patient ID, age, vitals, the indication, even my own interpretation." |
| 0:20 | Point at the cost line, then **Review a case to earn one** | "Sharing costs credits and I have none. You earn a credit by reviewing someone else's case first, so everyone gives before they take." |
| 0:30 | PEER-7F3K: **Agree**, **Submit** | "This is what a reviewer sees: only the film and the finding, no name. The opacity is where DeepSee marked it, so I agree. One credit." |
| 0:45 | PEER-2M9Q: **Disagree**, **Submit** | "Here DeepSee ranked COVID-19 first, but the line under the result says the image score is low and the ranking came from patient context. The lungs look clear, so I disagree. Two credits." |
| 1:00 | **My shared cases**, reviewers **2**, tick the box, **Share** | "Now I spend both credits to get two reviewers on my own case." |
| 1:10 | **Demo control: simulate the replies** | "In this offline build the replies are scripted. Both reviewers say the film alone does not support the result. That is advice: I still decide." |
| 1:25 | **Credits** tab | "The balance and the history. The audit trail records each of these events too." |

**If asked "does patient data leave the hospital?"** "Nothing leaves in this demo. A real version
would send a de-identified image out, and our requirement SR11 says patient data stays on site, so
this needs a team decision and a proper de-identification step before we build it."

**Fallback for this part:** `fallback-screenshots/` 15, 16, 17, 18, 19, 20.

The Milestone 2 script is kept as `PRESENTER-SCRIPT-milestone2.md`.
