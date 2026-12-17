/*
 * DeepSee local demo v2: model identifiers, users and synthetic cases.
 * Every case and image here is invented for the course demo. None describes a real person.
 * IDs (F.x, P.x, IO.x, C.x, SRx) are the ones in the DeepSee Innoslate model.
 */
window.DS = window.DS || {};

DS.VERSIONS = {
  software: "DeepSee local demo 2.1.0",
  model: "cnn-pneumonia-v1 (simulated output)",
  knowledge: "kb-bayes-v1 (port of knowledge_base.py)"
};

/* F.0.1 Authenticate Users and Enforce Access Permissions: the demo access-control matrix (SR12). */
DS.ROLES = {
  clinician: { label: "Clinician", canReview: true, canFinalize: true, canReport: true, canPeer: true },
  observer: { label: "Resident observer", canReview: true, canFinalize: false, canReport: false, canPeer: false },
  leadership: { label: "Hospital leadership", canReview: false, canFinalize: false, canReport: true, canPeer: false }
};
DS.USERS = [
  { id: "u-rivera", name: "Dr. Alex Rivera", role: "clinician" },
  { id: "u-chen", name: "Sam Chen", role: "observer" },
  { id: "u-lee", name: "Jordan Lee", role: "leadership" }
];

/* First-level architecture: one function, one subsystem (team document Table 1). */
DS.FIRST_LEVEL = [
  { f: "F.1", fn: "Collect Case Information", p: "P.1", asset: "Case Intake Subsystem", assetId: "297075", io: "in I.1, I.2 · out IO.4", sr: "SR6" },
  { f: "F.2", fn: "Review and Confirm Inputs", p: "P.2", asset: "Input Validation Subsystem", assetId: "297076", io: "in IO.4 · ctrl C.1 · out IO.5", sr: "SR6" },
  { f: "F.3", fn: "Perform Clinical Analysis", p: "P.3", asset: "Clinical Analysis Subsystem", assetId: "199385", io: "in IO.5, I.3 · ctrl C.3 · out IO.8, IO.9, IO.12", sr: "SR1 to SR4, SR11, SR13" },
  { f: "F.4", fn: "Present Explainable Clinical Results", p: "P.4", asset: "Result Presentation Subsystem", assetId: "199380", io: "in IO.8, IO.9, IO.12 · ctrl C.1, C.3 · out O.1, O.2", sr: "SR1, SR6, SR16" },
  { f: "F.5", fn: "Record Clinician Decision", p: "P.5", asset: "Decision Capture Subsystem", assetId: "297077", io: "in I.3 · ctrl C.1 · out IO.14", sr: "SR5" },
  { f: "F.6", fn: "Manage Review Records", p: "P.6", asset: "Review Record Subsystem", assetId: "199396", io: "in IO.14 · ctrl C.2 · out IO.16, O.3, O.4", sr: "SR10, SR18" }
];

/* Second-level architecture of F.3 (team document Section 2, Table 2). */
DS.F3 = [
  { f: "F.3.1", fn: "Analyze Chest X-ray Image", p: "P.3.1", asset: "Chest X-ray CNN", assetId: "199393", inputs: "IO.5, I.3", ctrl: "C.3", outputs: "IO.17, IO.18" },
  { f: "F.3.2", fn: "Refine and Rank Differential", p: "P.3.2", asset: "Knowledge Layer", assetId: "199394", inputs: "IO.5, IO.17", ctrl: "C.3", outputs: "IO.8, IO.18" },
  { f: "F.3.3", fn: "Evaluate Analysis Availability", p: "P.3.3", asset: "Analysis Status Monitor", assetId: "297085", inputs: "IO.18", ctrl: "C.3", outputs: "IO.12 (unavailable)" },
  { f: "F.3.4", fn: "Generate Clinical Explanation", p: "P.3.4", asset: "Explanation Generator", assetId: "297086", inputs: "IO.8", ctrl: "C.3", outputs: "IO.9" }
];

DS.IO = {
  "I.1": "Chest X-ray Images", "I.2": "Patient and Case Information", "I.3": "Analysis submission (Clinician Decisions and Approvals)",
  "IO.4": "Case Information", "IO.5": "Confirmed Inputs", "IO.8": "Clinical Analysis Result", "IO.9": "Clinical Explanation",
  "IO.12": "Analysis Unavailable Notice", "IO.14": "Clinician Decision", "IO.16": "Save Confirmation",
  "IO.17": "Image Finding Scores", "IO.18": "Analysis Status",
  "C.1": "Clinical Use and Review Rules", "C.2": "Access Control and Data Protection Policies", "C.3": "Analysis Acceptance and Timeout Criteria",
  "O.1": "Explainable Clinical Results", "O.2": "Analysis Unavailability Notifications", "O.3": "Clinical Review and Audit Records", "O.4": "Operational Performance Reports"
};

/* C.3 Analysis Acceptance and Timeout Criteria, as used by the demo. */
DS.C3 = {
  acceptedViews: ["PA", "AP"],
  acceptedExposure: ["adequate"],
  threshold: 0.5,      // classifier decision threshold (model_predict.py PNEUMONIA_THRESHOLD)
  timeoutSeconds: 60   // SR2 / SR13
};

/*
 * Synthetic chest X-ray images. cnnScore is the classifier output PREPARED with each image:
 * the demo does not run a neural network. In the product, F.3.1 runs
 * backend/core/imaging_service/model (cnn-pneumonia-v1) on the uploaded image.
 */
DS.IMAGES = {
  "cxr-opacity": { src: "assets/xray/cxr-opacity.png", title: "Right lower zone opacity", view: "PA", exposure: "adequate", cnnScore: 0.91,
    region: { x: 16, y: 55, w: 25.4, h: 21.5, label: "Right lower zone" } },
  "cxr-clear": { src: "assets/xray/cxr-clear.png", title: "Lungs appear clear", view: "PA", exposure: "adequate", cnnScore: 0.12, region: null },
  "cxr-clear-2": { src: "assets/xray/cxr-clear.png", title: "Lungs appear clear", view: "PA", exposure: "adequate", cnnScore: 0.07, region: null },
  "cxr-poor": { src: "assets/xray/cxr-poor-quality.png", title: "Rotated, underexposed portable film", view: "AP", exposure: "underexposed", cnnScore: null, region: null },
  /* Images of the synthetic cases that other hospitals share on the peer review page. */
  "peer-left-lower": { src: "assets/xray/peer-left-lower.png", title: "Shared film 1", view: "PA", exposure: "adequate", cnnScore: 0.89,
    region: { x: 62.5, y: 55, w: 16, h: 21.5, label: "Left lower zone" } },
  "peer-clear-a": { src: "assets/xray/peer-clear-a.png", title: "Shared film 2", view: "PA", exposure: "adequate", cnnScore: 0.10, region: null },
  "peer-right-upper": { src: "assets/xray/peer-right-upper.png", title: "Shared film 3", view: "PA", exposure: "adequate", cnnScore: 0.31, region: null },
  "peer-clear-b": { src: "assets/xray/peer-clear-b.png", title: "Shared film 4", view: "PA", exposure: "adequate", cnnScore: 0.08, region: null }
};

/* I.1 + I.2 for each synthetic case. Field names match the product API (views.py upload_scan). */
DS.CASES = [
  { id: "case-a", patientId: "SYN-1001", examId: "EX-24001", title: "Fever and productive cough",
    teaser: "67-year-old with 3 days of fever and cough.", image: "cxr-opacity",
    indication: "Fever and productive cough for 3 days. Rule out pneumonia.",
    birthdate: "1959-05-12", gender: "Male", temperature: 38.9, systolicBP: 128, diastolicBP: 82, heartRate: 88,
    hasCough: true, hasHeadaches: false, canSmellTaste: true },
  { id: "case-b", patientId: "SYN-1002", examId: "EX-24002", title: "Fever, headache, loss of smell",
    teaser: "34-year-old, fever and new loss of smell. Film looks clear.", image: "cxr-clear",
    indication: "Fever, headache and loss of smell for 2 days. Chest film to assess lungs.",
    birthdate: "1992-02-03", gender: "Female", temperature: 38.2, systolicBP: 118, diastolicBP: 76, heartRate: 84,
    hasCough: false, hasHeadaches: true, canSmellTaste: false },
  { id: "case-c", patientId: "SYN-1003", examId: "EX-24003", title: "Mild cough, routine film",
    teaser: "45-year-old with a mild cough and normal vitals.", image: "cxr-clear-2",
    indication: "Mild cough for 1 week, no fever. Routine chest film.",
    birthdate: "1981-09-21", gender: "Female", temperature: 36.8, systolicBP: 122, diastolicBP: 80, heartRate: 72,
    hasCough: true, hasHeadaches: false, canSmellTaste: true },
  { id: "case-d", patientId: "SYN-1004", examId: "EX-24004", title: "Portable film, poor positioning",
    teaser: "72-year-old, bedside film that does not meet the acceptance criteria.", image: "cxr-poor",
    indication: "Shortness of breath. Portable AP film taken at the bedside.",
    birthdate: "1954-11-30", gender: "Male", temperature: 37.6, systolicBP: 138, diastolicBP: 88, heartRate: 98,
    hasCough: true, hasHeadaches: false, canSmellTaste: true }
];

/* Stakeholder requirements the demo exercises, and where (SPEC.md traceability). */
DS.SR = [
  { id: "SR1", name: "Explanation of Results", where: "F.3.4 explanation and evidence on the F.4 results step", status: "Shown" },
  { id: "SR2", name: "Analysis Response Time", where: "Elapsed time on every analysis; 60 s limit in F.3.3; response times in the report", status: "Shown (simulated timing)" },
  { id: "SR3, SR4", name: "Detection Sensitivity and Specificity", where: "Needs an independent test set; not demonstrable in a demo", status: "Not demonstrated" },
  { id: "SR5", name: "Clinician Control of Final Decisions", where: "F.5: only a clinician can finalize; observers cannot", status: "Shown" },
  { id: "SR6", name: "Integrated Clinical Review", where: "F.4 shows image, result, patient ID and clinical indication together", status: "Shown" },
  { id: "SR10", name: "Operational Performance Reporting", where: "Reports: exam count, review rate, response times, failure rate", status: "Shown (this browser only)" },
  { id: "SR11", name: "Patient Data Containment", where: "Runs entirely in this browser; no network requests. Peer review is simulated here; a real network would send a de-identified image out, so SR11 would need a team decision", status: "Shown" },
  { id: "SR12", name: "Authorized Access", where: "F.0.1 sign in with a role from the access matrix", status: "Shown (demo users, no passwords)" },
  { id: "SR13", name: "Analysis Unavailability Notification", where: "F.3.3 Unavailable branch: failure or no result within 60 s", status: "Shown" },
  { id: "SR16", name: "Clinical Responsibility Notice", where: "Notice on every result view", status: "Shown" },
  { id: "SR18", name: "Audit Record of System Use", where: "F.6 audit trail: user, time, exam, event, outcome, versions", status: "Shown (this browser only)" }
];

/* Lab 13: OpsCon elements (Innoslate Asset Diagram for the Universe context) and their as built status. */
DS.OPSCON = [
  { id: "C.0", name: "DeepSee Clinical Decision Support System", iface: "The system itself",
    repo: "frontend/ (clinician workspace), backend/core/ (analysis service, Chest X-ray CNN, knowledge layer)",
    status: "working", note: "UC.1 is implemented end to end. P.4 to P.6 are partial.",
    demo: "F.1 to F.6 with F.3.1 to F.3.4. Knowledge layer ported from the product; classifier score simulated." },
  { id: "X.C.1.1", name: "Clinician", iface: "Clinical Review Interaction",
    repo: "frontend/app/, frontend/components/ui/, backend/core/auth_service/",
    status: "working", note: "",
    demo: "Three demo roles from the access matrix, no passwords." },
  { id: "X.C.1.3", name: "Clinical Data Source", iface: "Clinical Data Input; Case Image and Context Retrieval",
    repo: "frontend/components/ui/ImageUploader.tsx, samples in frontend/assets/x-ray-images/",
    status: "partial", note: "Image file picked on the workstation, context typed by the clinician. No PACS or EHR connection.",
    demo: "Four synthetic cases with schematic X-rays." },
  { id: "X.C.1.2", name: "Hospital IT / Local Network", iface: "On-Premise Network Interface",
    repo: "docs/adr/0001-initial-toolchain.md, frontend/.env.example, backend/.env.example",
    status: "partial", note: "Runs on one local machine, no public AI endpoint. No hospital deployment or egress test.",
    demo: "Runs offline in this browser with no network requests." },
  { id: "X.C.1.5", name: "Development and Maintenance Team", iface: "Model and Rule Updates",
    repo: ".github/workflows/, tests/, backend/core/imaging_service/model/, knowledge_base.py",
    status: "partial", note: "CI and 25 requirement tests on every push; model versioned as cnn-pneumonia-v1. No update or rollback procedure.",
    demo: "Model name and version shown with every result." },
  { id: "X.C.1.6", name: "Authorized Privacy and Compliance Reviewers", iface: "Authorized Review and Audit Access",
    repo: "None. Saved reviews stay in the browser (frontend/utils/caseHistory.ts).",
    status: "notbuilt", note: "No audit record and no reviewer access.",
    demo: "Simulated: Records shows an audit trail kept in this browser only." },
  { id: "X.C.1.7", name: "Authorized Hospital Leadership", iface: "Operational Performance Reporting",
    repo: "None",
    status: "notbuilt", note: "No performance report function (SR10 not started).",
    demo: "Simulated: Reports builds the leadership report from this browser's records." }
];
DS.OPSCON.push({ id: "Proposed", name: "Peer reviewers at other hospitals", iface: "Cross hospital peer review (not yet in the Innoslate model)",
  repo: "None",
  status: "notbuilt", note: "New idea after Lab 13. Needs a new external element, a new function and a decision on SR11.",
  demo: "Simulated: the Peer review page, with scripted cases and responses from other hospitals." });
DS.STATUS_LABEL = { working: "Working", partial: "Partial", notbuilt: "Not yet built" };
DS.CHANGED = "The model retired the clinician workstation store as an external element and moved saved reviews inside the system. The code still keeps them in browser storage, so the change is modeled and not yet built.";
DS.LEFT = [
  { n: 6, t: "Audit records and reviewer access (SR18, X.C.1.6)" },
  { n: 7, t: "Operational performance report (SR10, X.C.1.7)" },
  { n: 8, t: "Clinical data source intake: DICOM and PACS (X.C.1.3)" },
  { n: 9, t: "Model and rule update procedure (X.C.1.5)" },
  { n: 10, t: "Local network deployment and egress test (SR11, X.C.1.2)" },
  { n: 11, t: "Bring the context documents in line with the current model" }
];

/*
 * Cross hospital peer review (proposed, not yet in the Innoslate model).
 * A clinician checks a DeepSee result from another hospital against the X-ray and earns a credit.
 * Credits pay for reviewers of the clinician's own cases. Only the image and the DeepSee result are
 * shared: no name, no identifiers, no patient context. Everything here is scripted for the demo.
 */
DS.PEER = {
  earnPerReview: 1,       // credits earned for each review given
  costPerReviewer: 1,     // credits spent for each reviewer requested
  maxReviewers: 3,
  /* What a reviewer never sees. */
  withheld: ["Patient name", "Patient ID and exam ID", "Age and sex", "Vitals and symptoms", "Clinical indication", "Sending hospital and clinician", "The clinician's own interpretation"],
  /* Cases waiting for review. result is the DeepSee output PREPARED with each synthetic case, in the same shape as IO.8. */
  incoming: [
    { code: "PEER-7F3K", image: "peer-left-lower", waiting: "2 h",
      result: { predictions: [{ label: "Pneumonia", confidence: 0.93 }, { label: "Covid-19", confidence: 0.21 }, { label: "Normal", confidence: 0.07 }], severity: "High" } },
    { code: "PEER-2M9Q", image: "peer-clear-a", waiting: "5 h",
      result: { predictions: [{ label: "Covid-19", confidence: 0.95 }, { label: "Pneumonia", confidence: 0.22 }, { label: "Normal", confidence: 0.05 }], severity: "High" } },
    { code: "PEER-5H8D", image: "peer-right-upper", waiting: "9 h",
      result: { predictions: [{ label: "Normal", confidence: 0.71 }, { label: "Pneumonia", confidence: 0.29 }, { label: "Covid-19", confidence: 0.08 }], severity: "Low" } },
    { code: "PEER-9T4C", image: "peer-clear-b", waiting: "1 d",
      result: { predictions: [{ label: "Normal", confidence: 0.92 }, { label: "Pneumonia", confidence: 0.08 }, { label: "Covid-19", confidence: 0.05 }], severity: "Low" } }
  ],
  verdicts: { agree: "Agree", disagree: "Disagree", unsure: "Cannot tell" },
  seeInstead: ["Normal", "Pneumonia", "Covid-19", "Other finding"],
  /* Scripted replies from other hospitals to a case the clinician shares. Picked by what the image shows and what DeepSee ranked first. */
  replies: {
    agreeDisease: ["Opacity is visible where it is marked. The finding fits the film.", "Agree. Consolidation in the marked zone.", "Consistent with the film. No second focus seen."],
    agreeNormal: ["No focal opacity on this film. Agree.", "Lungs look clear. Agree with the result.", "Nothing focal. Agree."],
    disagreeClear: ["Lungs look clear on this film. The image alone does not support this finding.", "No opacity seen. If the ranking comes from symptoms, the film does not confirm it.", "Cannot confirm or exclude from one frontal film."],
    disagreeMissed: ["There is an opacity on this film. I would not call it normal.", "Focal opacity present. Suggest a second read.", "Possible opacity; the film is not clearly normal."]
  }
};
