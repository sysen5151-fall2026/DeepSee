/*
 * F.6 Manage Review Records (P.6 Review Record Subsystem), demo version.
 * Review records and the audit trail (SR18) are kept in this browser only
 * (localStorage when available, otherwise memory). Nothing is sent anywhere (SR11).
 */
window.DS = window.DS || {};
(function () {
  var KEY = "deepsee-local-demo-v2";
  var mem = { records: [], audit: [], seq: { rec: 0, evt: 0 } };
  function blankPeer() { return { credits: {}, ledger: [], given: [], shared: [], seq: 0 }; }
  function load() {
    try { var raw = window.localStorage.getItem(KEY); if (raw) mem = JSON.parse(raw); } catch (e) { /* memory only */ }
    mem.records = mem.records || []; mem.audit = mem.audit || []; mem.seq = mem.seq || { rec: 0, evt: 0 };
    mem.peer = mem.peer || blankPeer();
  }
  function persist() { try { window.localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } }
  function pad(n, w) { n = String(n); while (n.length < w) n = "0" + n; return n; }

  /* SR18: user identifier, timestamp, examination identifier, event type, event outcome, software and model versions. */
  function audit(user, examId, eventType, outcome, detail) {
    mem.seq.evt += 1;
    var e = {
      id: "EVT-" + pad(mem.seq.evt, 4), userId: user ? user.id : "anonymous", userName: user ? user.name : "",
      role: user ? user.role : "", timestamp: new Date().toISOString(), examId: examId || "", eventType: eventType,
      outcome: outcome, software: DS.VERSIONS.software, model: DS.VERSIONS.model, detail: detail || null
    };
    mem.audit.push(e); persist(); return e;
  }

  function saveRecord(rec) {
    mem.seq.rec += 1;
    rec.id = "REC-" + pad(mem.seq.rec, 4);
    rec.savedAt = new Date().toISOString();
    mem.records.push(rec);
    var stored = persist();
    return { record: rec, storedIn: stored ? "this browser (local storage)" : "this tab only (browser storage unavailable)" };
  }

  function clearAll() { mem = { records: [], audit: [], seq: { rec: 0, evt: 0 }, peer: blankPeer() }; persist(); }

  /*
   * Cross hospital peer review (proposed). Credits, reviews given and cases shared are kept in this
   * browser like everything else. No request leaves the page: the other hospitals are scripted.
   */
  function credit(user, delta, reason, ref) {
    var p = mem.peer, bal = (p.credits[user.id] || 0) + delta;
    p.credits[user.id] = bal;
    p.ledger.push({ userId: user.id, timestamp: new Date().toISOString(), delta: delta, reason: reason, ref: ref || "", balance: bal });
    persist(); return bal;
  }
  function newCode() {
    var a = "ABCDEFGHJKLMNPQRSTUVWXYZ", d = "23456789", r = function (set) { return set.charAt(Math.floor(Math.random() * set.length)); };
    mem.peer.seq += 1;
    return "PEER-" + r(d) + r(a) + r(d) + r(a);
  }
  var peer = {
    balance: function (userId) { return mem.peer.credits[userId] || 0; },
    credit: credit,
    ledger: function (userId) { return mem.peer.ledger.filter(function (l) { return !userId || l.userId === userId; }); },
    given: function (userId) { return mem.peer.given.filter(function (g) { return !userId || g.userId === userId; }); },
    addGiven: function (g) { g.timestamp = new Date().toISOString(); mem.peer.given.push(g); persist(); return g; },
    shared: function (userId) { return mem.peer.shared.filter(function (s) { return !userId || s.userId === userId; }); },
    addShared: function (s) { s.code = newCode(); s.sharedAt = new Date().toISOString(); s.reviews = []; mem.peer.shared.push(s); persist(); return s; },
    addReviews: function (code, reviews) {
      var s = mem.peer.shared.filter(function (x) { return x.code === code; })[0]; if (!s) return null;
      s.reviews = s.reviews.concat(reviews); s.receivedAt = new Date().toISOString(); persist(); return s;
    }
  };

  load();
  DS.store = {
    audit: audit, saveRecord: saveRecord, clearAll: clearAll, peer: peer,
    records: function () { return mem.records.slice(); },
    events: function () { return mem.audit.slice(); },
    eventsFor: function (examId) { return mem.audit.filter(function (e) { return e.examId === examId; }); }
  };
})();
