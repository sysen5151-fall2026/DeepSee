# Milestone 2: product segment (Person 4, about 2:45)

**Before your turn:** open `index.html`, sign in as **Dr. Alex Rivera**, leave Model trace on, and
open Records → **Clear all** so the report starts empty. Keep Innoslate's F.3 second level IDEF0 open
in another window.

| Time | Click | Say |
| --- | --- | --- |
| 0:00 | Workspace, step F.1. Pick **Case A** | "Harry showed F.3 breaks into four functions. Here is the product running them. Every step in this rail is one first level function, and the chips show its subsystem, ICOM and requirements." |
| 0:15 | **Continue**, then **Confirm inputs** | "F.2 is where the clinician checks the inputs. Confirming produces IO.5, Confirmed Inputs." |
| 0:30 | **Run analysis** (Normal run) | "Submitting is I.3. Watch F.3 run in order." |
| 0:40 | Point to each row as it finishes | "F.3.1, on P.3.1 the CNN: score 0.91 above the 0.5 threshold, that is IO.17. F.3.2, on P.3.2 the knowledge layer: the vitals refine the scores and rank the differential, IO.8. F.3.3, on P.3.3 the status monitor: result inside the 60 second limit, so the Available branch. F.3.4, on P.3.4: the explanation, IO.9." |
| 1:10 | **View results (F.4)** | "F.4 puts the image, the patient ID, the indication and the result in one view, which is SR6. The explanation says why, and the notice at the bottom keeps responsibility with the clinician." |
| 1:30 | **Record decision**, choose Accept, **Finalize**, then **Save** | "Only a clinician can finalize (SR5). Saving returns IO.16, the save confirmation, and every step is in the audit trail with user, time, exam and versions (SR18)." |
| 1:55 | **Start next case** until Case D, Confirm, Run | "Now the other branch of F.3.3. This bedside film fails the acceptance criteria in C.3, so F.3.1 rejects it, F.3.3 goes Unavailable and the clinician gets IO.12: continue without DeepSee. No made up result." |
| 2:25 | **Reports** | "F.6.3 turns the audit trail into the leadership report: exams, review rate, response times, failure rate (SR10)." |
| 2:40 | Close | "Real today: the knowledge layer logic and the workflow from the model. Simulated here: the CNN score and the timings." |

**If asked "is the CNN real?"** "In this offline demo the classifier score comes with the synthetic
image. In the repo, F.3.1 is `backend/core/imaging_service/model`; the knowledge layer here is a direct
port of `knowledge_base.py`."

**Extra if time allows:** Demo control → "No result within 60 s" shows the timeout path in 3 seconds.

**Fallback:** open `fallback-screenshots/` in order 02, 04, 05, 07, 08, 10.
