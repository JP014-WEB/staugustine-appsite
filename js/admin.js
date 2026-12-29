import { getFirebase, getAuthKit } from "./firebase-config.js";
const $ = s => document.querySelector(s);
const { fs, db } = await getFirebase();
const { a, auth } = await getAuthKit();

// Guard - must login
a.onAuthStateChanged(auth, u => { if (!u) location.href = "admin-login.html"; });
$("#logoutBtn").onclick = () => a.signOut(auth).then(() => location.href = "admin-login.html");

// Tabs
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== "tab-" + b.dataset.tab);
});
const msg = (id, t) => { const el = $(id); if (el) el.textContent = t; };

// Load site/config into forms
const cfgSnap = await fs.getDoc(fs.doc(db, "site", "config"));
const cfg = cfgSnap.exists() ? cfgSnap.data() : {};
const fill = (form, obj) => { for (const [k, v] of Object.entries(obj)) { const el = form.elements[k]; if (el && v !== undefined) el.value = v; } };
fill($("#contentForm"), cfg); fill($("#settingsForm"), cfg);

// Save Content + Settings -> same doc, merge = never deletes other fields
$("#contentForm").onsubmit = async e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
  await fs.setDoc(fs.doc(db, "site", "config"), d, { merge: true });
  msg("#contentMsg", "Saved ✅ Refresh the website to see it.");
};
$("#settingsForm").onsubmit = async e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
  await fs.setDoc(fs.doc(db, "site", "config"), d, { merge: true });
  msg("#settingsMsg", "Saved ✅");
};

// Generic list renderer for slider / gallery / faq / courses
function renderList(elId, docs, makeRow) {
  $(elId).innerHTML = "";
  docs.forEach(d => {
    const row = document.createElement("div"); row.className = "item";
    row.append(makeRow(d.data()));
    const del = document.createElement("button"); del.className = "del"; del.textContent = "Delete";
    del.onclick = () => confirm("Delete?") && fs.deleteDoc(d.ref);
    row.append(del); $(elId).append(row);
  });
}
fs.onSnapshot(fs.collection(db, "site/slider"), s => renderList("#sliderList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<img src="${d.img}"><b>${d.title}</b> — ${d.sub || ""}`; return w;
}));
fs.onSnapshot(fs.collection(db, "site/gallery"), s => renderList("#galleryList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<img src="${d.img}"><b>${d.cap}</b>`; return w;
}));
fs.onSnapshot(fs.collection(db, "site/faq"), s => renderList("#faqList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<b>${d.q}</b><br>${d.a}`; return w;
}));
fs.onSnapshot(fs.collection(db, "courses"), s => renderList("#courseList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<b>${d.kind}: ${d.name}</b> — ${d.rules?.mean ? "Min mean " + d.rules.mean : "Open"}`; return w;
}));

// Add forms
$("#sliderForm").onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/slider"), { ...d, order: Date.now() }); e.target.reset(); };
$("#galleryForm").onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/gallery"), { ...d, order: Date.now() }); e.target.reset(); };
$("#faqForm").onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/faq"), { ...d, order: Date.now() }); e.target.reset(); };
$("#courseForm").onsubmit = async e => {
  e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || "").trim();
  const rules = g("mean") ? { mean: g("mean"), ...(g("english") && { english: g("english") }), ...(g("maths") && { maths: g("maths") }), ...(g("subject") && { subject: g("subject") }) } : null;
  await fs.addDoc(fs.collection(db, "courses"), { kind: g("kind"), name: g("name"), desc: g("desc"), rules, active: true, order: Date.now() });
  e.target.reset();
};

// Applications - reuse your existing logic
let ALL = [];
fs.onSnapshot(fs.query(fs.collection(db, "applications"), fs.orderBy("createdAt", "desc"), fs.limit(300)), s => {
  ALL = s.docs.map(d => ({ id: d.id, ...d.data() })); drawApps();
});
function drawApps() {
  const q = ($("#searchApps").value || "").toLowerCase();
  $("#appsList").innerHTML = "";
  ALL.filter(x => `${x.name} ${x.phone} ${x.course}`.toLowerCase().includes(q)).forEach(x => {
    const row = document.createElement("div"); row.className = "item";
    row.innerHTML = `<span><b>${x.name}</b><br>${x.phone} • ${x.course}<br>${x.comment || ""}</span>`;
    const del = document.createElement("button"); del.className = "del"; del.textContent = "Delete";
    del.onclick = () => confirm("Delete application?") && fs.deleteDoc(fs.doc(db, "applications", x.id));
    row.append(del); $("#appsList").append(row);
  });
}
$("#searchApps").oninput = drawApps;