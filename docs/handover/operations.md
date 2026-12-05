# Operation, maintenance and disposal

Part of the [DeepSee handover package](README.md).

## Who maintains DeepSee

| Role (Innoslate element) | Who | Responsible for |
| --- | --- | --- |
| Maintainer: X.C.1.5 Development and Maintenance Team | Zhuoran Wang, repository owner: code, build, integration, releases. Harry Gu: the image model. | Reviewing and merging changes, keeping dependencies current, releasing model or rule changes, answering problem reports |
| Operator: X.C.1.2 Hospital IT / Local Network | The IT staff of the site that runs DeepSee | Installing, starting and stopping the service, clinician accounts, backups, workstation browser data |
| User: X.C.1.1 Clinician | Each clinician | Reporting a wrong or missing result with the case ID shown on the result screen |

Problems and changes are tracked as GitHub issues on `sysen5151-fall2026/DeepSee`. `main` is
protected: every change goes through a pull request with one approving review and the checks
below.

## Routine maintenance

| When | Task | How |
| --- | --- | --- |
| Every change | Build, test and run the primary use case on a clean machine | Automatic on each pull request: type check and build, 25 requirement tests, and the integrated build check (`.github/workflows/`). Merge only when all pass. |
| Weekly while in use | Back up the account store | Copy `backend/core/db.sqlite3` while the service is stopped. |
| Weekly while in use | Look for silent failures | Search the service log for `Failed to preload model` and count "analysis unavailable" responses; confirm the header still reads **Local processing**. |
| Monthly | Keep dependencies safe | Check security advisories for Django, Django REST Framework, SimpleJWT, Pillow, TensorFlow and Next.js. Update the pin in a pull request so the clean machine check runs again. |
| Monthly | Accounts | Remove accounts of people who have left (Django admin at `/admin/`). |
| Monthly | Model identity | Check the model file SHA-256 against the [package list](README.md#what-you-receive). |
| Each new term or site | Secrets and demo | Set a new `DJANGO_SECRET_KEY` (everyone signs in again) and run the [demonstration script](../demo-script.md) end to end. |
| Any model or rule change | Revalidate | UC.4 (update and revalidate) is not built and there is no labelled evaluation set. Until there is, do not change `pneumonia_model.keras` or `knowledge_base.py` in a deployed copy. |

## The first three likely failures

| # | What the clinician sees | Likely cause | How to confirm | Recovery |
| --- | --- | --- | --- | --- |
| 1 | Every case ends with "No analysis result is available. Continue the established review without DeepSee assistance." | The analysis service is not running, or it started without the model (wrong Python version, missing or replaced model file). The service starts even when the model fails to load. | Terminal 1 is closed, or its log says `Failed to preload model`; the model SHA-256 differs. | Start the service; use Python 3.10 to 3.12 and reinstall from `requirements.txt`; restore the model file from the repository; run `node e2e/integrated-uc1.cjs`. Clinicians continue unassisted meanwhile, which is the designed behaviour (SR13). |
| 2 | The header reads **Demo mode · mock model**, or every request is refused | The workspace was built without `NEXT_PUBLIC_DEPLOYMENT_PROFILE` and `NEXT_PUBLIC_API_URL`, or it is opened at an origin the service does not allow (for example `127.0.0.1:3000`). | The header text; the browser console shows a CORS error. | Rebuild the workspace with the two variables; open `http://localhost:3000`, or add the origin to `CORS_ALLOWED_ORIGINS` and restart the service. |
| 3 | An older review is missing from **Recent reviews** | Reviews live in that browser only and at most 12 are kept: the 13th pushes out the oldest. Clearing browser data, another browser or another workstation also loses them. | Count the reviews; check whether site data was cleared. | Not recoverable. Until review records move to the service (F.6), export the PDF of any review that must be kept and file it under the site's records policy. |

A smaller, frequent one: after 12 hours the sign in expires and the workspace asks the clinician
to sign in again. This is expected; there is no renewal.

## Retirement and disposal

Retire DeepSee when the course project ends or a validated product replaces it. The maintainer
and the operator do the steps together and sign the checklist at the end.

### Data

| Data | Where it is | Contains | Disposal |
| --- | --- | --- | --- |
| Clinician accounts | `backend/core/db.sqlite3` (or the PostgreSQL database if `DATABASE_URL` was set) | Usernames, emails, password hashes | Delete the file or drop the database, and delete its backups. |
| Saved reviews and decisions | Browser storage on every workstation that was used (`deepsee.cases.v1`) | Film thumbnails, patient context, results, decisions and notes | On each workstation: **Support** page (footer link, `/contact`), **Clear saved reviews**; then clear site data for `localhost:3000`, which also removes the sign in tokens. |
| Exported review PDFs | Wherever clinicians saved them | Clinical content | Not DeepSee's to delete: they follow the site's medical records policy. |
| Secrets | `backend/core/.env` | Secret key, settings | Delete. Tokens signed with the key stop working. |

### Cached model outputs

The service keeps no films and no results: it processes each film in memory and returns the
result. Outputs persist in only three places, and each is cleared:

* the browser storage above (the full result of every saved review, plus the current case in
  session storage, which ends when the tab closes);
* the service log, if it is kept in a file: it records each request and any error (and, if
  logging is turned up to INFO, the classifier probability of each film): delete the log files;
* the `integration-evidence` artifacts of the GitHub workflow runs: synthetic data only, expire
  automatically within the organisation's 90 day limit.

### Model artifacts and code

* Keep **one** archived copy of `pneumonia_model.keras` and `knowledge_base.py` in the archived
  repository, with the version, SHA-256 and the last [interface record](../interface-verification.md),
  so any result shown during use can be traced to the exact model that produced it. The model was
  trained on a public dataset and holds no data from DeepSee's use.
* Delete every deployed copy: the cloned repository on each machine, the Python virtual
  environment, `frontend/node_modules`, and the `frontend/.next` build.
* Archive the GitHub repository (read only), do not delete it. Mark C.0 as retired in the
  Innoslate model, which stays as the as built record.

### Checklist

- [ ] Account store and its backups deleted
- [ ] Browser data cleared on every workstation used
- [ ] `.env` and log files deleted
- [ ] Deployed copies, environments and builds deleted
- [ ] One archived copy of the model and rules kept with its SHA-256
- [ ] Repository archived; Innoslate C.0 marked retired
- [ ] Signed by the maintainer and the operator, with the date
