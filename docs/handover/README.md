# DeepSee handover package

For a person outside the team who has to install, run, maintain or retire the DeepSee
prototype. Lab Manual Chapter 14 (Transition). Everything here describes the integrated build
on `main`: the clinician workspace, the local analysis service, the Chest X-ray CNN and the
knowledge layer, all on one machine.

> DeepSee is an educational prototype. It is not a medical device and has not been clinically
> validated. Read [Known limits](data-and-limits.md#known-limits) before anyone looks at a result.

## What is in the package

| Document | Answers |
| --- | --- |
| This page | How to install and run DeepSee on a clean machine, and how to check that it works |
| [data-and-limits.md](data-and-limits.md) | Where every input comes from, what is assumed about refreshing it, what breaks when it changes, and when the model's output must not be trusted |
| [operations.md](operations.md) | Who maintains DeepSee, routine maintenance, the first three likely failures and how to recover, and how to retire it and dispose of data, cached outputs and model files |
| [../interface-verification.md](../interface-verification.md) | The interface checks of the integrated build and their latest result |
| [../demo-script.md](../demo-script.md) | A five minute walk through of the primary use case with the expected screen at each step |
| [../../contracts/api-v1.yaml](../../contracts/api-v1.yaml) | The REST interface between the workspace and the service |

## What you receive

| Item | Where | Identity |
| --- | --- | --- |
| Source code | `github.com/sysen5151-fall2026/DeepSee`, branch `main` | Git commit hash of the release you take |
| Image model | `backend/core/imaging_service/model/pneumonia_model.keras` | Version `cnn-pneumonia-v1`, 10,056,196 bytes, SHA-256 `4008b9e8d1ab21c526db8da512a03ed3062118441544a793967ee0d906beaa61` |
| Knowledge rules | `backend/core/imaging_service/knowledge_base.py` | Versioned with the code |
| Pinned dependencies | `backend/core/requirements.txt` (exact versions), `frontend/package-lock.json` | Installed with `pip install -r` and `npm ci` |
| Sample data | `frontend/assets/x-ray-images/` (four research films) and two patient contexts in the demo script | No patient records |
| Tests | `tests/` (25 requirement tests), `frontend/e2e/integrated-uc1.cjs` (integrated build check) | Run on every pull request by `.github/workflows/` |
| System model | Innoslate, project DeepSee (cornell, project 758) | Each use case and function carries its integrated build status |

Check the model file before you run it:

```bash
sha256sum backend/core/imaging_service/model/pneumonia_model.keras    # macOS: shasum -a 256
```

## Install on a clean machine

You need Git, Python 3.10, 3.11 or 3.12 (TensorFlow 2.19 does not install on 3.13), Node.js 20,
and about 3 GB of disk. No account with an outside service and no API key is needed, and nothing
is downloaded at run time.

Terminal 1, the analysis service:

```bash
git clone https://github.com/sysen5151-fall2026/DeepSee.git
cd DeepSee/backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
python -m pip install -r core/requirements.txt
cp .env.example core/.env                            # then set DJANGO_SECRET_KEY (see below)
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

On Windows PowerShell, set the two variables with `$env:NAME="value"` before `npm run build`.
They are read when the workspace is built, so rebuild after changing them.

Before anyone but the installer uses the machine, set these in `backend/core/.env`:

| Setting | Why |
| --- | --- |
| `DJANGO_SECRET_KEY` | The default is a public development key. Anyone with it can mint sign in tokens. |
| `DJANGO_DEBUG=false` | With debug on, an error page shows internal settings and code. |
| `CORS_ALLOWED_ORIGINS` | Only the exact origin the clinicians open is allowed. The default is `http://localhost:3000`. |

## Run it

1. Open **http://localhost:3000** (not `127.0.0.1:3000`, see the CORS setting above).
2. The header must read **Local processing**. If it reads **Demo mode · mock model**, the
   workspace was built without the two variables and is running a mock model: rebuild it.
3. Each clinician registers once on the **Register** page, then signs in. A sign in lasts
   12 hours.
4. Follow [the demonstration script](../demo-script.md) for one complete review. The first
   result after the service starts may take a moment longer; later results return in well under
   a second on the build machine used for the record.

To stop DeepSee, press Ctrl+C in both terminals. To start it again, activate the virtual
environment in `backend/` and run the last command of each terminal block.

## Check that the installation works

With both terminals running, from `frontend/`:

```bash
npx playwright install chromium     # once
node e2e/integrated-uc1.cjs
```

Every line must start with `PASS` or `NOTE`; a `FAIL` line names the interface that broke. The
record is written to `frontend/integration-evidence/`. Then stop the service and run
`PHASE=backend-down node e2e/integrated-uc1.cjs`: it checks that the workspace shows the
"analysis unavailable" notice and no result. The same steps run automatically on a new machine
for every pull request (`.github/workflows/integration.yml`).
