/**
 * DeepSee Lab 13: integrated build check for the REST API and the front end.
 *
 * Runs the primary use case UC.1 (clinician reviews a chest X-ray case) through the real
 * browser UI against the real analysis service (Keras CNN, knowledge layer), and verifies
 * the two interfaces the front end depends on:
 *
 *   IF.AUTH      workspace <-> /auth/*            F.0.1, SR12
 *   IF.ANALYSIS  workspace <-> /api/upload-scan   IO.5 + I.3 -> IO.8 + IO.9, or IO.12
 *   IF.DISPLAY   API response -> result screen    F.4, SR1, SR6, SR16
 *   IF.RECORD    result screen -> saved review    F.5, F.6 (browser storage)
 *
 * Every check records what was expected and what was observed. Checks marked "required"
 * fail the run; checks marked "finding" record behaviour without failing it.
 *
 * Environment:
 *   BASE_URL          front end origin              default http://localhost:3000
 *   API_URL           service, as this script calls it   default http://127.0.0.1:8000
 *   BROWSER_API_URL   service, as the front end calls it default http://localhost:8000
 *   OUT_DIR           where the record is written    default ./integration-evidence
 *   PHASE             integrated | backend-down      default integrated
 *   API_ONLY          set to 1 to run only the API level checks (no browser)
 *
 * Synthetic data only: disposable accounts, repository sample films, invented patient context.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash, randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API = (process.env.API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const BROWSER_API = (process.env.BROWSER_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
const OUT = path.resolve(process.env.OUT_DIR || 'integration-evidence');
const PHASE = process.env.PHASE || 'integrated';
const UPLOAD = '/api/upload-scan';
const UNAVAILABLE = 'No analysis result is available. Continue the established review without DeepSee assistance.';

fs.mkdirSync(OUT, { recursive: true });
const RESULTS = path.join(OUT, 'results.json');
const record = fs.existsSync(RESULTS)
  ? JSON.parse(fs.readFileSync(RESULTS, 'utf8'))
  : { startedAt: new Date().toISOString(), checks: [], samples: [], timings: {}, notes: [] };

const sampleDir = path.resolve(__dirname, '..', 'assets', 'x-ray-images');
const samples = ['00000001_001.png', '00000001_002.png', '00000002_000.png', '00000003_000.png'].map((name) => {
  const file = path.join(sampleDir, name);
  return { name, file, sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex') };
});

/** Invented patient context. CALM has no finding in the vitals; FEBRILE has fever, cough and a fast heart rate. */
const CALM = { birthdate: '1981-09-21', gender: 'female', temperature: '37.0', heartRate: '72', systolicBP: '120', diastolicBP: '80', hasCough: false, hasHeadaches: false, canSmellTaste: true };
const FEBRILE = { birthdate: '1962-04-15', gender: 'male', temperature: '38.6', heartRate: '104', systolicBP: '128', diastolicBP: '84', hasCough: true, hasHeadaches: false, canSmellTaste: true };

/* ------------------------------------------------------------------ recording */
function add(id, iface, expectation, level, pass, observed) {
  record.checks = record.checks.filter((c) => c.id !== id);
  record.checks.push({ id, iface, expectation, level, pass: Boolean(pass), observed: String(observed).slice(0, 600) });
  console.log(`${pass ? 'PASS' : level === 'finding' ? 'NOTE' : 'FAIL'} ${id} ${expectation} :: ${String(observed).slice(0, 200)}`);
}
async function check(id, iface, expectation, level, fn) {
  try {
    const out = await fn();
    add(id, iface, expectation, level, out.pass, out.observed);
    return out;
  } catch (error) {
    add(id, iface, expectation, level, false, 'error: ' + String(error && error.message ? error.message : error).split('\n')[0]);
    return { pass: false, error };
  }
}

/* ------------------------------------------------------------------ helpers */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
/** A valid grayscale PNG of the given size, used for the image that C.3 must reject (smallest side under 64 px). */
function makePng(width, height) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((width + 1) * height, 0x40);
  for (let y = 0; y < height; y++) raw[y * (width + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const tinyPath = path.join(OUT, 'too-small-32x32.png');
fs.writeFileSync(tinyPath, makePng(32, 32));

function ageFrom(birthdate) {
  const b = new Date(birthdate + 'T00:00:00Z'), now = new Date();
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}

async function json(response) { try { return await response.json(); } catch { return null; } }
function post(endpoint, body, headers = {}) {
  return fetch(API + endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), redirect: 'error' });
}
function form(fields, image) {
  const body = new FormData();
  if (image) body.append('image', new Blob([image.bytes], { type: image.type || 'image/png' }), image.name);
  for (const [k, v] of Object.entries(fields)) body.append(k, String(v));
  return body;
}
function upload(token, fields, image) {
  return fetch(API + UPLOAD, { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: form(fields, image), redirect: 'error' });
}

/** The 201 body against contracts/api-v1.yaml (UploadScanResult) and the rules F.3 states for it. */
function contractViolations(body, ctx) {
  const v = [];
  const need = ['predictions', 'topPrediction', 'severity', 'imageModel', 'explanation', 'modelVersion', 'indeterminate'];
  for (const k of need) if (!(k in (body || {}))) v.push('missing ' + k);
  if (v.length) return v;
  const p = body.predictions;
  if (!Array.isArray(p) || p.length !== 3) v.push('predictions is not 3 items');
  else {
    const labels = p.map((x) => x.label).sort().join(',');
    if (labels !== 'Covid-19,Normal,Pneumonia') v.push('labels ' + labels);
    p.forEach((x) => { if (typeof x.confidence !== 'number' || x.confidence < 0 || x.confidence > 1) v.push(`confidence ${x.label}=${x.confidence}`); });
    for (let i = 1; i < p.length; i++) if (p[i].confidence > p[i - 1].confidence) v.push('predictions not ranked');
    p.filter((x) => x.label !== 'Normal').forEach((x) => { if (x.confidence > 0.95) v.push(`${x.label} above the 0.95 cap`); });
    const tied = p[0].confidence === p[1].confidence, capped = p[0].label !== 'Normal' && p[0].confidence === 0.95;
    if (body.indeterminate !== (tied || capped)) v.push(`indeterminate=${body.indeterminate} but tie=${tied}, cap=${capped}`);
    if (body.indeterminate ? body.topPrediction !== null : !(body.topPrediction && body.topPrediction.label === p[0].label && body.topPrediction.confidence === p[0].confidence)) v.push('topPrediction does not follow the indeterminate rule');
  }
  if (typeof body.indeterminate !== 'boolean') v.push('indeterminate is not boolean');
  if (!['High', 'Moderate', 'Low'].includes(body.severity)) v.push('severity ' + body.severity);
  const im = body.imageModel || {};
  if (!['Pneumonia', 'Normal'].includes(im.label) || typeof im.confidence !== 'number' || im.threshold !== 0.5) v.push('imageModel ' + JSON.stringify(im));
  const e = body.explanation || {};
  for (const k of ['summary', 'image_finding', 'caveat']) if (typeof e[k] !== 'string' || !e[k]) v.push('explanation.' + k);
  if (!Array.isArray(e.contributing_factors)) v.push('explanation.contributing_factors');
  if (body.modelVersion !== 'cnn-pneumonia-v1') v.push('modelVersion ' + body.modelVersion);
  if (Number.isNaN(Date.parse(body.processedAt))) v.push('processedAt ' + body.processedAt);
  const steps = JSON.stringify(body.analysisStatus);
  if (steps !== JSON.stringify([['F.3.1', 'done'], ['F.3.2', 'done'], ['F.3.3', 'available'], ['F.3.4', 'done']])) v.push('analysisStatus ' + steps);
  if (ctx && body.age !== ageFrom(ctx.birthdate)) v.push(`age ${body.age}, expected ${ageFrom(ctx.birthdate)}`);
  return v;
}
function brief(body) {
  if (!body || !Array.isArray(body.predictions)) return JSON.stringify(body).slice(0, 200);
  return `image ${body.imageModel.label} ${body.imageModel.confidence}; ${body.predictions.map((x) => x.label + ' ' + x.confidence).join(', ')}; severity ${body.severity}; indeterminate ${body.indeterminate}`;
}

/* ------------------------------------------------------------------ API level */
async function apiChecks() {
  const user = 'p5api_' + randomBytes(5).toString('hex');
  const password = randomBytes(18).toString('hex') + 'Aa1!';

  await check('A1', 'IF.AUTH', 'POST /auth/signup/ creates an account: 201, id and username returned, no password in the body', 'required', async () => {
    const r = await post('/auth/signup/', { username: user, email: user + '@example.test', password });
    const b = await json(r);
    return { pass: r.status === 201 && b && b.username === user && Number.isInteger(b.id) && !('password' in b), observed: `HTTP ${r.status}, keys ${b ? Object.keys(b).join(',') : 'none'}` };
  });
  await check('A2', 'IF.AUTH', 'A duplicate username is refused: 400 with a username field error', 'required', async () => {
    const r = await post('/auth/signup/', { username: user, email: 'x@example.test', password });
    const b = await json(r);
    return { pass: r.status === 400 && b && Array.isArray(b.username), observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('A3', 'IF.AUTH', 'A weak password is refused: 400 with a password field error', 'required', async () => {
    const r = await post('/auth/signup/', { username: user + 'w', email: 'w@example.test', password: '12345678' });
    const b = await json(r);
    return { pass: r.status === 400 && b && Array.isArray(b.password), observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  let token = '';
  await check('A4', 'IF.AUTH', 'POST /auth/login/ returns 200 with access_token and refresh_token (JWT)', 'required', async () => {
    const r = await post('/auth/login/', { username: user, password });
    const b = await json(r);
    token = (b && b.access_token) || '';
    return { pass: r.status === 200 && token.split('.').length === 3 && typeof b.refresh_token === 'string', observed: `HTTP ${r.status}, keys ${b ? Object.keys(b).join(',') : 'none'}` };
  });
  await check('A5', 'IF.AUTH', 'A wrong password is refused: 401 with an error field', 'required', async () => {
    const r = await post('/auth/login/', { username: user, password: password + 'x' });
    const b = await json(r);
    return { pass: r.status === 401 && b && typeof b.error === 'string', observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('A6', 'IF.AUTH', 'GET /auth/profile/ returns the user with a token (200) and refuses without one (401)', 'required', async () => {
    const ok = await fetch(API + '/auth/profile/', { headers: { Authorization: 'Bearer ' + token } });
    const b = await json(ok);
    const no = await fetch(API + '/auth/profile/');
    return { pass: ok.status === 200 && b && b.username === user && no.status === 401, observed: `with token HTTP ${ok.status}, without HTTP ${no.status}` };
  });

  const first = { name: samples[0].name, bytes: fs.readFileSync(samples[0].file) };
  await check('U1', 'IF.ANALYSIS', 'A request with no token is refused: 401 (F.0.1, SR12)', 'required', async () => {
    const r = await upload('', CALM, first);
    return { pass: r.status === 401, observed: `HTTP ${r.status}` };
  });
  await check('U2', 'IF.ANALYSIS', 'A request with no image is refused: 400 with an error message', 'required', async () => {
    const r = await upload(token, CALM, null); const b = await json(r);
    return { pass: r.status === 400 && b && /image/i.test(b.error || ''), observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('U3', 'IF.ANALYSIS', 'A request with no birthdate is refused: 400', 'required', async () => {
    const { birthdate, ...rest } = CALM;
    const r = await upload(token, rest, first); const b = await json(r);
    return { pass: r.status === 400 && b && /birthdate/i.test(b.error || ''), observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('U4', 'IF.ANALYSIS', 'A birthdate that is not a date is refused: 400', 'required', async () => {
    const r = await upload(token, { ...CALM, birthdate: 'not-a-date' }, first); const b = await json(r);
    return { pass: r.status === 400, observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('U5', 'IF.ANALYSIS', 'A vital sign that is not a number is refused: 400', 'required', async () => {
    const r = await upload(token, { ...CALM, temperature: 'warm' }, first); const b = await json(r);
    return { pass: r.status === 400, observed: `HTTP ${r.status} ${JSON.stringify(b)}` };
  });
  await check('U6', 'IF.ANALYSIS', 'GET is not allowed on the analysis endpoint: 405', 'required', async () => {
    const r = await fetch(API + UPLOAD, { headers: { Authorization: 'Bearer ' + token } });
    return { pass: r.status === 405, observed: `HTTP ${r.status}` };
  });

  // Format, type and units of the 201 body for every sample film, and the time each request takes.
  const ms = [];
  for (const [i, s] of samples.entries()) {
    await check('U7.' + (i + 1), 'IF.ANALYSIS', `${s.name} with the calm context returns 201 and a body that matches the contract`, 'required', async () => {
      const t0 = performance.now();
      const r = await upload(token, CALM, { name: s.name, bytes: fs.readFileSync(s.file) });
      const elapsed = performance.now() - t0;
      const b = await json(r);
      const v = r.status === 201 ? contractViolations(b, CALM) : ['HTTP ' + r.status];
      ms.push(elapsed);
      record.samples = record.samples.filter((x) => !(x.sample === s.name && x.context === 'calm'));
      record.samples.push({ sample: s.name, context: 'calm', status: r.status, ms: Math.round(elapsed), imageModel: b && b.imageModel, predictions: b && b.predictions, severity: b && b.severity, indeterminate: b && b.indeterminate, summary: b && b.explanation && b.explanation.summary });
      return { pass: v.length === 0, observed: v.length ? v.join('; ') : `${Math.round(elapsed)} ms; ${brief(b)}` };
    });
  }
  record.timings.apiFirstRequestMs = Math.round(ms[0] || 0);
  record.timings.apiWarmRequestsMs = ms.slice(1).map((x) => Math.round(x));

  await check('U8', 'IF.ANALYSIS', 'Timing: every request above finished inside the 60 s limit of C.3 (SR2). The model is loaded when the service starts, so the first request is the first inference', 'required', async () => {
    return { pass: ms.length === samples.length && ms.every((x) => x < 60000), observed: `first ${Math.round(ms[0])} ms, then ${ms.slice(1).map((x) => Math.round(x)).join(', ')} ms` };
  });
  await check('S1', 'IF.ANALYSIS', 'Sample data: the repository films include one the image model reads as positive, so a positive case can be demonstrated', 'finding', async () => {
    const read = record.samples.filter((x) => x.imageModel);
    if (!read.length) return { pass: false, observed: 'no sample film returned a result, so this could not be judged' };
    const positive = read.filter((x) => x.imageModel.label !== 'Normal').map((x) => x.sample);
    return { pass: positive.length > 0, observed: positive.length ? `read as positive: ${positive.join(', ')}` : `none of the ${samples.length} films in frontend/assets/x-ray-images is read as positive, so a positive image result cannot be shown from repository data` };
  });
  await check('U9', 'IF.ANALYSIS', 'The same film and context give the same result twice', 'required', async () => {
    const one = await json(await upload(token, CALM, first)); const two = await json(await upload(token, CALM, first));
    const same = JSON.stringify(one.predictions) === JSON.stringify(two.predictions) && one.indeterminate === two.indeterminate;
    return { pass: same, observed: brief(two) };
  });
  await check('U10', 'IF.ANALYSIS', 'The febrile context returns 201 and a body that matches the contract', 'required', async () => {
    const r = await upload(token, FEBRILE, first); const b = await json(r);
    const v = r.status === 201 ? contractViolations(b, FEBRILE) : ['HTTP ' + r.status];
    record.samples = record.samples.filter((x) => !(x.sample === first.name && x.context === 'febrile'));
    record.samples.push({ sample: first.name, context: 'febrile', status: r.status, imageModel: b && b.imageModel, predictions: b && b.predictions, severity: b && b.severity, indeterminate: b && b.indeterminate, summary: b && b.explanation && b.explanation.summary });
    return { pass: v.length === 0, observed: v.length ? v.join('; ') : brief(b) };
  });
  await check('U11', 'IF.ANALYSIS', 'Absence: a film under 64 px takes the F.3.3 Unavailable branch: 503, IO.12 notice, F.3.1 failed, no predictions', 'required', async () => {
    const r = await upload(token, CALM, { name: 'too-small.png', bytes: fs.readFileSync(tinyPath) }); const b = await json(r);
    const n = (b && b.analysisUnavailable) || {};
    const steps = JSON.stringify(b && b.analysisStatus);
    const ok = r.status === 503 && n.message === UNAVAILABLE && b.error === UNAVAILABLE && typeof n.reason === 'string' && typeof n.elapsedSeconds === 'number' && steps === JSON.stringify([['F.3.1', 'failed'], ['F.3.3', 'unavailable']]) && !('predictions' in b);
    return { pass: ok, observed: `HTTP ${r.status}; reason: ${n.reason}; steps ${steps}` };
  });
  await check('U12', 'IF.ANALYSIS', 'Absence: a file that is not an image is not analysed: 503 and the IO.12 notice, never a result', 'required', async () => {
    const r = await upload(token, CALM, { name: 'notes.png', bytes: Buffer.from('this is not an image'), type: 'image/png' }); const b = await json(r);
    return { pass: r.status === 503 && b && b.analysisUnavailable && !('predictions' in b), observed: `HTTP ${r.status}; ${b && b.analysisUnavailable ? b.analysisUnavailable.reason : JSON.stringify(b)}` };
  });
  await check('U13', 'IF.ANALYSIS', 'Missing vitals: the service fills its defaults (37.0 C, 75 bpm, 120/80) and still returns a result', 'finding', async () => {
    const r = await upload(token, { birthdate: CALM.birthdate }, first); const b = await json(r);
    return { pass: r.status === 201, observed: `HTTP ${r.status}; ${brief(b)}. The service does not report that it used defaults.` };
  });
  await check('U14', 'IF.ANALYSIS', 'Units: a temperature typed in Fahrenheit (98.6, a normal reading) is refused or flagged', 'finding', async () => {
    const r = await upload(token, { ...CALM, temperature: '98.6' }, first); const b = await json(r);
    return { pass: r.status === 400, observed: `HTTP ${r.status}; ${brief(b)}. Neither side checks the range, so the value is read as 98.6 degrees Celsius.` };
  });

  const preflight = async (origin) => {
    const r = await fetch(API + UPLOAD, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization' } });
    return r.headers.get('access-control-allow-origin');
  };
  await check('C1', 'IF.ANALYSIS', 'CORS: the workspace origin http://localhost:3000 is allowed and an unknown origin is not', 'required', async () => {
    const ok = await preflight('http://localhost:3000'); const no = await preflight('http://unknown.example');
    return { pass: ok === 'http://localhost:3000' && !no, observed: `localhost:3000 -> ${ok}; unknown.example -> ${no}` };
  });
  await check('C2', 'IF.ANALYSIS', 'CORS: the same workspace opened as http://127.0.0.1:3000 is not an allowed origin by default', 'finding', async () => {
    const no = await preflight('http://127.0.0.1:3000');
    return { pass: !no, observed: `127.0.0.1:3000 -> ${no}. Open the workspace as localhost, or add the origin to CORS_ALLOWED_ORIGINS.` };
  });
}

/* ------------------------------------------------------------------ UI level */
async function fillContext(page, ctx) {
  await page.getByText('Add patient context').waitFor();
  await page.fill('#birthdate', ctx.birthdate);
  await page.selectOption('#gender', ctx.gender);
  await page.fill('#temperature', ctx.temperature);
  await page.fill('#heartRate', ctx.heartRate);
  await page.fill('#systolicBP', ctx.systolicBP);
  await page.fill('#diastolicBP', ctx.diastolicBP);
  await page.setChecked('#hasCough', ctx.hasCough);
  await page.setChecked('#hasHeadaches', ctx.hasHeadaches);
  await page.setChecked('#canSmellTaste', ctx.canSmellTaste);
  await page.getByRole('button', { name: 'Save patient context' }).click();
  await page.getByText('Patient context saved').waitFor();
}
/** Steps UC.1.1 to UC.1.9 in the workspace: film, context, review, submit. Returns what went over the wire. */
async function submitCase(page, file, ctx, responseTimeout = 70000) {
  await page.goto(`${BASE}/analyze`, { waitUntil: 'networkidle' });
  await page.getByText('Add diagnostic imaging').waitFor();
  await page.setInputFiles('input[type="file"]', file);
  await page.getByRole('img', { name: 'X-ray preview', exact: true }).waitFor();
  const acceptedAt = performance.now();
  await page.getByRole('button', { name: /Continue to patient context/ }).click();
  await fillContext(page, ctx);
  await page.getByRole('button', { name: /Review case/ }).click();
  await page.getByText('Review before analysis').waitFor();

  const sent = [];
  const onRequest = (request) => { if (request.url() === BROWSER_API + UPLOAD && request.method() === 'POST') sent.push(request); };
  page.on('request', onRequest);
  const responsePromise = page.waitForResponse((r) => r.url() === BROWSER_API + UPLOAD && r.request().method() === 'POST', { timeout: responseTimeout }).catch(() => null);
  await page.getByRole('button', { name: /Run clinical analysis/ }).click();
  const response = await responsePromise;
  let status = null, payload = null;
  if (response) { status = response.status(); try { payload = await response.json(); } catch { payload = null; } }
  await page.waitForTimeout(1500);
  page.off('request', onRequest);
  // The form fields are read from the page (see the init script in main): Chromium does not expose a multipart body that carries a file.
  const seen = await page.evaluate(() => (window.__deepseeUploads || []).slice(-1)[0] || null).catch(() => null);
  const fields = seen ? seen.fields : [];
  const auth = sent.length ? Boolean((await sent[0].allHeaders()).authorization) : false;
  return { status, payload, requests: sent.length, fields, auth, acceptedAt };
}

async function uiChecks(page, context) {
  const user = 'p5ui_' + randomBytes(5).toString('hex');
  const password = randomBytes(18).toString('hex') + 'Aa1!';
  const shot = (name) => page.screenshot({ path: path.join(OUT, name), fullPage: true }).catch(() => {});

  await check('W1', 'IF.DISPLAY', 'The built workspace is in connected mode: the header shows local processing, not demo mode', 'required', async () => {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    const local = await page.getByText('Local processing').first().isVisible().catch(() => false);
    const demo = await page.getByText(/Demo mode/).first().isVisible().catch(() => false);
    return { pass: local && !demo, observed: `"Local processing" visible: ${local}; "Demo mode" visible: ${demo}` };
  });

  await check('W2', 'IF.AUTH', 'Registering in the workspace calls POST /auth/signup/ and the service answers 201', 'required', async () => {
    await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
    await page.fill('#username', user);
    await page.fill('#email', user + '@example.test');
    await page.fill('#password', password);
    await page.fill('#confirmPassword', password);
    const responsePromise = page.waitForResponse((r) => r.url() === BROWSER_API + '/auth/signup/', { timeout: 20000 });
    await page.locator('button[type="submit"]').click();
    const r = await responsePromise;
    await page.waitForTimeout(1500);
    return { pass: r.status() === 201, observed: `HTTP ${r.status()}; now at ${new URL(page.url()).pathname}` };
  });

  await check('W3', 'IF.AUTH', 'Signing in calls POST /auth/login/, stores the token, and opens the workspace', 'required', async () => {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await page.fill('#username', user);
    await page.fill('#password', password);
    const responsePromise = page.waitForResponse((r) => r.url() === BROWSER_API + '/auth/login/', { timeout: 20000 });
    await page.getByRole('button', { name: 'Sign in' }).click();
    const r = await responsePromise;
    await page.waitForURL('**/analyze', { timeout: 15000 });
    const stored = await page.evaluate(() => { try { return Boolean(JSON.parse(localStorage.getItem('authTokens')).access_token); } catch { return false; } });
    return { pass: r.status() === 200 && stored, observed: `HTTP ${r.status()}; token stored: ${stored}; at ${new URL(page.url()).pathname}` };
  });
  page.setDefaultTimeout(20000);

  // ---- UC.1 primary path
  let run = null;
  await check('W4', 'IF.ANALYSIS', 'UC.1: the workspace sends one authenticated multipart request with the film and every context field', 'required', async () => {
    run = await submitCase(page, samples[0].file, CALM);
    const want = ['image', 'birthdate', 'gender', 'systolicBP', 'diastolicBP', 'temperature', 'heartRate', 'hasCough', 'hasHeadaches', 'canSmellTaste'];
    const missing = want.filter((f) => !run.fields.includes(f));
    return { pass: run.status === 201 && run.requests === 1 && run.auth && missing.length === 0, observed: `HTTP ${run.status}; requests ${run.requests}; bearer token ${run.auth}; fields ${run.fields.join(',')}${missing.length ? '; missing ' + missing.join(',') : ''}` };
  });
  await check('W5', 'IF.ANALYSIS', 'The contract field examId is sent by the workspace', 'finding', async () => {
    const has = Boolean(run && run.fields.includes('examId'));
    return { pass: has, observed: has ? 'examId sent' : 'examId is in the contract and read by the service, but the workspace never sends it, so IO.5 reaches F.3 with an empty exam ID' };
  });
  await check('W6', 'IF.DISPLAY', 'UC.1: the result screen opens and shows the film that was submitted', 'required', async () => {
    await page.waitForURL('**/result', { timeout: 60000 });
    await page.getByRole('heading', { name: 'Ranked differential', exact: true }).waitFor({ timeout: 60000 });
    record.timings.uiAcceptanceToDisplayMs = Math.round(performance.now() - run.acceptedAt);
    const src = await page.getByRole('img', { name: 'Chest X-ray under review' }).first().getAttribute('src');
    const hash = await page.evaluate(async (url) => {
      const data = await (await fetch(url)).arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }, src);
    await shot('01-uc1-result.png');
    return { pass: hash === samples[0].sha256, observed: `displayed film SHA-256 ${hash.slice(0, 12)}, submitted ${samples[0].sha256.slice(0, 12)}; acceptance to display ${record.timings.uiAcceptanceToDisplayMs} ms` };
  });
  await check('W7', 'IF.DISPLAY', 'The screen shows what the API returned (IO.8): the leading finding and its score, or the indeterminate notice with the ranking withheld', 'required', async () => {
    const p = run.payload, text = await page.locator('body').innerText();
    if (p.indeterminate) {
      const ok = /Indeterminate analysis result/i.test(text) && /Ranking withheld because the result is indeterminate/i.test(text);
      return { pass: ok, observed: `API: indeterminate. Screen shows the indeterminate notice and withholds the ranking: ${ok}` };
    }
    const top = p.predictions[0], pct = Math.round(top.confidence * 100) + '%';
    const ok = text.toLowerCase().includes(top.label.toLowerCase()) && text.includes(pct);
    return { pass: ok, observed: `API: ${top.label} ${top.confidence}. Screen shows "${top.label}" and "${pct}": ${ok}` };
  });
  await check('W8', 'IF.DISPLAY', 'The screen shows the explanation the API returned (IO.9, SR1): the image finding and the caveat', 'required', async () => {
    const e = run.payload.explanation, text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    const ok = text.includes(e.image_finding) && text.includes(e.caveat);
    return { pass: ok, observed: ok ? `shown: "${e.image_finding}"` : `not shown: "${e.image_finding}"` };
  });
  await check('W9', 'IF.DISPLAY', 'The clinical responsibility notice is on the result screen (SR16)', 'required', async () => {
    const ok = await page.getByText('The clinician remains responsible for interpretation, diagnosis, orders, and treatment decisions.').isVisible();
    return { pass: ok, observed: `notice visible: ${ok}` };
  });
  await check('W10', 'IF.DISPLAY', 'The overlay on the film is labelled as not coming from the model', 'required', async () => {
    if (run.payload.indeterminate) return { pass: true, observed: 'indeterminate result: no overlay is drawn' };
    const ok = await page.getByText('It does not come from the model').isVisible();
    return { pass: ok, observed: `label visible: ${ok}. The overlay is a brightness map drawn in the browser (stub).` };
  });
  await check('W11', 'IF.RECORD', 'UC.1: the clinician records a decision and it is kept with the case (F.5)', 'required', async () => {
    const option = run.payload.indeterminate ? /^Indeterminate/ : /^Accept suggestion/;
    await page.getByRole('button', { name: option }).first().click();
    await page.fill('#decision-note', 'Integration run. Synthetic case.');
    await page.getByRole('button', { name: 'Record decision' }).click();
    await page.getByText(/^Recorded /).first().waitFor();
    const saved = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        const value = localStorage.getItem(localStorage.key(i)) || '';
        if (value.includes('Integration run. Synthetic case.')) return localStorage.key(i);
      }
      return '';
    });
    await shot('02-uc1-decision.png');
    return { pass: Boolean(saved), observed: saved ? `decision stored in browser storage under "${saved}" (not sent to the service)` : 'decision not found in browser storage' };
  });
  await check('W12', 'IF.RECORD', 'UC.1: the saved review appears in the review list (F.6)', 'required', async () => {
    await page.goto(`${BASE}/cases`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Saved on this workstation' }).waitFor();
    const n = await page.getByText('Open review').count();
    await shot('03-saved-reviews.png');
    return { pass: n >= 1, observed: `${n} saved review(s) listed` };
  });

  // ---- error and absence conditions through the UI
  await check('W13', 'IF.DISPLAY', 'Absence: when the service answers 503 (film not accepted) the workspace shows the IO.12 notice, stays on the case, and does not retry (SR13)', 'required', async () => {
    const r = await submitCase(page, tinyPath, CALM);
    const notice = await page.getByText(UNAVAILABLE).isVisible();
    const at = new URL(page.url()).pathname;
    await shot('04-unavailable.png');
    return { pass: r.status === 503 && r.requests === 1 && notice && at === '/analyze', observed: `HTTP ${r.status}; requests ${r.requests}; notice visible: ${notice}; at ${at}` };
  });
  await check('W14', 'IF.DISPLAY', 'The febrile context through the workspace: the screen follows the API (indeterminate notice, or the leading finding)', 'required', async () => {
    const r = await submitCase(page, samples[0].file, FEBRILE);
    await page.waitForURL('**/result', { timeout: 60000 });
    await page.getByRole('heading', { name: 'Ranked differential', exact: true }).waitFor({ timeout: 60000 });
    const text = await page.locator('body').innerText();
    await shot('05-febrile-result.png');
    if (r.payload.indeterminate) {
      const ok = /Indeterminate analysis result/i.test(text) && /Ranking withheld/i.test(text) && !/is the leading model suggestion/i.test(text);
      return { pass: ok, observed: `API: ${brief(r.payload)}. Screen withholds the leading suggestion: ${ok}` };
    }
    const top = r.payload.predictions[0];
    return { pass: text.toLowerCase().includes(top.label.toLowerCase()), observed: `API: ${brief(r.payload)}. Screen shows ${top.label}` };
  });
  await check('W15', 'IF.DISPLAY', 'Error: with a sign in the service rejects (401) the workspace asks the clinician to sign in again and does not call it an analysis failure', 'required', async () => {
    await page.evaluate(() => localStorage.setItem('authTokens', JSON.stringify({ access_token: 'not.a.valid-token', refresh_token: 'x' })));
    const r = await submitCase(page, samples[0].file, CALM);
    const ask = await page.getByText(/Sign in again/).isVisible();
    const wrong = await page.getByText(UNAVAILABLE).isVisible();
    await shot('06-rejected-sign-in.png');
    return { pass: r.status === 401 && ask && !wrong, observed: `HTTP ${r.status}; "sign in again" visible: ${ask}; unavailable notice visible: ${wrong}` };
  });
}

async function backendDownChecks(page) {
  // The service is stopped. A session that was signed in earlier tries to run an analysis.
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('authTokens', JSON.stringify({ access_token: 'earlier.session.token', refresh_token: 'x' }));
    localStorage.setItem('authToken', 'earlier.session.token');
    localStorage.setItem('userData', JSON.stringify({ username: 'earlier_session' }));
  });
  await check('X1', 'IF.DISPLAY', 'Absence: with the analysis service stopped the workspace shows the IO.12 notice, shows no result, and does not fall back to the mock model (SR13)', 'required', async () => {
    const r = await submitCase(page, samples[0].file, CALM, 15000);
    const notice = await page.getByText(UNAVAILABLE).isVisible();
    const at = new URL(page.url()).pathname;
    const stored = await page.evaluate(() => sessionStorage.getItem('xrayResult'));
    await page.screenshot({ path: path.join(OUT, '07-service-stopped.png'), fullPage: true }).catch(() => {});
    return { pass: r.status === null && notice && at === '/analyze' && !stored, observed: `response: ${r.status === null ? 'none (connection refused)' : 'HTTP ' + r.status}; notice visible: ${notice}; at ${at}; result stored: ${Boolean(stored)}` };
  });
}

/* ------------------------------------------------------------------ report */
function writeReport() {
  record.finishedAt = new Date().toISOString();
  fs.writeFileSync(RESULTS, JSON.stringify(record, null, 2) + '\n');
  const required = record.checks.filter((c) => c.level === 'required');
  const failed = required.filter((c) => !c.pass);
  const cell = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
  const lines = [
    '# DeepSee integrated build: REST API and front end interface verification',
    '',
    `Run finished ${record.finishedAt}. Commit ${process.env.GITHUB_SHA || 'local'}. ${required.length - failed.length} of ${required.length} required checks passed; ${record.checks.length - required.length} findings recorded.`,
    '',
    '| ID | Interface | Expected | Result | Observed |',
    '| --- | --- | --- | --- | --- |',
    ...record.checks.map((c) => `| ${c.id} | ${c.iface} | ${cell(c.expectation)} | ${c.level === 'finding' ? 'Finding' : c.pass ? 'Pass' : 'FAIL'} | ${cell(c.observed)} |`),
    '',
    '## What the service returned for the sample films',
    '',
    '| Film | Context | HTTP | Time (ms) | Image model | Ranked result | Severity | Indeterminate |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...record.samples.map((s) => `| ${s.sample} | ${s.context} | ${s.status} | ${s.ms ?? ''} | ${s.imageModel ? s.imageModel.label + ' ' + s.imageModel.confidence : ''} | ${Array.isArray(s.predictions) ? s.predictions.map((p) => p.label + ' ' + p.confidence).join(', ') : ''} | ${s.severity ?? ''} | ${s.indeterminate ?? ''} |`),
    '',
    `Timings: ${JSON.stringify(record.timings)}`,
    '',
  ];
  fs.writeFileSync(path.join(OUT, 'interface-verification.md'), lines.join('\n'));
  console.log('=====DEEPSEE_EVIDENCE_JSON_START=====');
  console.log(JSON.stringify(record));
  console.log('=====DEEPSEE_EVIDENCE_JSON_END=====');
  return failed;
}

let browser;
(async () => {
  if (PHASE === 'integrated') await apiChecks();
  if (process.env.API_ONLY === '1') {
    const failedApi = writeReport();
    if (failedApi.length) process.exitCode = 1;
    return;
  }
  const { chromium } = require('playwright');
  browser = await chromium.launch(process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH, headless: true } : { headless: true });
  record.browser = 'Chromium ' + browser.version();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  // Record the fields of every analysis request the workspace builds, before it is sent.
  await context.addInitScript(() => {
    const original = window.fetch;
    window.__deepseeUploads = [];
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : input && input.url;
        if (init && init.body instanceof FormData && /\/api\/upload-scan$/.test(String(url))) {
          window.__deepseeUploads.push({ fields: Array.from(new Set(Array.from(init.body.keys()))) });
        }
      } catch (e) { /* recording only */ }
      return original.apply(this, arguments);
    };
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e).split('\n')[0]));
  if (PHASE === 'integrated') await uiChecks(page, context);
  else await backendDownChecks(page);
  if (consoleErrors.length) record.notes.push(`${PHASE}: page errors: ${Array.from(new Set(consoleErrors)).slice(0, 5).join(' / ')}`);
  await browser.close();
  const failed = writeReport();
  if (failed.length) {
    console.error(`${failed.length} required check(s) failed: ${failed.map((c) => c.id).join(', ')}`);
    process.exitCode = 1;
  }
})().catch(async (error) => {
  if (browser) await browser.close().catch(() => {});
  console.error(error);
  try { record.notes.push('script error: ' + String(error).split('\n')[0]); writeReport(); } catch { /* ignore */ }
  process.exitCode = 1;
});
