# Interface verification: REST API and front end

Lab 13 (Implementation and Integration), Person 5. This file records how the clinician
workspace and the local analysis service were verified against each other in the integrated
build, on a machine that had never seen the project, and the defects found at that boundary.

## How the record is produced

`frontend/e2e/integrated-uc1.cjs` runs the primary use case UC.1 in a real Chromium browser
against the real service, Keras CNN and knowledge layer, and also calls the REST API directly.
Each check states its expected behaviour before the run and records what was observed.
**Required** checks fail the run; **findings** record behaviour the team has not decided on.
The workflow `.github/workflows/integration.yml` builds the project from the pinned files on a new
GitHub hosted machine for every pull request and push to `main`, runs the checks, stops the
service, and runs the absence check (X1). Steps to repeat it by hand are in the README section
[Connected mode](../README.md#connected-mode-local-inference-service).

## Interfaces

| Interface | Between | Contract |
| --- | --- | --- |
| IF.AUTH | Sign in and register pages, and `/auth/*` | `contracts/api-v1.yaml`, F.0.1 operations |
| IF.ANALYSIS | `/analyze` and `POST /api/upload-scan` | `UploadScanForm`, `UploadScanResult`, `UnavailableResponse` |
| IF.DISPLAY | API response and the `/result` screen | SR1, SR6, SR13, SR16 |
| IF.RECORD | `/result` and `/cases` | F.5, F.6 (stub: browser storage) |

## Result of the verifying run

Run 3 of the "Integrated build (clean machine)" workflow on pull request #18 (GitHub Actions run 47242163041, 4 December 2026), which built branch head 12c28cc merged into main. **37 of 37 required checks passed; 5 findings recorded.**

```
runner: Linux X64, Ubuntu 26.04.1 LTS
python: Python 3.12.16
node: v20.20.2, npm 10.8.2
commit built: 19af32aacdeaf9397eddd886a75bbd12ba5485c2
branch head: 12c28cc773ff53fbb35653f22cb8f0fc33ff6480
started: 2026-12-04T01:17:45Z
```

| ID | Interface | Expected | Result | Observed |
| --- | --- | --- | --- | --- |
| A1 | IF.AUTH | POST /auth/signup/ creates an account: 201, id and username returned, no password in the body | Pass | HTTP 201, keys id,username,email,first_name,last_name,bio,birth_date,profile_picture |
| A2 | IF.AUTH | A duplicate username is refused: 400 with a username field error | Pass | HTTP 400 {"username":["A user with that username already exists."]} |
| A3 | IF.AUTH | A weak password is refused: 400 with a password field error | Pass | HTTP 400 {"password":["This password is too common.","This password is entirely numeric."]} |
| A4 | IF.AUTH | POST /auth/login/ returns 200 with access_token and refresh_token (JWT) | Pass | HTTP 200, keys message,access_token,refresh_token |
| A5 | IF.AUTH | A wrong password is refused: 401 with an error field | Pass | HTTP 401 {"error":"Invalid credentials"} |
| A6 | IF.AUTH | GET /auth/profile/ returns the user with a token (200) and refuses without one (401) | Pass | with token HTTP 200, without HTTP 401 |
| W2 | IF.AUTH | Registering in the workspace calls POST /auth/signup/ and the service answers 201 | Pass | HTTP 201; now at /login |
| W3 | IF.AUTH | Signing in calls POST /auth/login/, stores the token, and opens the workspace | Pass | HTTP 200; token stored: true; at /analyze |
| U1 | IF.ANALYSIS | A request with no token is refused: 401 (F.0.1, SR12) | Pass | HTTP 401 |
| U2 | IF.ANALYSIS | A request with no image is refused: 400 with an error message | Pass | HTTP 400 {"error":"No image file provided"} |
| U3 | IF.ANALYSIS | A request with no birthdate is refused: 400 | Pass | HTTP 400 {"error":"Birthdate is required"} |
| U4 | IF.ANALYSIS | A birthdate that is not a date is refused: 400 | Pass | HTTP 400 {"error":"Invalid birthdate format. Use YYYY-MM-DD or MM/DD/YYYY"} |
| U5 | IF.ANALYSIS | A vital sign that is not a number is refused: 400 | Pass | HTTP 400 {"error":"Invalid parameter value: could not convert string to float: 'warm'"} |
| U6 | IF.ANALYSIS | GET is not allowed on the analysis endpoint: 405 | Pass | HTTP 405 |
| U7.1 | IF.ANALYSIS | 00000001_001.png with the calm context returns 201 and a body that matches the contract | Pass | 241 ms; image Normal 0.9982; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false |
| U7.2 | IF.ANALYSIS | 00000001_002.png with the calm context returns 201 and a body that matches the contract | Pass | 66 ms; image Normal 0.6637; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false |
| U7.3 | IF.ANALYSIS | 00000002_000.png with the calm context returns 201 and a body that matches the contract | Pass | 61 ms; image Normal 0.9916; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false |
| U7.4 | IF.ANALYSIS | 00000003_000.png with the calm context returns 201 and a body that matches the contract | Pass | 58 ms; image Normal 0.9646; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false |
| U8 | IF.ANALYSIS | Timing: every request above finished inside the 60 s limit of C.3 (SR2). The model is loaded when the service starts, so the first request is the first inference | Pass | first 241 ms, then 66, 61, 58 ms |
| S1 | IF.ANALYSIS | Sample data: the repository films include one the image model reads as positive, so a positive case can be demonstrated | Finding | none of the 4 films in frontend/assets/x-ray-images is read as positive, so a positive image result cannot be shown from repository data |
| U9 | IF.ANALYSIS | The same film and context give the same result twice | Pass | image Normal 0.9982; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false |
| U10 | IF.ANALYSIS | The febrile context returns 201 and a body that matches the contract | Pass | image Normal 0.9982; Pneumonia 0.95, Covid-19 0.95, Normal 0.05; severity High; indeterminate true |
| U11 | IF.ANALYSIS | Absence: a film under 64 px takes the F.3.3 Unavailable branch: 503, IO.12 notice, F.3.1 failed, no predictions | Pass | HTTP 503; reason: Image not accepted under C.3: smallest side 32 px, minimum 64 px.; steps [["F.3.1","failed"],["F.3.3","unavailable"]] |
| U12 | IF.ANALYSIS | Absence: a file that is not an image is not analysed: 503 and the IO.12 notice, never a result | Pass | HTTP 503; Image not accepted under C.3: smallest side 0 px, minimum 64 px. |
| U13 | IF.ANALYSIS | Missing vitals: the service fills its defaults (37.0 C, 75 bpm, 120/80) and still returns a result | Finding | HTTP 201; image Normal 0.9982; Normal 1, Pneumonia 0, Covid-19 0; severity Low; indeterminate false. The service does not report that it used defaults. |
| U14 | IF.ANALYSIS | Units: a temperature typed in Fahrenheit (98.6, a normal reading) is refused or flagged | Finding | HTTP 201; image Normal 0.9982; Normal 0.94, Pneumonia 0.06, Covid-19 0.04; severity Low; indeterminate false. Neither side checks the range, so the value is read as 98.6 degrees Celsius. |
| C1 | IF.ANALYSIS | CORS: the workspace origin http://localhost:3000 is allowed and an unknown origin is not | Pass | localhost:3000 -> http://localhost:3000; unknown.example -> null |
| C2 | IF.ANALYSIS | CORS: the same workspace opened as http://127.0.0.1:3000 is not an allowed origin by default | Finding | 127.0.0.1:3000 -> null. Open the workspace as localhost, or add the origin to CORS_ALLOWED_ORIGINS. |
| W4 | IF.ANALYSIS | UC.1: the workspace sends one authenticated multipart request with the film and every context field | Pass | HTTP 201; requests 1; bearer token true; fields image,birthdate,gender,systolicBP,diastolicBP,temperature,heartRate,hasCough,hasHeadaches,canSmellTaste |
| W5 | IF.ANALYSIS | The contract field examId is sent by the workspace | Finding | examId is in the contract and read by the service, but the workspace never sends it, so IO.5 reaches F.3 with an empty exam ID |
| W1 | IF.DISPLAY | The built workspace is in connected mode: the header shows local processing, not demo mode | Pass | "Local processing" visible: true; "Demo mode" visible: false |
| W6 | IF.DISPLAY | UC.1: the result screen opens and shows the film that was submitted | Pass | displayed film SHA-256 cbfc1b08421b, submitted cbfc1b08421b; acceptance to display 2369 ms |
| W7 | IF.DISPLAY | The screen shows what the API returned (IO.8): the leading finding and its score, or the indeterminate notice with the ranking withheld | Pass | API: Normal 1. Screen shows "Normal" and "100%": true |
| W8 | IF.DISPLAY | The screen shows the explanation the API returned (IO.9, SR1): the image finding and the caveat | Pass | shown: "Classifier score 0.00 is below the 0.50 threshold, so the image does not on its own support pneumonia." |
| W9 | IF.DISPLAY | The clinical responsibility notice is on the result screen (SR16) | Pass | notice visible: true |
| W10 | IF.DISPLAY | The overlay on the film is labelled as not coming from the model | Pass | label visible: true. The overlay is a brightness map drawn in the browser (stub). |
| W13 | IF.DISPLAY | Absence: when the service answers 503 (film not accepted) the workspace shows the IO.12 notice, stays on the case, and does not retry (SR13) | Pass | HTTP 503; requests 1; notice visible: true; at /analyze |
| W14 | IF.DISPLAY | The febrile context through the workspace: the screen follows the API (indeterminate notice, or the leading finding) | Pass | API: image Normal 0.9982; Pneumonia 0.95, Covid-19 0.95, Normal 0.05; severity High; indeterminate true. Screen withholds the leading suggestion: true |
| W15 | IF.DISPLAY | Error: with a sign in the service rejects (401) the workspace asks the clinician to sign in again and does not call it an analysis failure | Pass | HTTP 401; "sign in again" visible: true; unavailable notice visible: false |
| X1 | IF.DISPLAY | Absence: with the analysis service stopped the workspace shows the IO.12 notice, shows no result, and does not fall back to the mock model (SR13) | Pass | response: none (connection refused); notice visible: true; at /analyze; result stored: false |
| W11 | IF.RECORD | UC.1: the clinician records a decision and it is kept with the case (F.5) | Pass | decision stored in browser storage under "deepsee.cases.v1" (not sent to the service) |
| W12 | IF.RECORD | UC.1: the saved review appears in the review list (F.6) | Pass | 1 saved review(s) listed |

### Service output for the sample films

| Film | Context | HTTP | Time (ms) | Image model | Ranked result | Severity | Indeterminate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 00000001_001.png | calm | 201 | 241 | Normal 0.9982 | Normal 1, Pneumonia 0, Covid-19 0 | Low | false |
| 00000001_002.png | calm | 201 | 66 | Normal 0.6637 | Normal 1, Pneumonia 0, Covid-19 0 | Low | false |
| 00000002_000.png | calm | 201 | 61 | Normal 0.9916 | Normal 1, Pneumonia 0, Covid-19 0 | Low | false |
| 00000003_000.png | calm | 201 | 58 | Normal 0.9646 | Normal 1, Pneumonia 0, Covid-19 0 | Low | false |
| 00000001_001.png | febrile | 201 |  | Normal 0.9982 | Pneumonia 0.95, Covid-19 0.95, Normal 0.05 | High | true |

Timings: first request 241 ms (the model is loaded at service start), then 66, 61, 58 ms; film accepted to result displayed in the browser 2369 ms. Limit (C.3, SR2): 60 s.

## Integration defects at this boundary

Root cause classes follow the Lab Manual: code, interface specification, requirements.

| ID | Defect | Root cause | Disposition |
| --- | --- | --- | --- |
| D5.1 | A sign in the service rejects (401) was shown as the IO.12 "no analysis result is available" notice. | Code | Fixed (`analyze/page.tsx`); verified W15 |
| D5.2 | The result screen dropped the contributing factors and caveat of IO.9 that the service returns. | Code | Fixed (`result/page.tsx`); verified W8 |
| D5.3 | The film overlay was captioned as generated from model output, but it is a brightness map drawn in the browser. | Code | Caption fixed; overlay listed as a stub; verified W10 |
| D5.4 | The contract set a 0.95 maximum on every confidence; the service returns Normal up to 1.0. | Interface specification | Contract corrected; verified U7 |
| D5.5 | The four `/auth/` operations the workspace calls were implemented but not in the contract. | Interface specification | Added to the contract; verified A1 to A6 |
| D5.6 | The contract gave no units for temperature, heart rate or blood pressure, and neither side checks ranges; 98.6 is read as Celsius. | Interface specification | Units stated; range check open (U14) |
| D5.7 | The contract field `examId` is read by the service but never sent by the workspace, so IO.5 reaches F.3 with an empty exam ID. | Code | Open (W5) |
| D5.8 | When vitals are missing the service fills defaults (37.0 C, 75 bpm, 120/80) and does not report it. | Requirements | Open (U13); no requirement says what to do with missing context |
| D5.9 | CORS allows only `http://localhost:3000`; the same workspace opened as `127.0.0.1:3000` is refused. | Interface specification | Documented in the README and demo script (C2) |
| D5.10 | Any film the CNN reads as positive, and any febrile context, ends at the 0.95 cap and is flagged indeterminate; a determinate result only appears for a negative film with a mild context. | Requirements | Open (U10, W14); the cap rule conflicts with the knowledge layer |
| D5.11 | None of the four repository films is read as positive by the CNN, so a positive image result cannot be demonstrated from repository data. | Requirements | Open (S1); no requirement on demonstration data |
| D5.12 | The demonstration script said the header reads "Connected"; the workspace shows "Local processing". | Interface specification | Fixed in `docs/demo-script.md`; verified W1 |
| D5.13 | The service puts its error text under `error` while the client reads `message`, so a rejected sign in shows a generic text. | Code | Open; found by code review |

Distribution: code 5, interface specification 5, requirements 3.

## Clean environment runs

| Run | Code tested | Machine | Duration | Result |
| --- | --- | --- | --- | --- |
| Run 1 (PR opened) | 3244ddf: test, workflow, fixes D5.1 to D5.5 | Ubuntu 26.04.1, Python 3.12.16, Node 20.20.2 | 2 min 58 s | Success: 37 of 37 required checks, 3 findings |
| Run 2 | aa50783: adds finding S1 (sample data) | Ubuntu 26.04.1, Python 3.12.16, Node 20.20.2 | 2 min 51 s | Success: 37 of 37 required checks, 4 findings |
| Run 3 | 12c28cc: adds finding U14 (units), README, demo script, interface record | Ubuntu 26.04.1, Python 3.12.16, Node 20.20.2 | 6 min 9 s (includes queue time during a GitHub Actions slowdown) | Success: 37 of 37 required checks, 5 findings |
