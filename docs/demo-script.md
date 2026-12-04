# Demonstration script: primary use case

Five minute walk through of UC.1 Clinician Reviews a Chest X-ray Case on the integrated build:
the clinician workspace, the REST API, the Chest X-ray CNN and the knowledge layer, all real,
all on one machine. Every step below names what to do and what must appear. The expected
values are the ones the clean machine run produced
([interface-verification.md](interface-verification.md)).

## Before the demo

1. Build and start the service and the workspace exactly as the README section
   [Connected mode](../README.md#connected-mode-local-inference-service) says. Two terminals
   stay open: the analysis service on port 8000 and the workspace on port 3000.
2. Open **http://localhost:3000**. Use `localhost`, not `127.0.0.1`: the service accepts
   requests from the `localhost` origin only.
3. Check the header. It must read **Local processing**. If it reads
   **Demo mode · mock model**, the workspace was built without the two variables in the
   README and is running a mock model: rebuild it.
4. Register one clinician account on the **Register** page, so the demo only needs a sign in.
   The password must be at least 8 characters, not all digits and not a common word.
5. Run one complete review as a warm up and record it on screen as a backup. The model is
   loaded when the service starts; the first analysis after a start is the slowest (about
   0.3 s on the clean machine, against less than 0.1 s afterwards).
6. Open three tabs: this repository (README showing), the workspace, and the Innoslate
   Asset Diagram for the Universe context.
7. Keep `backend/core/.env` and any terminal showing environment variables off screen.

## The two patient contexts

All values are invented. Type them exactly; the expected results below depend on them.

| Field | Context A (calm) | Context B (febrile) |
| --- | --- | --- |
| Birthdate | 1981-09-21 | 1962-04-15 |
| Gender | Female | Male |
| Temperature (°C) | 37.0 | 38.6 |
| Heart rate | 72 | 104 |
| Blood pressure | 120 / 80 | 128 / 84 |
| Cough | No | Yes |
| Headaches | No | No |
| Can smell and taste | Yes | Yes |

## Part 1: repository and run (about 3 minutes)

1. Show the README: the Operational Concept section and the status colored context diagram.
2. Show how the code is organized:
   * `frontend/` is the clinician workspace.
   * `backend/core/imaging_service/clinical_analysis/` holds F.3 Perform Clinical Analysis,
     one module per function F.3.1 to F.3.4.
   * `tests/` holds 25 requirement tests named by requirement ID; `contracts/api-v1.yaml`
     is the interface contract.
3. Run UC.1 in the workspace.

| Step | Do | Must appear |
| --- | --- | --- |
| 1 | Sign in. | The **Add diagnostic imaging** step. Header: **Local processing**. |
| 2 | Choose `frontend/assets/x-ray-images/00000001_001.png`. Press **Continue to patient context**. | The film preview. |
| 3 | Enter context A. Press **Save patient context**, then **Review case**. | **Patient context saved**, then **Review before analysis** with the film and the values side by side. |
| 4 | Press **Run clinical analysis**. | The result screen within a few seconds (limit: 60 s). |
| 5 | Read the result. | **No major abnormality suggested**. Ranked differential: Normal 100%, Pneumonia 0%, Covid-19 0%. Evidence row **Explanation from the analysis service**: "Classifier score 0.00 is below the 0.50 threshold, so the image does not on its own support pneumonia." The notice that the clinician remains responsible. Under the film: the overlay "does not come from the model". |
| 6 | Choose **Accept suggestion**, type a note, press **Record decision**. | A line starting **Recorded**. |
| 7 | Open **Recent reviews**. | The review, under **Saved on this workstation**, with **Open review**. |
| 8 | Start a new review with the same film and context B. | **Indeterminate analysis result** and "Ranking withheld because the result is indeterminate." The service returned Pneumonia 0.95 and Covid-19 0.95, both at the score cap, so it does not name a leading finding. |
| 9 | In terminal 1 press Ctrl+C to stop the service. Start a new review (film, context A) and press **Run clinical analysis**. | "No analysis result is available. Continue the established review without DeepSee assistance." No result screen. Restart the service afterwards. |

Say while showing step 5: the saved review and the overlay are stubs. The review is kept in
this browser and is not sent to the service; the overlay is a brightness map, not model
output. Say while showing step 8: no film in the repository is read as positive by the image
model, and a positive film also returns an indeterminate result because its pneumonia score
sits at the cap. Both are recorded as integration findings.

## Part 2: OpsCon to as built (about 1 minute)

Show the Asset Diagram for the Universe context in Innoslate. Colors: green is working,
yellow is partial, red is not yet built. Click an element to read its status and where it
lives in the repository.

| Element | Say |
| --- | --- |
| C.0 DeepSee | Working. `frontend/` and `backend/core/`. Result presentation, decision capture and review records are partial. |
| X.C.1.1 Clinician | Working. `frontend/app/` with sign in from `backend/core/auth_service/`. |
| X.C.1.3 Clinical Data Source | Partial. The clinician picks an image file and types the context. No PACS or EHR connection. |
| X.C.1.2 Hospital IT / Local Network | Partial. Everything runs on one local machine and no public AI endpoint is called. No hospital deployment. |
| X.C.1.5 Development and Maintenance Team | Partial. CI, requirement tests and the integrated build check on every pull request. No update or rollback procedure. |
| X.C.1.6 Privacy and Compliance Reviewers | Not yet built. No audit records. |
| X.C.1.7 Hospital Leadership | Not yet built. No performance report. |

## Part 3: what is left (about 1 minute)

Show the stub table in the README (What is real and what is a stub in this build), then the
open GitHub issues. Together they cover server side review records, audit records and reviewer
access, the performance report, PACS and EHR intake, and the model update procedure. The
findings of the integrated run that are still open are listed in
[interface-verification.md](interface-verification.md).

## If something fails

* The analysis does not return: show the analysis unavailable notice. That is the SR13
  path working as designed (step 9). Then play the backup recording.
* The header reads Demo mode: say so. Demo mode uses a mock model in the browser and is
  not the CNN.
* The workspace says the sign in has expired: sign in again. The token lasts 12 hours.
* Every analysis is refused and the browser console shows a CORS error: the workspace was
  opened as `127.0.0.1:3000`. Open it as `localhost:3000`.
