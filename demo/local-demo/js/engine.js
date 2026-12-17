/*
 * F.3 Perform Clinical Analysis, decomposed as in the Innoslate model:
 *   F.3.1 Analyze Chest X-ray Image        (P.3.1 Chest X-ray CNN)          -> IO.17, IO.18
 *   F.3.2 Refine and Rank Differential     (P.3.2 Knowledge Layer)          -> IO.8, IO.18
 *   F.3.3 Evaluate Analysis Availability   (P.3.3 Analysis Status Monitor)  -> IO.12 when unavailable
 *   F.3.4 Generate Clinical Explanation    (P.3.4 Explanation Generator)    -> IO.9
 *
 * What is real and what is simulated in this demo:
 *  - F.3.1 uses the classifier score PREPARED with each synthetic image (no neural network runs here).
 *  - F.3.2 is a line by line port of backend/core/imaging_service/knowledge_base.py plus the ranking
 *    and severity rules in backend/core/imaging_service/views.py.
 *  - F.3.3 applies C.3: image acceptance and the 60 second limit (a simulated clock can be sped up).
 *  - F.3.4 builds the explanation from the F.3.1 score and the F.3.2 likelihood ratios.
 */
window.DS = window.DS || {};

(function () {
  /* ---------- knowledge_base.py, ported ---------- */
  var CONDITIONS = ["Covid-19", "Pneumonia"];
  var PRIORS = { "Covid-19": 0.05, "Pneumonia": 0.03 };
  var LIKELIHOOD = {
    "Covid-19": { cough: 0.65, headache: 0.60, loss_of_smell: 0.70, fever: 0.75, high_heart_rate: 0.40, high_bp: 0.30 },
    "Pneumonia": { cough: 0.80, headache: 0.35, loss_of_smell: 0.10, fever: 0.80, high_heart_rate: 0.60, high_bp: 0.25 }
  };
  var BASE_RATES = { cough: 0.15, headache: 0.25, loss_of_smell: 0.10, fever: 0.05, high_heart_rate: 0.10, high_bp: 0.20 };
  var TH = { fever: 37.8, hr: 90, sbp: 130, dbp: 90 };
  var SYMPTOM_LABEL = {
    cough: "Cough", headache: "Headache", loss_of_smell: "Loss of smell or taste",
    fever: "Fever (above 37.8 °C)", high_heart_rate: "Heart rate above 90 bpm", high_bp: "Blood pressure above 130/90"
  };

  function round2(x) { return Math.round(x * 100) / 100; }

  function ageFrom(birthdate, today) {
    var b = new Date(birthdate + "T00:00:00"), t = today || new Date();
    var a = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a -= 1;
    return a;
  }

  function observed(v) {
    return {
      cough: !!v.hasCough,
      headache: !!v.hasHeadaches,
      loss_of_smell: !v.canSmellTaste,
      fever: v.temperature > TH.fever,
      high_heart_rate: v.heartRate > TH.hr,
      high_bp: v.systolicBP > TH.sbp || v.diastolicBP > TH.dbp
    };
  }

  function calculate(v, hasPneumonia) {
    var obs = observed(v), post = { "Covid-19": PRIORS["Covid-19"], "Pneumonia": PRIORS["Pneumonia"] };
    CONDITIONS.forEach(function (d) {
      Object.keys(obs).forEach(function (s) {
        if (obs[s]) post[d] = (LIKELIHOOD[d][s] * post[d]) / BASE_RATES[s];
        else post[d] = ((1 - LIKELIHOOD[d][s]) * post[d]) / (1 - BASE_RATES[s]);
      });
    });
    var ageFactor = Math.min(1.0, v.age / 80);
    CONDITIONS.forEach(function (d) {
      var al = 0.3 + 0.5 * ageFactor;
      post[d] = post[d] * al / (post[d] * al + (1 - post[d]) * (1 - al));
    });
    if (String(v.gender).toUpperCase() === "MALE") {
      CONDITIONS.forEach(function (d) { post[d] = post[d] * 1.2 / (post[d] * 1.2 + (1 - post[d])); });
    }
    if (hasPneumonia) {
      post["Pneumonia"] = 0.95;
      post["Covid-19"] = Math.max(post["Covid-19"], 0.30);
    }
    return { "Covid-19": round2(Math.min(0.95, post["Covid-19"])), "Pneumonia": round2(Math.min(0.95, post["Pneumonia"])), observed: obs };
  }

  /* Likelihood ratio each observation applied, per condition (used by F.3.4). */
  function factors(obs) {
    var out = [];
    Object.keys(obs).forEach(function (s) {
      var lr = {};
      CONDITIONS.forEach(function (d) {
        lr[d] = obs[s] ? LIKELIHOOD[d][s] / BASE_RATES[s] : (1 - LIKELIHOOD[d][s]) / (1 - BASE_RATES[s]);
      });
      out.push({ key: s, present: obs[s], label: SYMPTOM_LABEL[s], lr: lr });
    });
    return out;
  }

  function severity(p) { return p >= 0.7 ? "High" : p >= 0.4 ? "Moderate" : "Low"; }

  /* ---------- F.3 sub-functions ---------- */
  function f31(input, image, mode) {
    var c3 = DS.C3;
    if (mode === "failure") return { ok: false, status: "failed", reason: "The classifier service returned an error (simulated model failure)." };
    if (c3.acceptedViews.indexOf(image.view) === -1 || c3.acceptedExposure.indexOf(image.exposure) === -1) {
      return { ok: false, status: "rejected", reason: "Image not accepted under C.3: " + image.view + " view, " + image.exposure + " exposure. Supported: frontal film with adequate exposure." };
    }
    var score = image.cnnScore;
    return { ok: true, status: "done", score: score, positive: score > c3.threshold, threshold: c3.threshold, label: score > c3.threshold ? "Pneumonia" : "Normal" };
  }

  function f32(input, r31) {
    var post = calculate(input, r31.positive);
    var covid = post["Covid-19"], pneu = post["Pneumonia"];
    var normal = round2(Math.max(0, 1 - Math.max(covid, pneu)));
    var preds = [
      { label: "Pneumonia", confidence: pneu },
      { label: "Covid-19", confidence: covid },
      { label: "Normal", confidence: normal }
    ].sort(function (a, b) { return b.confidence - a.confidence; });
    return { ok: true, predictions: preds, top: preds[0], severity: severity(Math.max(covid, pneu)), observed: post.observed };
  }

  function f34(input, r31, r32, image) {
    var top = r32.top;
    var img = r31.positive
      ? "Image finding: classifier score " + r31.score.toFixed(2) + " is above the " + r31.threshold.toFixed(2) + " threshold, so the image supports pneumonia" + (image.region ? " (marked region: " + image.region.label.toLowerCase() + ")." : ".")
      : "Image finding: classifier score " + r31.score.toFixed(2) + " is below the " + r31.threshold.toFixed(2) + " threshold, so the image alone does not support pneumonia.";
    var fs = factors(r32.observed);
    var raised = fs.filter(function (f) { return f.present; }).map(function (f) {
      return f.label + " raised Pneumonia ×" + f.lr["Pneumonia"].toFixed(1) + " and COVID-19 ×" + f.lr["Covid-19"].toFixed(1);
    });
    var lowered = fs.filter(function (f) { return !f.present; }).map(function (f) { return f.label.replace(/ \(.*\)$/, ""); });
    return {
      summary: top.label + " ranks first at " + top.confidence.toFixed(2) + " (severity " + r32.severity.toLowerCase() + ").",
      image: img,
      raised: raised,
      absent: lowered,
      overlay: r31.positive && image.region ? image.region : null,
      caveat: "Scores are model outputs capped at 0.95, not validated probabilities. Use them as a prompt for review, not a diagnosis."
    };
  }

  /*
   * Run F.3 end to end. mode: "normal" | "failure" | "timeout".
   * onStep(id, state, payload) is called as each sub-function changes state.
   * speed: simulated seconds per real second (default 1). The demo shows a 60 s timeout at speed 20.
   */
  function run(input, opts, onStep) {
    opts = opts || {};
    var mode = opts.mode || "normal", speed = opts.speed || 1, image = DS.IMAGES[input.image];
    var started = performance.now(), simElapsed = function () { return (performance.now() - started) / 1000 * speed; };
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var status = [];
    var unavailable = function (reason) {
      onStep("F.3.3", "running", { note: "Checking IO.18 Analysis Status against C.3" });
      return wait(450).then(function () {
        var el = Math.min(simElapsed(), mode === "timeout" ? DS.C3.timeoutSeconds : simElapsed());
        onStep("F.3.3", "unavailable", { reason: reason, elapsed: el });
        onStep("F.3.4", "skipped", {});
        return { available: false, reason: reason, elapsedSeconds: el, status: status };
      });
    };

    onStep("F.3.1", "running", { note: "Classifying the accepted image" });
    if (mode === "timeout") {
      return new Promise(function (resolve) {
        var tick = setInterval(function () {
          var s = simElapsed();
          onStep("F.3.1", "running", { note: "Waiting for the classifier", elapsed: s });
          if (s >= DS.C3.timeoutSeconds) {
            clearInterval(tick);
            status.push({ step: "F.3.1", outcome: "no response" });
            onStep("F.3.1", "failed", { reason: "No response from the classifier." });
            resolve(unavailable("No result within " + DS.C3.timeoutSeconds + " seconds of image acceptance (C.3 timeout)."));
          }
        }, 100);
      });
    }

    var r31, r32, r34;
    return wait(700).then(function () {
      r31 = f31(input, image, mode);
      status.push({ step: "F.3.1", outcome: r31.status });
      if (!r31.ok) {
        onStep("F.3.1", "failed", { reason: r31.reason });
        onStep("F.3.2", "skipped", {});
        return unavailable(r31.reason);
      }
      onStep("F.3.1", "done", r31);
      onStep("F.3.2", "running", { note: "Refining with patient context" });
      return wait(650).then(function () {
        r32 = f32(input, r31);
        status.push({ step: "F.3.2", outcome: "done" });
        onStep("F.3.2", "done", r32);
        onStep("F.3.3", "running", { note: "Checking IO.18 Analysis Status against C.3" });
        return wait(450);
      }).then(function () {
        var el = simElapsed();
        if (el > DS.C3.timeoutSeconds) return unavailable("No result within " + DS.C3.timeoutSeconds + " seconds (C.3 timeout).");
        onStep("F.3.3", "available", { elapsed: el });
        onStep("F.3.4", "running", { note: "Building the explanation" });
        return wait(500).then(function () {
          r34 = f34(input, r31, r32, image);
          onStep("F.3.4", "done", r34);
          return { available: true, elapsedSeconds: simElapsed(), f31: r31, f32: r32, f34: r34, status: status };
        });
      });
    });
  }

  DS.engine = { run: run, calculate: calculate, ageFrom: ageFrom, factors: factors, f31: f31, f32: f32, f34: f34 };
})();
