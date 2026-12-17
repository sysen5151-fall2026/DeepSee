/* DeepSee local demo v2: screens and workflow F.0.1, F.1 to F.6, records, reports, model view. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmtTime = function (iso) { var d = new Date(iso); return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }); };

  var S = {
    user: null, step: 1, maxStep: 1, caseId: null, confirmed: null, run: null, runId: 0,
    running: false, viewed: false, decision: null, saved: null, path: null, editedInputs: false,
    ptab: "review", peerSel: null, shareRec: null, shareN: 1, peerFlash: ""
  };
  var sessionKey = "deepsee-local-demo-v2-user";

  /* ---------------- Views ---------------- */
  var VIEWS = ["signin", "work", "peer", "records", "reports", "model", "asbuilt", "about"];
  var HEAD = { signin: "signin-title", work: "work-title", peer: "peer-title", records: "records-title", reports: "reports-title", model: "model-title", asbuilt: "asbuilt-title", about: "about-title" };
  function show(v) {
    VIEWS.forEach(function (x) { $("view-" + x).hidden = x !== v; });
    document.querySelectorAll(".nav-link").forEach(function (a) {
      if (a.getAttribute("data-nav") === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    var h = $(HEAD[v]); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }
  function route() {
    var v = (location.hash || "#work").slice(1);
    if (VIEWS.indexOf(v) === -1) v = "work";
    if (!S.user && v !== "about" && v !== "model" && v !== "asbuilt") v = "signin";
    if (S.user && v === "signin") v = "work";
    if (v === "work") renderWork();
    if (v === "peer") renderPeer();
    if (v === "records") renderRecords();
    if (v === "reports") renderReports();
    show(v);
  }
  function go(v) { if (location.hash === "#" + v) route(); else location.hash = v; }

  /* ---------------- F.0.1 sign in ---------------- */
  function renderSignin() {
    $("user-list").innerHTML = DS.USERS.map(function (u) {
      var r = DS.ROLES[u.role];
      return '<button type="button" class="user-btn" data-user="' + u.id + '"><svg class="ic"><use href="#i-user"/></svg><span><strong>' + esc(u.name) + '</strong><small>' + esc(r.label) + '</small></span><svg class="ic"><use href="#i-right"/></svg></button>';
    }).join("");
    var yes = '<span class="yes">Yes</span>', no = '<span class="no">No</span>';
    $("access-matrix").innerHTML = "<thead><tr><th>Role</th><th>Open cases and run analysis</th><th>Finalize interpretation (SR5)</th><th>Operational reports (SR10)</th><th>Cross hospital peer review (proposed)</th></tr></thead><tbody>" +
      Object.keys(DS.ROLES).map(function (k) { var r = DS.ROLES[k]; return "<tr><td>" + esc(r.label) + "</td><td>" + (r.canReview ? yes : no) + "</td><td>" + (r.canFinalize ? yes : no) + "</td><td>" + (r.canReport ? yes : no) + "</td><td>" + (r.canPeer ? yes : no) + "</td></tr>"; }).join("") + "</tbody>";
  }
  function signIn(id) {
    S.user = DS.USERS.filter(function (u) { return u.id === id; })[0];
    try { sessionStorage.setItem(sessionKey, id); } catch (e) { /* ignore */ }
    DS.store.audit(S.user, "", "sign_in", "Signed in as " + DS.ROLES[S.user.role].label);
    updateUserChip();
    go(DS.ROLES[S.user.role].canReview ? "work" : "reports");
  }
  function signOut() {
    if (S.user) DS.store.audit(S.user, "", "sign_out", "Signed out");
    S.user = null; resetCase(); S.ptab = "review"; S.peerSel = null; S.shareRec = null; S.shareN = 1; S.peerFlash = "";
    try { sessionStorage.removeItem(sessionKey); } catch (e) { /* ignore */ }
    updateUserChip(); go("signin");
  }
  function updateUserChip() {
    var on = !!S.user;
    $("user-chip").hidden = !on; $("btn-signout").hidden = !on;
    if (on) { $("user-name").textContent = S.user.name; $("user-role").textContent = DS.ROLES[S.user.role].label; }
  }
  function role() { return S.user ? DS.ROLES[S.user.role] : {}; }

  /* ---------------- Workspace ---------------- */
  var STEP_IDX = ["F.1", "F.2", "F.3", "F.4", "F.5", "F.6"];
  function L1(i) { return DS.FIRST_LEVEL[i - 1]; }
  function chips(items) {
    return items.map(function (c) { return '<span class="tchip tchip-' + c[0] + '">' + esc(c[1]) + "</span>"; }).join("");
  }
  function renderStepper() {
    $("stepper").innerHTML = DS.FIRST_LEVEL.map(function (r, k) {
      var i = k + 1, locked = i > S.maxStep;
      return '<button type="button" class="step-btn' + (i < S.step ? " done" : "") + '" data-step="' + i + '"' + (i === S.step ? ' aria-current="step"' : "") + (locked ? " disabled" : "") + ' role="listitem">' +
        '<span class="sb-ic sb-num">' + r.f + '</span><span><strong>' + esc(r.fn) + '</strong><small>' + r.p + " " + esc(r.asset) + "</small></span></button>";
    }).join("");
  }
  function showStep(n) {
    if (n > S.maxStep) return;
    S.step = n;
    for (var i = 1; i <= 6; i++) $("step-" + i).hidden = i !== n;
    var r = L1(n);
    $("step-label").textContent = "Step " + n + " of 6 · " + r.p + " " + r.asset;
    $("step-title").textContent = r.f + " " + r.fn;
    $("step-trace").innerHTML = chips([["f", r.f + " " + r.fn], ["p", r.p + " " + r.asset + " · Asset ID " + r.assetId], ["io", r.io], ["sr", r.sr]]);
    renderStepper();
    if (n === 2) fillForm();
    if (n === 3) prepF3();
    if (n === 4) renderF4();
    if (n === 5) renderF5();
    if (n === 6) renderF6();
    var t = $("step-title"); t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true });
    var main = document.querySelector(".ws-main"); if (main && main.getBoundingClientRect().top < 70) window.scrollTo(0, 0);
  }
  function unlock(n) { if (n > S.maxStep) S.maxStep = n; }
  function curCase() { return DS.CASES.filter(function (c) { return c.id === S.caseId; })[0]; }

  function renderWork() {
    var can = role().canReview;
    $("work-denied").hidden = !!can; $("work-grid").hidden = !can;
    if (!can) { DS.store.audit(S.user, "", "access_denied", "Workspace blocked for role " + role().label); return; }
    renderCasePicker(); showStep(S.step);
  }

  function resetCase() {
    S.step = 1; S.maxStep = 1; S.caseId = null; S.confirmed = null; S.run = null; S.viewed = false; S.decision = null; S.saved = null; S.path = null;
    $("case-tag").textContent = "No case selected";
  }

  /* F.1 */
  function renderCasePicker() {
    $("case-picker").innerHTML = DS.CASES.map(function (c, i) {
      var img = DS.IMAGES[c.image], age = DS.engine.ageFrom(c.birthdate);
      return '<button type="button" class="case-card case-card-img" data-case="' + c.id + '" aria-pressed="' + (c.id === S.caseId) + '">' +
        '<img class="cc-thumb" src="' + img.src + '" alt="">' +
        '<span class="cc-letter">' + String.fromCharCode(65 + i) + "</span>" +
        '<span class="cc-title">' + esc(c.title) + "</span>" +
        '<span class="cc-meta">' + esc(c.patientId) + " · " + age + " · " + esc(c.gender) + "</span>" +
        '<span class="cc-teaser">' + esc(c.teaser) + "</span></button>";
    }).join("");
    $("to-2").disabled = !S.caseId;
  }
  function pickCase(id) {
    if (S.running) return;
    resetCase(); S.caseId = id; unlock(2);
    var c = curCase();
    $("case-tag").textContent = c.patientId + " · " + c.examId;
    renderCasePicker(); renderStepper();
  }

  /* F.2 */
  var FIELDS = ["indication", "birthdate", "gender", "temperature", "heartRate", "systolicBP", "diastolicBP"];
  function fillForm(fromCase) {
    var c = curCase(); if (!c) return;
    var src = (!fromCase && S.confirmed) ? S.confirmed : c;
    var img = DS.IMAGES[c.image];
    $("f2-img").src = img.src; $("f2-img").alt = "Synthetic chest X-ray: " + img.title;
    $("f2-cap").innerHTML = "<strong>" + esc(img.title) + "</strong><span>" + img.view + " view · synthetic image, not a real radiograph</span>";
    $("in-patientId").value = c.patientId; $("in-examId").value = c.examId;
    FIELDS.forEach(function (k) { $("in-" + k).value = src[k]; });
    $("in-hasCough").checked = !!src.hasCough; $("in-hasHeadaches").checked = !!src.hasHeadaches; $("in-lossSmell").checked = !src.canSmellTaste;
    $("val-msg").textContent = ""; updateEdit();
  }
  function readForm() {
    var c = curCase();
    return {
      id: c.id, patientId: c.patientId, examId: c.examId, image: c.image,
      indication: $("in-indication").value.trim(), birthdate: $("in-birthdate").value, gender: $("in-gender").value,
      temperature: parseFloat($("in-temperature").value), heartRate: parseInt($("in-heartRate").value, 10),
      systolicBP: parseInt($("in-systolicBP").value, 10), diastolicBP: parseInt($("in-diastolicBP").value, 10),
      hasCough: $("in-hasCough").checked, hasHeadaches: $("in-hasHeadaches").checked, canSmellTaste: !$("in-lossSmell").checked
    };
  }
  function edited(v) {
    var c = curCase();
    return FIELDS.some(function (k) { return String(v[k]) !== String(c[k]); }) || v.hasCough !== c.hasCough || v.hasHeadaches !== c.hasHeadaches || v.canSmellTaste !== c.canSmellTaste;
  }
  function updateEdit() { if (curCase()) $("edit-state").textContent = edited(readForm()) ? "Edited from the original synthetic case" : ""; }
  function validate(v) {
    var e = [];
    if (!v.indication) e.push("Clinical indication is required (SR6).");
    if (!v.birthdate || isNaN(Date.parse(v.birthdate))) e.push("Birthdate is required.");
    else { var a = DS.engine.ageFrom(v.birthdate); if (a < 0 || a > 120) e.push("Birthdate gives an age outside 0 to 120."); }
    if (isNaN(v.temperature) || v.temperature < 30 || v.temperature > 43) e.push("Temperature must be between 30 and 43 °C.");
    if (isNaN(v.heartRate) || v.heartRate < 20 || v.heartRate > 250) e.push("Heart rate must be between 20 and 250 bpm.");
    if (isNaN(v.systolicBP) || v.systolicBP < 50 || v.systolicBP > 260) e.push("Systolic BP must be between 50 and 260 mmHg.");
    if (isNaN(v.diastolicBP) || v.diastolicBP < 30 || v.diastolicBP > 160) e.push("Diastolic BP must be between 30 and 160 mmHg.");
    return e;
  }
  function confirmInputs() {
    var v = readForm(), errs = validate(v);
    if (errs.length) { $("val-msg").innerHTML = errs.map(esc).join("<br>"); return; }
    v.age = DS.engine.ageFrom(v.birthdate);
    S.confirmed = v; S.editedInputs = edited(v); S.run = null; S.viewed = false; S.decision = null; S.saved = null; S.path = null;
    S.maxStep = 3; unlock(3); showStep(3);
  }

  /* F.3 */
  var STATE_LABEL = { waiting: "Waiting", running: "Running", done: "Done", failed: "Failed", skipped: "Skipped", available: "Available", unavailable: "Unavailable" };
  function prepF3() {
    if (S.run || S.running) return;
    $("pipeline").innerHTML = DS.F3.map(function (r) {
      return '<li class="pl-row" id="pl-' + r.f.replace(/\./g, "-") + '" data-state="waiting">' +
        '<div class="pl-id">' + r.f + '</div><div class="pl-main"><p class="pl-name"><strong>' + esc(r.fn) + '</strong> <span class="pl-asset">' + r.p + " " + esc(r.asset) + "</span></p>" +
        '<p class="pl-io" data-trace>in ' + r.inputs + " · ctrl " + r.ctrl + " · out " + r.outputs + "</p>" +
        '<p class="pl-out">Not started</p></div><span class="pl-state">Waiting</span></li>';
    }).join("");
    $("clock-v").textContent = "0.0 s"; $("unavail").hidden = true; $("to-4").hidden = true; $("btn-unassisted").hidden = true; $("btn-run").disabled = false;
  }
  function setRow(id, state, out) {
    var li = $("pl-" + id.replace(/\./g, "-")); if (!li) return;
    li.setAttribute("data-state", state);
    li.querySelector(".pl-state").textContent = STATE_LABEL[state] || state;
    if (out !== undefined) li.querySelector(".pl-out").innerHTML = out;
  }
  function outText(id, state, p) {
    if (state === "running") return esc(p.note || "Running") + (p.elapsed ? " · " + p.elapsed.toFixed(0) + " s" : "");
    if (state === "skipped") return "Not run on this path";
    if (state === "failed") return '<span class="bad">' + esc(p.reason) + "</span>";
    if (id === "F.3.1") return "IO.17 classifier score <strong>" + p.score.toFixed(2) + "</strong> vs threshold " + p.threshold.toFixed(2) + " → image " + (p.positive ? "supports pneumonia" : "does not support pneumonia") + ". IO.18: done.";
    if (id === "F.3.2") return "IO.8 " + p.predictions.map(function (x) { return x.label + " " + x.confidence.toFixed(2); }).join(" · ") + " · severity " + p.severity + ". IO.18: done.";
    if (id === "F.3.3" && state === "available") return "Result available after " + p.elapsed.toFixed(1) + " s (limit 60 s). Branch: <strong>Available</strong>.";
    if (id === "F.3.3" && state === "unavailable") return '<span class="bad">Branch: <strong>Unavailable</strong>. ' + esc(p.reason) + "</span> Issues IO.12.";
    if (id === "F.3.4") return "IO.9 explanation ready: " + esc(p.summary);
    return "";
  }
  function runF3() {
    if (S.running || !S.confirmed) return;
    var mode = document.querySelector('input[name="mode"]:checked').value;
    S.running = false; S.run = null; S.runId += 1; prepF3(); S.running = true;
    $("btn-run").disabled = true; $("back-2").disabled = true;
    document.querySelectorAll('input[name="mode"]').forEach(function (r) { r.disabled = true; });
    var t0 = performance.now(), speed = mode === "timeout" ? 20 : 1;
    var clock = setInterval(function () { $("clock-v").textContent = ((performance.now() - t0) / 1000 * speed).toFixed(1) + " s"; }, 100);
    var c = S.confirmed;
    DS.engine.run(c, { mode: mode, speed: speed }, function (id, state, p) { setRow(id, state, outText(id, state, p || {})); }).then(function (res) {
      clearInterval(clock);
      $("clock-v").textContent = res.elapsedSeconds.toFixed(1) + " s";
      S.running = false; S.run = res; res.mode = mode; res.runId = S.runId;
      $("back-2").disabled = false;
      document.querySelectorAll('input[name="mode"]').forEach(function (r) { r.disabled = false; });
      var outcome = res.available ? "Result available in " + res.elapsedSeconds.toFixed(1) + " s" : "Unavailable: " + res.reason;
      DS.store.audit(S.user, c.examId, "analysis_request", outcome, { runId: S.runId, available: res.available, elapsed: res.elapsedSeconds, mode: mode });
      if (res.available) { unlock(4); $("to-4").hidden = false; $("to-4").focus(); }
      else {
        $("unavail").hidden = false;
        $("unavail").innerHTML = '<svg class="ic"><use href="#i-alert"/></svg><div><strong>IO.12 Analysis Unavailable Notice</strong><p>No analysis result is available. Continue the established review without DeepSee assistance. (' + esc(res.reason) + ")</p></div>";
        $("btn-unassisted").hidden = false; $("btn-unassisted").focus();
      }
      renderStepper();
    });
  }
  function continueUnassisted() {
    S.path = "unavailable"; S.maxStep = 6; showStep(6);
  }

  /* F.4 */
  function renderF4() {
    var c = S.confirmed, r = S.run; if (!c || !r || !r.available) return;
    var img = DS.IMAGES[c.image], top = r.f32.top;
    $("patient-band").innerHTML =
      '<div><span class="mini-kicker">Patient ID</span><strong>' + esc(c.patientId) + "</strong></div>" +
      '<div><span class="mini-kicker">Exam ID</span><strong>' + esc(c.examId) + "</strong></div>" +
      '<div><span class="mini-kicker">Patient</span><strong>' + c.age + " · " + esc(c.gender) + "</strong></div>" +
      '<div class="pb-wide"><span class="mini-kicker">Clinical indication</span><strong>' + esc(c.indication) + "</strong></div>";
    $("f4-img").src = img.src; $("f4-img").alt = "Synthetic chest X-ray: " + img.title;
    $("f4-cap").innerHTML = "<strong>" + esc(img.title) + "</strong><span>Synthetic image. Patient's left is on the viewer's right.</span>";
    drawOverlay();
    $("f4-sev").textContent = "Severity " + r.f32.severity;
    $("f4-preds").innerHTML = r.f32.predictions.map(function (p, i) {
      return '<li class="pred' + (i === 0 ? " top" : "") + '"><span class="pred-name">' + (i + 1) + ". " + esc(p.label) + '</span><span class="pred-bar"><i style="width:' + Math.round(p.confidence * 100) + '%"></i></span><span class="pred-v">' + p.confidence.toFixed(2) + "</span></li>";
    }).join("");
    $("f4-caveat").textContent = r.f34.caveat;
    $("f4-expl").innerHTML = "<li><strong>" + esc(r.f34.summary) + "</strong></li><li>" + esc(r.f34.image) + "</li>" +
      r.f34.raised.map(function (x) { return "<li>" + esc(x) + ".</li>"; }).join("") +
      (r.f34.absent.length ? "<li>Not present, so it lowered the scores: " + esc(r.f34.absent.join(", ").toLowerCase()) + ".</li>" : "");
    $("f4-trail").innerHTML = [
      ["F.3.1 · P.3.1 Chest X-ray CNN", "Classifier score " + r.f31.score.toFixed(2) + " (threshold " + r.f31.threshold.toFixed(2) + "). Simulated: score prepared with the synthetic image.", "Model"],
      ["F.3.2 · P.3.2 Knowledge Layer", "Bayesian update with vitals and symptoms, then ranking and severity. Same logic as knowledge_base.py and views.py.", "Knowledge layer"],
      ["F.3.3 · P.3.3 Analysis Status Monitor", "Result available after " + r.elapsedSeconds.toFixed(1) + " s, within the 60 s limit in C.3.", "Status"],
      ["F.3.4 · P.3.4 Explanation Generator", "Explanation built from the image score and the likelihood ratio of each observation.", "Explanation"],
      ["Medical references", "Not connected. No citations are retrieved or invented.", "Not connected"]
    ].map(function (x, i) { return '<div class="trail-row' + (i === 4 ? " muted" : "") + '"><div><p><strong>' + esc(x[0]) + '</strong> <span class="tag' + (i === 4 ? "" : " tag-teal") + '">' + esc(x[2]) + '</span></p><p class="tr-d">' + esc(x[1]) + "</p></div></div>"; }).join("");
    if (!S.viewed) { S.viewed = true; DS.store.audit(S.user, c.examId, "result_view", "Viewed " + top.label + " " + top.confidence.toFixed(2), { runId: r.runId }); }
    unlock(5);
  }
  function drawOverlay() {
    var r = S.run, f = $("f4-frame"); f.querySelectorAll(".xr-box").forEach(function (b) { b.remove(); });
    var o = r && r.f34 && r.f34.overlay;
    $("f4-overlay").parentNode.hidden = !o;
    if (o && $("f4-overlay").checked) {
      var b = document.createElement("span"); b.className = "xr-box";
      b.style.left = o.x + "%"; b.style.top = o.y + "%"; b.style.width = o.w + "%"; b.style.height = o.h + "%";
      b.innerHTML = "<em>" + esc(o.label) + "</em>"; f.appendChild(b);
    }
  }

  /* F.5 */
  function renderF5() {
    var r = S.run, can = role().canFinalize, top = r && r.f32 ? r.f32.top : null;
    if (!document.querySelector('input[name="decision"]:checked') && !S.decision) {
      $("in-interp").value = top ? (top.label === "Normal" ? "No acute cardiopulmonary finding." : top.label + " suspected; correlate clinically.") : "";
    }
    $("role-msg").innerHTML = can
      ? "You are signed in as a clinician and can finalize this interpretation."
      : "<strong>" + esc(role().label) + " cannot finalize.</strong> Only an authorized clinician can finalize a system generated finding (SR5). You can save the review as pending clinician approval.";
    $("btn-finalize").textContent = can ? "Finalize interpretation" : "Save as pending approval";
    syncFinalize();
  }
  function syncFinalize() {
    var picked = document.querySelector('input[name="decision"]:checked');
    $("btn-finalize").disabled = role().canFinalize ? !(picked && $("in-interp").value.trim()) : false;
  }
  function finalize() {
    var c = S.confirmed, can = role().canFinalize, picked = document.querySelector('input[name="decision"]:checked');
    if (can) {
      S.decision = { status: picked.value, interpretation: $("in-interp").value.trim(), note: $("in-note").value.trim(), by: S.user.name, at: new Date().toISOString(), finalized: true };
      DS.store.audit(S.user, c.examId, "clinician_approval", "Finalized: " + picked.value, { runId: S.run.runId });
    } else {
      S.decision = { status: "Pending clinician approval", interpretation: "", note: $("in-note").value.trim(), by: S.user.name, at: new Date().toISOString(), finalized: false };
      DS.store.audit(S.user, c.examId, "approval_blocked", "Finalize not permitted for " + role().label + "; saved as pending", { runId: S.run.runId });
    }
    S.path = "result"; S.maxStep = 6; showStep(6);
  }

  /* F.6 */
  function renderF6() {
    var c = S.confirmed, r = S.run;
    var rows = [
      ["Patient ID", c.patientId], ["Exam ID", c.examId], ["Clinical indication", c.indication],
      ["Analysis", r && r.available ? r.f32.top.label + " " + r.f32.top.confidence.toFixed(2) + " · severity " + r.f32.severity + " · " + r.elapsedSeconds.toFixed(1) + " s" : "Unavailable: " + (r ? r.reason : "")],
      ["Clinician decision", S.path === "unavailable" ? "Reviewed without DeepSee assistance (UC.1.16)" : (S.decision ? S.decision.status + (S.decision.interpretation ? ": " + S.decision.interpretation : "") : "")],
      ["Recorded by", S.user.name + " (" + role().label + ")"],
      ["Versions", DS.VERSIONS.software + " · " + DS.VERSIONS.model + " · " + DS.VERSIONS.knowledge]
    ];
    $("rec-summary").innerHTML = rows.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("");
    $("btn-save").hidden = !!S.saved; $("btn-next").hidden = !S.saved;
    $("save-conf").hidden = !S.saved;
    $("peer-prompt").hidden = !(S.saved && S.saved.available && role().canPeer && S.saved.userId === S.user.id && !sharedFor(S.saved.id));
    renderAuditTable($("exam-audit"), DS.store.eventsFor(c.examId).slice(-12));
  }
  function save() {
    var c = S.confirmed, r = S.run;
    var rec = {
      patientId: c.patientId, examId: c.examId, image: c.image, indication: c.indication, userId: S.user.id, userName: S.user.name, role: S.user.role,
      inputsEdited: S.editedInputs, available: !!(r && r.available), reason: r && !r.available ? r.reason : "",
      result: r && r.available ? { top: r.f32.top, predictions: r.f32.predictions, severity: r.f32.severity, elapsed: r.elapsedSeconds } : null,
      decision: S.path === "unavailable" ? { status: "Unassisted review", finalized: false } : S.decision,
      versions: DS.VERSIONS
    };
    var out = DS.store.saveRecord(rec);
    DS.store.audit(S.user, c.examId, "record_saved", out.record.id + " saved", { record: out.record.id });
    S.saved = out.record;
    $("save-conf").innerHTML = '<svg class="ic"><use href="#i-check"/></svg><div><strong>IO.16 Save Confirmation</strong><p>Review ' + esc(out.record.id) + " saved at " + esc(fmtTime(out.record.savedAt)) + " in " + esc(out.storedIn) + ".</p></div>";
    renderF6(); $("btn-next").focus();
  }
  function nextCase() {
    var idx = DS.CASES.indexOf(curCase()), nxt = DS.CASES[(idx + 1) % DS.CASES.length];
    pickCase(nxt.id); document.querySelector('input[name="mode"][value="normal"]').checked = true;
    document.querySelectorAll('input[name="decision"]').forEach(function (x) { x.checked = false; }); $("in-note").value = "";
    showStep(1);
  }

  /* ---------------- Records ---------------- */
  function renderAuditTable(el, evs) {
    el.innerHTML = "<thead><tr><th>Event</th><th>Time</th><th>User</th><th>Exam</th><th>Type</th><th>Outcome</th><th>Software / model</th></tr></thead><tbody>" +
      (evs.length ? evs.map(function (e) {
        return "<tr><td>" + esc(e.id) + "</td><td>" + esc(fmtTime(e.timestamp)) + "</td><td>" + esc(e.userId) + "</td><td>" + esc(e.examId || "n/a") + "</td><td><code>" + esc(e.eventType) + "</code></td><td>" + esc(e.outcome) + '</td><td class="small">' + esc(e.software) + "<br>" + esc(e.model) + "</td></tr>";
      }).join("") : '<tr><td colspan="7" class="empty">No events yet.</td></tr>') + "</tbody>";
  }
  function renderRecords() {
    var recs = DS.store.records().slice().reverse();
    $("rec-empty").hidden = recs.length > 0; $("rec-table").hidden = !recs.length;
    $("rec-table").innerHTML = "<thead><tr><th>Record</th><th>Saved</th><th>Patient</th><th>Exam</th><th>Analysis</th><th>Decision</th><th>Peer review</th><th>By</th></tr></thead><tbody>" +
      recs.map(function (r) {
        return "<tr><td>" + esc(r.id) + "</td><td>" + esc(fmtTime(r.savedAt)) + "</td><td>" + esc(r.patientId) + "</td><td>" + esc(r.examId) + "</td><td>" +
          esc(r.available ? r.result.top.label + " " + r.result.top.confidence.toFixed(2) : "Unavailable") + "</td><td>" + esc(r.decision ? r.decision.status : "") + "</td><td>" + esc(peerStatus(r.id)) + "</td><td>" + esc(r.userName) + "</td></tr>";
      }).join("") + "</tbody>";
    renderAuditTable($("audit-table"), DS.store.events().slice().reverse().slice(0, 60));
  }
  function exportRecords() {
    var data = JSON.stringify({ exported: new Date().toISOString(), records: DS.store.records(), audit: DS.store.events() }, null, 2);
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = "deepsee-demo-records.json"; document.body.appendChild(a); a.click(); a.remove();
    DS.store.audit(S.user, "", "export", "Exported " + DS.store.records().length + " records");
    renderRecords();
  }
  function clearRecords() { DS.store.clearAll(); DS.store.audit(S.user, "", "records_cleared", "All demo records cleared"); renderRecords(); }

  /* ---------------- Reports (F.6.3, SR10) ---------------- */
  function renderReports() {
    var can = role().canReport;
    $("rep-denied").hidden = !!can; $("rep-body").hidden = !can;
    if (!can) { DS.store.audit(S.user, "", "access_denied", "Reports blocked for role " + role().label); return; }
    var evs = DS.store.events(), req = evs.filter(function (e) { return e.eventType === "analysis_request" && e.detail; });
    var avail = req.filter(function (e) { return e.detail.available; });
    var approved = {}; evs.forEach(function (e) { if (e.eventType === "clinician_approval" && e.detail) approved[e.detail.runId + "|" + e.examId] = true; });
    var reviewed = avail.filter(function (e) { return approved[e.detail.runId + "|" + e.examId]; }).length;
    var times = req.map(function (e) { return e.detail.elapsed; }).sort(function (a, b) { return a - b; });
    var med = times.length ? times[Math.floor((times.length - 1) / 2)] : 0;
    var pct = function (a, b) { return b ? Math.round(a / b * 100) + "%" : "n/a"; };
    $("rep-tiles").innerHTML = [
      ["Examinations analyzed", String(req.length), "analysis requests"],
      ["Clinician review rate", pct(reviewed, avail.length), reviewed + " of " + avail.length + " results finalized"],
      ["Median response time", times.length ? med.toFixed(1) + " s" : "n/a", "limit 60 s"],
      ["Analysis failure rate", pct(req.length - avail.length, req.length), (req.length - avail.length) + " unavailable"]
    ].map(function (t) { return '<div class="card tile"><p class="mini-kicker">' + esc(t[0]) + '</p><p class="tile-v">' + esc(t[1]) + '</p><p class="tile-d">' + esc(t[2]) + "</p></div>"; }).join("");
    $("rep-chart").innerHTML = chart(req);
    var given = DS.store.peer.given().length, got = [];
    DS.store.peer.shared().forEach(function (x) { got = got.concat(x.reviews); });
    var agree = got.filter(function (x) { return x.verdict === "agree"; }).length;
    $("rep-peer").innerHTML = [
      ["Peer reviews given", String(given), "for cases from other hospitals"],
      ["Peer reviews received", String(got.length), "on " + DS.store.peer.shared().length + " shared case(s)"],
      ["Peer agreement with DeepSee", pct(agree, got.length), agree + " of " + got.length + " reviewers agreed"]
    ].map(function (t) { return '<div class="tile"><p class="mini-kicker">' + esc(t[0]) + '</p><p class="tile-v">' + esc(t[1]) + '</p><p class="tile-d">' + esc(t[2]) + "</p></div>"; }).join("");
  }
  function chart(req) {
    if (!req.length) return '<p class="empty">No analysis requests yet. Run a case in the workspace.</p>';
    var W = 760, H = 40 + req.length * 30, x0 = 170, xw = 520, max = 70, X = function (s) { return x0 + Math.min(s, max) / max * xw; };
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Response time per analysis request" class="rep-svg">';
    [0, 20, 40, 60].forEach(function (t) { s += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="20" y2="' + (H - 10) + '" class="grid' + (t === 60 ? " limit" : "") + '"/><text x="' + X(t) + '" y="14" text-anchor="middle" class="ax">' + t + " s</text>"; });
    req.forEach(function (e, i) {
      var y = 30 + i * 30, el = e.detail.elapsed;
      s += '<text x="0" y="' + (y + 13) + '" class="lbl">' + esc(e.examId) + " · " + (e.detail.available ? "available" : "unavailable") + "</text>";
      s += '<rect x="' + x0 + '" y="' + y + '" width="' + Math.max(2, X(el) - x0) + '" height="18" rx="4" class="' + (e.detail.available ? "bar-ok" : "bar-bad") + '"/>';
      s += '<text x="' + (X(el) + 6) + '" y="' + (y + 13) + '" class="val">' + el.toFixed(1) + " s</text>";
    });
    return s + "</svg>";
  }

  /* ---------------- Model view ---------------- */
  function renderModel() {
    $("tbl-l1").innerHTML = "<thead><tr><th>Function</th><th>Performed by</th><th>Asset ID</th><th>ICOM</th><th>Requirements</th><th>Demo step</th></tr></thead><tbody>" +
      DS.FIRST_LEVEL.map(function (r, i) { return "<tr><td><strong>" + r.f + "</strong> " + esc(r.fn) + "</td><td>" + r.p + " " + esc(r.asset) + "</td><td>" + r.assetId + "</td><td>" + esc(r.io) + "</td><td>" + esc(r.sr) + "</td><td>Step " + (i + 1) + "</td></tr>"; }).join("") + "</tbody>";
    $("tbl-l2").innerHTML = "<thead><tr><th>Function</th><th>Performed by</th><th>Asset ID</th><th>Inputs</th><th>Control</th><th>Outputs</th></tr></thead><tbody>" +
      DS.F3.map(function (r) { return "<tr><td><strong>" + r.f + "</strong> " + esc(r.fn) + "</td><td>" + r.p + " " + esc(r.asset) + "</td><td>" + r.assetId + "</td><td>" + r.inputs + "</td><td>" + r.ctrl + "</td><td>" + esc(r.outputs) + "</td></tr>"; }).join("") + "</tbody>";
    $("tbl-sr").innerHTML = "<thead><tr><th>Requirement</th><th>Where the demo shows it</th><th>Status</th></tr></thead><tbody>" +
      DS.SR.map(function (r) { return "<tr><td><strong>" + r.id + "</strong> " + esc(r.name) + "</td><td>" + esc(r.where) + "</td><td>" + esc(r.status) + "</td></tr>"; }).join("") + "</tbody>";
  }

  /* ---------------- As built view (Lab 13) ---------------- */
  function renderAsBuilt() {
    $("tbl-asbuilt").innerHTML = "<thead><tr><th>OpsCon element</th><th>Interface in the model</th><th>Where it lives in the repository</th><th>Status</th><th>In this offline demo</th></tr></thead><tbody>" +
      DS.OPSCON.map(function (r) {
        return '<tr class="ab-row-' + r.status + '"><td><strong>' + r.id + "</strong> " + esc(r.name) + "</td><td>" + esc(r.iface) + "</td><td>" + esc(r.repo) + '</td><td><span class="ab-pill ab-' + r.status + '"><span class="ab-dot"></span>' + DS.STATUS_LABEL[r.status] + "</span>" + (r.note ? '<span class="ab-note">' + esc(r.note) + "</span>" : "") + "</td><td>" + esc(r.demo) + "</td></tr>";
      }).join("") + "</tbody>";
    $("ab-changed").textContent = DS.CHANGED;
    $("ab-left").innerHTML = DS.LEFT.map(function (i) { return "<li><strong>#" + i.n + "</strong> " + esc(i.t) + "</li>"; }).join("");
  }


  /* ---------------- Peer review network (proposed, simulated) ---------------- */
  var P = function () { return DS.store.peer; };
  function caseForExam(examId) { return DS.CASES.filter(function (c) { return c.examId === examId; })[0]; }
  function sharedFor(recId) { return P().shared().filter(function (x) { return x.recordId === recId; })[0]; }
  function tally(reviews) {
    var t = { agree: 0, disagree: 0, unsure: 0 };
    reviews.forEach(function (r) { t[r.verdict] += 1; });
    return t;
  }
  function tallyText(t) { return t.agree + " agree · " + t.disagree + " disagree · " + t.unsure + " cannot tell"; }
  function peerStatus(recId) {
    var x = sharedFor(recId); if (!x) return "Not shared";
    if (x.reviews.length < x.requested) return x.code + ": waiting";
    return x.code + ": " + tallyText(tally(x.reviews));
  }
  function predsHtml(preds) {
    return '<ol class="preds">' + preds.map(function (p, i) {
      return '<li class="pred' + (i === 0 ? " top" : "") + '"><span class="pred-name">' + (i + 1) + ". " + esc(p.label) + '</span><span class="pred-bar"><i style="width:' + Math.round(p.confidence * 100) + '%"></i></span><span class="pred-v">' + p.confidence.toFixed(2) + "</span></li>";
    }).join("") + "</ol>";
  }
  function evidenceText(img, top) {
    var s = img.cnnScore.toFixed(2), t = DS.C3.threshold.toFixed(2);
    if (img.cnnScore > DS.C3.threshold) return "Image classifier score " + s + ", above the " + t + " threshold. The image supports the finding.";
    if (top.label !== "Normal") return "Image classifier score " + s + ", below the " + t + " threshold. The ranking comes from patient context, which is not shared.";
    return "Image classifier score " + s + ", below the " + t + " threshold. The image did not trigger a finding.";
  }
  function vTag(v) { return '<span class="v-tag v-' + v + '">' + esc(DS.PEER.verdicts[v]) + "</span>"; }

  function renderCredit() {
    var bal = P().balance(S.user.id);
    $("credit-box").innerHTML = '<svg class="ic"><use href="#i-coin"/></svg><div><strong id="credit-v">' + bal + "</strong><small>" + (bal === 1 ? "credit" : "credits") + " · earn 1 per review</small></div>";
  }
  function renderPeer() {
    var can = !!role().canPeer;
    $("peer-denied").hidden = can; $("peer-body").hidden = !can; $("credit-box").hidden = !can;
    if (!can) { DS.store.audit(S.user, "", "access_denied", "Peer review blocked for role " + role().label); return; }
    setPtab(S.ptab);
  }
  function setPtab(t) {
    S.ptab = t;
    var mine = P().given(S.user.id), left = DS.PEER.incoming.length - mine.length;
    ["review", "mine", "credits"].forEach(function (k) {
      $("peer-" + k).hidden = k !== t;
      $("ptab-" + k).setAttribute("aria-selected", String(k === t));
    });
    $("ptab-review").textContent = "Review cases (" + left + ")";
    $("ptab-mine").textContent = "My shared cases (" + P().shared(S.user.id).length + ")";
    $("peer-flash").hidden = !S.peerFlash;
    if (S.peerFlash) $("peer-flash").innerHTML = '<svg class="ic"><use href="#i-check"/></svg><div><p>' + esc(S.peerFlash) + "</p></div>";
    renderCredit();
    if (t === "review") { renderQueue(); renderPeerDetail(); }
    if (t === "mine") { renderShare(); renderShared(); }
    if (t === "credits") renderCreditsTab();
  }

  /* Review a case from another hospital */
  function givenFor(code) { return P().given(S.user.id).filter(function (g) { return g.code === code; })[0]; }
  function nextOpen() { return DS.PEER.incoming.filter(function (c) { return !givenFor(c.code); })[0]; }
  function renderQueue() {
    if (!S.peerSel) { var n = nextOpen() || DS.PEER.incoming[0]; S.peerSel = n.code; }
    $("peer-queue").innerHTML = DS.PEER.incoming.map(function (c) {
      var g = givenFor(c.code), top = c.result.predictions[0];
      return '<button type="button" class="pq-item" data-pq="' + c.code + '" aria-pressed="' + (c.code === S.peerSel) + '"><img src="' + DS.IMAGES[c.image].src + '" alt="">' +
        '<span class="pq-code">' + c.code + '</span><span class="pq-find">DeepSee: ' + esc(top.label) + " " + top.confidence.toFixed(2) + "</span>" +
        '<span class="pq-state' + (g ? " done" : "") + '">' + (g ? "Reviewed: " + DS.PEER.verdicts[g.verdict] : "Waiting " + c.waiting) + "</span></button>";
    }).join("");
  }
  function renderPeerDetail() {
    var c = DS.PEER.incoming.filter(function (x) { return x.code === S.peerSel; })[0]; if (!c) return;
    var img = DS.IMAGES[c.image], top = c.result.predictions[0], g = givenFor(c.code);
    var marked = img.region && img.cnnScore > DS.C3.threshold;
    var form = g
      ? '<div class="peer-done"><p><strong>You reviewed this case.</strong> ' + vTag(g.verdict) + (g.instead ? " You saw: " + esc(g.instead) + "." : "") + (g.comment ? " “" + esc(g.comment) + "”" : "") + "</p><p>Submitted " + esc(fmtTime(g.timestamp)) + ". 1 credit earned.</p></div>"
      : '<form id="peer-form" novalidate><fieldset class="field"><legend>Does the DeepSee result match what you see on the X-ray?</legend>' +
        '<div class="decision-grid" role="radiogroup" aria-label="Verdict">' +
        '<label class="dec-opt"><input type="radio" name="pverdict" value="agree"><span><strong>Agree</strong><small>The result fits the film</small></span></label>' +
        '<label class="dec-opt"><input type="radio" name="pverdict" value="disagree"><span><strong>Disagree</strong><small>The film shows something else</small></span></label>' +
        '<label class="dec-opt"><input type="radio" name="pverdict" value="unsure"><span><strong>Cannot tell</strong><small>Not enough on this film</small></span></label></div></fieldset>' +
        '<div class="field" id="peer-instead-wrap" hidden><label for="peer-instead">What do you see instead?</label><select class="input" id="peer-instead">' +
        DS.PEER.seeInstead.filter(function (o) { return o !== top.label; }).map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label for="peer-comment">Comment (optional, no identifiers)</label><input class="input" id="peer-comment" maxlength="240"></div>' +
        '<div class="ws-actions"><span class="hint-inline">Your name and hospital are not shown to the sender.</span><span class="spacer"></span>' +
        '<button type="button" class="btn btn-primary" id="peer-submit" disabled>Submit review · earn ' + DS.PEER.earnPerReview + " credit</button></div></form>";
    $("peer-detail").innerHTML =
      '<div class="peer-head"><h2 id="peer-case-title" tabindex="-1">' + c.code + '</h2><span class="tag tag-teal">From another hospital</span><span class="tag">Waiting ' + c.waiting + "</span></div>" +
      '<div class="peer-cols"><div><figure class="xr-fig"><div class="xr-frame" id="peer-frame"><img src="' + img.src + '" alt="Synthetic chest X-ray shared for peer review"></div>' +
      "<figcaption><strong>X-ray only</strong><span>Synthetic image. Patient's left is on the viewer's right.</span></figcaption></figure>" +
      (marked ? '<label class="check xr-toggle"><input type="checkbox" id="peer-overlay" checked> Show the region DeepSee marked</label>' : "") + "</div>" +
      '<div class="side-col"><div class="sub-card"><div class="sub-head"><h3>DeepSee result to check</h3><span class="tag">Severity ' + esc(c.result.severity) + "</span></div>" +
      predsHtml(c.result.predictions) + '<p class="peer-evid">' + esc(evidenceText(img, top)) + '</p><p class="hint">' + esc(DS.VERSIONS.model) + "</p></div>" +
      '<div class="sub-card"><h3>Not shared with you</h3><ul class="withheld">' + DS.PEER.withheld.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div></div></div>" + form;
    drawPeerOverlay();
  }
  function drawPeerOverlay() {
    var f = $("peer-frame"), cb = $("peer-overlay"); if (!f) return;
    f.querySelectorAll(".xr-box").forEach(function (b) { b.remove(); });
    if (!cb || !cb.checked) return;
    var c = DS.PEER.incoming.filter(function (x) { return x.code === S.peerSel; })[0], o = DS.IMAGES[c.image].region;
    var b = document.createElement("span"); b.className = "xr-box";
    b.style.left = o.x + "%"; b.style.top = o.y + "%"; b.style.width = o.w + "%"; b.style.height = o.h + "%";
    b.innerHTML = "<em>" + esc(o.label) + "</em>"; f.appendChild(b);
  }
  function syncPeerForm() {
    var v = document.querySelector('input[name="pverdict"]:checked');
    if ($("peer-instead-wrap")) $("peer-instead-wrap").hidden = !(v && v.value === "disagree");
    if ($("peer-submit")) $("peer-submit").disabled = !v;
  }
  function submitPeerReview() {
    var v = document.querySelector('input[name="pverdict"]:checked'); if (!v || givenFor(S.peerSel)) return;
    var c = DS.PEER.incoming.filter(function (x) { return x.code === S.peerSel; })[0], top = c.result.predictions[0];
    var g = P().addGiven({ userId: S.user.id, code: c.code, verdict: v.value, instead: v.value === "disagree" ? $("peer-instead").value : "", comment: $("peer-comment").value.trim(), top: top.label });
    var bal = P().credit(S.user, DS.PEER.earnPerReview, "Reviewed " + c.code, c.code);
    DS.store.audit(S.user, c.code, "peer_review_given", DS.PEER.verdicts[g.verdict] + " with DeepSee " + top.label + " " + top.confidence.toFixed(2) + (g.instead ? "; saw " + g.instead : "") + "; +1 credit", { code: c.code, verdict: g.verdict });
    S.peerFlash = "Review of " + c.code + " sent. You earned 1 credit. Balance: " + bal + ".";
    var n = nextOpen(); if (n) S.peerSel = n.code;
    setPtab("review");
    var t = $("peer-case-title"); if (t) t.focus({ preventScroll: true });
  }

  /* Share one of my saved cases */
  function eligible() {
    return DS.store.records().filter(function (r) { return r.available && r.userId === S.user.id && !sharedFor(r.id); }).reverse();
  }
  function recImage(r) { var c = caseForExam(r.examId); return r.image || (c ? c.image : "cxr-clear"); }
  function renderShare() {
    var el = $("peer-share"), bal = P().balance(S.user.id);
    var rec = S.shareRec ? DS.store.records().filter(function (r) { return r.id === S.shareRec; })[0] : null;
    if (rec && (sharedFor(rec.id) || !rec.available)) rec = null;
    if (!rec) {
      S.shareRec = null;
      var list = eligible();
      el.innerHTML = '<h2 class="h3">Ask another hospital to check a case</h2>' + (list.length
        ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Record</th><th>Exam</th><th>DeepSee result</th><th>My decision</th><th></th></tr></thead><tbody>' + list.map(function (r) {
          return "<tr><td>" + esc(r.id) + "</td><td>" + esc(r.examId) + "</td><td>" + esc(r.result.top.label + " " + r.result.top.confidence.toFixed(2)) + "</td><td>" + esc(r.decision ? r.decision.status : "") + '</td><td><button type="button" class="btn btn-sm" data-share="' + r.id + '">Prepare request</button></td></tr>';
        }).join("") + "</tbody></table></div>"
        : '<p class="empty">No saved case with a DeepSee result is waiting to be shared. Finish and save a case in the <a href="#work">workspace</a> first.</p>');
      return;
    }
    var img = DS.IMAGES[recImage(rec)], c = caseForExam(rec.examId), n = S.shareN, cost = n * DS.PEER.costPerReviewer, shortBy = cost - bal;
    var stay = [["Patient ID", rec.patientId], ["Exam ID", rec.examId], ["Age and sex", c ? DS.engine.ageFrom(c.birthdate) + " · " + c.gender : "On record"],
      ["Vitals and symptoms", "On record"], ["Clinical indication", rec.indication], ["My interpretation", rec.decision && rec.decision.interpretation ? rec.decision.interpretation : (rec.decision ? rec.decision.status : "")],
      ["Clinician and hospital", S.user.name]];
    el.innerHTML = '<h2 class="h3">Share ' + esc(rec.id) + " for peer review</h2>" +
      '<div class="share-grid"><div class="sub-card"><h3>What reviewers will see</h3><div class="share-see"><img src="' + img.src + '" alt="The X-ray that will be shared">' +
      '<div><p class="hint">A new random case code, the X-ray, and this result:</p>' + predsHtml(rec.result.predictions) + '<p class="hint">Severity ' + esc(rec.result.severity) + " · " + esc(DS.VERSIONS.model) + "</p></div></div></div>" +
      '<div class="sub-card share-stay"><h3>Stays in this hospital</h3><dl class="rec">' + stay.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl></div></div>" +
      '<div class="share-ctl"><span><strong>Reviewers</strong></span><span class="nrev" role="group" aria-label="Number of reviewers">' + [1, 2, 3].map(function (k) { return '<button type="button" data-nrev="' + k + '" aria-pressed="' + (k === n) + '">' + k + "</button>"; }).join("") + "</span>" +
      '<span class="cost' + (shortBy > 0 ? " short" : "") + '" id="share-cost">Cost: ' + cost + (cost === 1 ? " credit" : " credits") + " · You have " + bal + "</span>" +
      '<label class="check"><input type="checkbox" id="share-ok"> The image has no burned in name, date or number</label>' +
      '<span class="share-btns"><button type="button" class="btn btn-ghost" id="share-cancel">Cancel</button>' +
      '<button type="button" class="btn btn-primary" id="share-go" disabled>Share with ' + n + (n === 1 ? " reviewer" : " reviewers") + "</button></span></div>" +
      (shortBy > 0 ? '<p class="val-msg" id="share-short">You need ' + shortBy + " more " + (shortBy === 1 ? "credit" : "credits") + '. <button type="button" class="btn btn-sm" data-ptab="review">Review a case to earn one</button></p>' : "");
  }
  function syncShare() {
    var ok = $("share-ok"), go = $("share-go"); if (!ok || !go) return;
    go.disabled = !(ok.checked && P().balance(S.user.id) >= S.shareN * DS.PEER.costPerReviewer);
  }
  function doShare() {
    var rec = DS.store.records().filter(function (r) { return r.id === S.shareRec; })[0], n = S.shareN, cost = n * DS.PEER.costPerReviewer;
    if (!rec || sharedFor(rec.id) || P().balance(S.user.id) < cost || !$("share-ok").checked) return;
    var x = P().addShared({ userId: S.user.id, recordId: rec.id, examId: rec.examId, image: recImage(rec), requested: n,
      result: { top: rec.result.top, predictions: rec.result.predictions, severity: rec.result.severity } });
    var bal = P().credit(S.user, -cost, "Shared " + rec.id + " with " + n + (n === 1 ? " reviewer" : " reviewers"), x.code);
    DS.store.audit(S.user, rec.examId, "peer_share_requested", x.code + ": X-ray and DeepSee result shared with " + n + " reviewer(s); identifiers and patient context withheld; -" + cost + " credit(s)", { code: x.code, record: rec.id, reviewers: n });
    S.shareRec = null; S.shareN = 1;
    S.peerFlash = rec.id + " shared as " + x.code + ". " + cost + (cost === 1 ? " credit" : " credits") + " spent. Balance: " + bal + ".";
    setPtab("mine");
  }
  function renderShared() {
    var list = P().shared(S.user.id).slice().reverse();
    $("peer-shared").innerHTML = list.length ? list.map(function (x) {
      var img = DS.IMAGES[x.image], done = x.reviews.length >= x.requested, t = tally(x.reviews);
      return '<div class="shared-item"><img src="' + img.src + '" alt=""><div><div class="shared-top"><strong>' + esc(x.code) + '</strong><span class="tag">' + esc(x.recordId) + '</span><span class="tag tag-teal">DeepSee: ' + esc(x.result.top.label) + " " + x.result.top.confidence.toFixed(2) + "</span></div>" +
        '<p class="shared-meta">Shared ' + esc(fmtTime(x.sharedAt)) + " · " + x.requested + (x.requested === 1 ? " reviewer" : " reviewers") + " requested</p>" +
        (done
          ? "<p><strong>" + esc(tallyText(t)) + "</strong></p>" + '<ul class="rv-list">' + x.reviews.map(function (r) {
            return "<li>" + vTag(r.verdict) + (r.instead ? " Sees: " + esc(r.instead) + "." : "") + " " + esc(r.comment) + "<small>" + esc(r.reviewer) + " · another hospital · simulated reply</small></li>";
          }).join("") + '</ul><p class="hint">Peer reviews are advice. The treating clinician remains responsible for the interpretation.</p>'
          : '<p>Waiting for ' + (x.requested - x.reviews.length) + ' reviewer(s) at other hospitals.</p><p><button type="button" class="btn btn-sm sim-btn" data-sim="' + x.code + '">Demo control: simulate the replies</button></p>') +
        "</div></div>";
    }).join("") : '<p class="empty">Nothing shared yet.</p>';
  }
  /* Demo control: scripted replies, chosen from what the image shows and what DeepSee ranked first. */
  function simulateReplies(code) {
    var x = P().shared(S.user.id).filter(function (s) { return s.code === code; })[0]; if (!x || x.reviews.length >= x.requested) return;
    var pos = DS.IMAGES[x.image].cnnScore > DS.C3.threshold, disease = x.result.top.label !== "Normal";
    var kind = disease && pos ? "agreeDisease" : !disease && !pos ? "agreeNormal" : disease ? "disagreeClear" : "disagreeMissed";
    var reviews = [];
    for (var i = 0; i < x.requested; i++) {
      var verdict = kind.indexOf("agree") === 0 ? "agree" : (i === 2 ? "unsure" : "disagree");
      reviews.push({ reviewer: "Reviewer " + (i + 1), verdict: verdict, instead: verdict === "disagree" ? (kind === "disagreeClear" ? "Normal" : "Pneumonia") : "",
        comment: DS.PEER.replies[kind][i], timestamp: new Date().toISOString(), simulated: true });
    }
    P().addReviews(code, reviews);
    DS.store.audit(S.user, x.examId, "peer_reviews_received", code + ": " + tallyText(tally(reviews)) + " (simulated replies)", { code: code });
    S.peerFlash = reviews.length + (reviews.length === 1 ? " reply" : " replies") + " received for " + code + ".";
    setPtab("mine");
  }
  function renderCreditsTab() {
    var led = P().ledger(S.user.id), bal = P().balance(S.user.id);
    var earned = led.filter(function (l) { return l.delta > 0; }).reduce(function (a, l) { return a + l.delta; }, 0);
    var spent = led.filter(function (l) { return l.delta < 0; }).reduce(function (a, l) { return a - l.delta; }, 0);
    $("peer-tiles").innerHTML = [["Balance", String(bal), bal === 1 ? "credit" : "credits"], ["Earned", String(earned), P().given(S.user.id).length + " reviews given"], ["Spent", String(spent), "reviewers requested"]]
      .map(function (t) { return '<div class="card tile"><p class="mini-kicker">' + esc(t[0]) + '</p><p class="tile-v">' + esc(t[1]) + '</p><p class="tile-d">' + esc(t[2]) + "</p></div>"; }).join("");
    $("peer-ledger").innerHTML = "<thead><tr><th>Time</th><th>Change</th><th>Reason</th><th>Balance</th></tr></thead><tbody>" + (led.length ? led.slice().reverse().map(function (l) {
      return "<tr><td>" + esc(fmtTime(l.timestamp)) + "</td><td><strong>" + (l.delta > 0 ? "+" : "") + l.delta + "</strong></td><td>" + esc(l.reason) + "</td><td>" + l.balance + "</td></tr>";
    }).join("") : '<tr><td colspan="4" class="empty">No credits earned or spent yet.</td></tr>') + "</tbody>";
  }

  /* ---------------- Wiring ---------------- */
  function init() {
    renderSignin(); renderModel(); renderAsBuilt();
    try { var id = sessionStorage.getItem(sessionKey); if (id) S.user = DS.USERS.filter(function (u) { return u.id === id; })[0] || null; } catch (e) { /* ignore */ }
    updateUserChip();
    document.addEventListener("click", function (e) {
      var u = e.target.closest("[data-user]"); if (u) { signIn(u.getAttribute("data-user")); return; }
      var c = e.target.closest("[data-case]"); if (c) { pickCase(c.getAttribute("data-case")); return; }
      var s = e.target.closest(".step-btn"); if (s && !s.disabled && !S.running) { showStep(Number(s.getAttribute("data-step"))); return; }
      var pt = e.target.closest("[data-ptab]"); if (pt) { S.peerFlash = ""; setPtab(pt.getAttribute("data-ptab")); return; }
      var pq = e.target.closest("[data-pq]"); if (pq) { S.peerSel = pq.getAttribute("data-pq"); S.peerFlash = ""; setPtab("review"); return; }
      var sh = e.target.closest("[data-share]"); if (sh) { S.shareRec = sh.getAttribute("data-share"); S.shareN = 1; S.peerFlash = ""; setPtab("mine"); return; }
      var nr = e.target.closest("[data-nrev]"); if (nr) { var was = $("share-ok") && $("share-ok").checked; S.shareN = Number(nr.getAttribute("data-nrev")); renderShare(); if ($("share-ok")) { $("share-ok").checked = !!was; syncShare(); } return; }
      var sim = e.target.closest("[data-sim]"); if (sim) { simulateReplies(sim.getAttribute("data-sim")); return; }
      if (e.target.closest("#peer-submit")) { submitPeerReview(); return; }
      if (e.target.closest("#share-go")) { doShare(); return; }
      if (e.target.closest("#share-cancel")) { S.shareRec = null; renderShare(); return; }
    });
    document.addEventListener("change", function (e) {
      if (e.target.name === "pverdict") syncPeerForm();
      if (e.target.id === "peer-overlay") drawPeerOverlay();
      if (e.target.id === "share-ok") syncShare();
    });
    $("btn-peer-share").addEventListener("click", function () { S.ptab = "mine"; S.shareRec = S.saved ? S.saved.id : null; S.shareN = 1; S.peerFlash = ""; go("peer"); });
    $("trace-toggle").addEventListener("click", function () {
      var on = !document.body.classList.contains("trace-on");
      document.body.classList.toggle("trace-on", on); $("trace-toggle").setAttribute("aria-pressed", String(on));
    });
    $("btn-signout").addEventListener("click", signOut);
    $("to-2").addEventListener("click", function () { showStep(2); });
    $("back-1").addEventListener("click", function () { showStep(1); });
    $("btn-reset").addEventListener("click", function () { fillForm(true); });
    $("btn-confirm").addEventListener("click", confirmInputs);
    $("f2-form").addEventListener("input", updateEdit); $("f2-form").addEventListener("change", updateEdit);
    $("btn-run").addEventListener("click", runF3);
    $("back-2").addEventListener("click", function () { showStep(2); });
    $("to-4").addEventListener("click", function () { showStep(4); });
    $("btn-unassisted").addEventListener("click", continueUnassisted);
    $("f4-overlay").addEventListener("change", drawOverlay);
    $("back-3").addEventListener("click", function () { showStep(3); });
    $("to-5").addEventListener("click", function () { showStep(5); });
    $("back-4").addEventListener("click", function () { showStep(4); });
    document.querySelectorAll('input[name="decision"]').forEach(function (r) { r.addEventListener("change", syncFinalize); });
    $("in-interp").addEventListener("input", syncFinalize);
    $("btn-finalize").addEventListener("click", finalize);
    $("btn-save").addEventListener("click", save);
    $("btn-next").addEventListener("click", nextCase);
    $("btn-export").addEventListener("click", exportRecords);
    $("btn-clear").addEventListener("click", clearRecords);
    window.addEventListener("hashchange", route);
    route();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
