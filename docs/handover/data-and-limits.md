# Data dependencies and known limits

Part of the [DeepSee handover package](README.md). Read this before trusting any DeepSee result.

## Data dependencies

DeepSee has no live data feed. Every input is either typed or chosen by the clinician for one
case, or fixed in the repository at release time. Nothing refreshes by itself.

| Dependency | Source | Refresh assumption | What breaks when it changes | How you would notice |
| --- | --- | --- | --- | --- |
| Chest film for the case | The clinician picks a PNG or JPEG file on the workstation (no PACS connection). Up to 10 MB. | One film per case, frontal view, from the case being reviewed. | A DICOM file, an image under 64 px, or a file that is not an image is refused (503, "analysis unavailable"). A lateral, rotated or cropped film, or a film of an adult, is **accepted and scored anyway**: nothing checks the view or the patient group. | Refusals show the notice. Wrong view or population: **not noticed**. |
| Patient context | Typed by the clinician: birthdate, gender, temperature (degrees Celsius), heart rate (bpm), blood pressure (mmHg), three symptoms. | Values describe the patient now. | Temperature typed in Fahrenheit is read as Celsius (98.6 counts as a high fever). A field the service does not receive is silently replaced by a default (37.0 C, 75 bpm, 120/80). If the workspace and the service ever disagree on a field name, every case is scored with defaults. | **Not noticed.** Recorded as findings U13 and U14 in the [interface record](../interface-verification.md). |
| Image model | `pneumonia_model.keras`, `cnn-pneumonia-v1`, trained by the original project on the public Kaggle Chest X-Ray Images (Pneumonia) set of about 5,000 **paediatric** films. | Fixed. Changes only when a new model file is released (UC.4, not built). | A file with a different input shape (the code feeds 150 x 150 greyscale) or a missing file makes every analysis fail: the service still starts and shows "analysis unavailable" for every case. A different model with the same shape is used silently, still labelled `cnn-pneumonia-v1`. | Every case unavailable, and the service log says "Failed to preload model". A silent swap: check the SHA-256 in the [package list](README.md#what-you-receive). |
| Knowledge rules | `knowledge_base.py`: base rates (Covid-19 5%, pneumonia 3%), symptom likelihoods, fever above 37.8 C, heart rate above 90. Written by hand in the original project; no clinical source is recorded. | Fixed in code. | Real prevalence moves (Covid-19 above all) and the scores drift with nothing to flag it. Editing a number changes every score; the 25 requirement tests check the ranking and the cap, not the values. | **Not noticed** without a labelled evaluation set. |
| Score cap and thresholds | C.3 in `clinical_analysis/icom.py`: score cap 0.95, image threshold 0.5, smallest image side 64 px, timeout 60 s. | Fixed in code. | Changing the cap changes which results are marked indeterminate. | Requirement tests CR3.1 and CR3.2 fail. |
| Clinician accounts | SQLite file `backend/core/db.sqlite3`, created empty by `migrate`. | Grows as clinicians register. | Deleting the file deletes every account. Changing `DJANGO_SECRET_KEY` signs everyone out. | Sign in fails or asks again. |
| Saved reviews and decisions | Browser storage on each workstation (`deepsee.cases.v1`): film thumbnail, context, full result, decision and note. | Kept in that browser only, **at most 12 reviews**. | The 13th review silently pushes out the oldest. Clearing browser data, another browser or another workstation means the reviews are gone. Nothing is on the server. | **Not noticed** until someone looks for an old review. |
| Sample films | `frontend/assets/x-ray-images/`, four adult research films (NIH ChestX-ray14 naming). | Fixed. | Only for demonstration and checks. None of them is read as positive by the model (finding S1). | Integrated check S1. |

## Known limits

The in-product model is a **binary image classifier (pneumonia or not) plus hand set Bayesian
rules**. DeepSee calls no language model, hosted or local (ADR 0001). The explanation text is
built from templates by F.3.4 from the numbers the service computed, so it can be wrong only if
those numbers are wrong; it cannot invent findings.

### When the output must not be trusted

| Condition | Why the output is not trustworthy | What DeepSee does today |
| --- | --- | --- |
| The result says **Indeterminate analysis result** | Two findings are tied, or the leading score sits at the 0.95 cap. The knowledge layer sets pneumonia to the cap whenever the image model is positive, so **every positive film is indeterminate**. | Withholds the ranking and names no leading finding. The clinician continues the usual review. |
| The film is not a frontal chest radiograph of a child, or is rotated, cropped, portable or has devices in view | The model was trained on paediatric frontal films only. Adult films are outside what it learned; it still returns a score. | **Nothing.** The score is shown as usual. |
| Any **Covid-19** score | The image model does not detect Covid-19. That score comes only from the hand set rules and the typed symptoms. | Shows it in the ranked list beside the image based scores, with the caveat that scores are not validated probabilities. |
| A context value was missing, mistyped or in the wrong unit | Missing values are replaced by defaults; a Fahrenheit temperature counts as a fever. The rules then move the scores. | **Nothing** beyond the form's checks of date and gender. |
| "Normal 100%" | Normal is 1 minus the larger disease score. 100% means the rules found nothing to raise a disease score, not that the film is certainly normal. | Shows the score with the caveat and the clinician responsibility notice. |
| No result within 60 seconds, or the film was not accepted | No result exists. | Shows "No analysis result is available. Continue the established review without DeepSee assistance." and no result (checks U11, U12, W13, X1). |
| The header reads **Demo mode · mock model** | Results come from a mock model in the browser, not the CNN. | Labels the mode in the header and on the exported PDF. |

In every case the result screen states that the clinician remains responsible for
interpretation, diagnosis, orders and treatment (SR16). DeepSee has no clinical validation: the
reported 89.9% accuracy is the original project's own figure on data from the same paediatric set.

### Other limits

* One workstation: the service accepts requests from one origin and is meant to run on the same
  machine as the browser (ADR 0002). There is no hospital network deployment, roles or audit log.
* No PACS or EHR intake, no DICOM, no localisation: the overlay on the film is drawn in the
  browser from brightness and does not come from the model.
* Sign in lasts 12 hours with no renewal; the clinician signs in again.
