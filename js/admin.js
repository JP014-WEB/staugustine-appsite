import { getFirebase, getAuthKit } from "./firebase-config.js";
const $ = s => document.querySelector(s);
const { fs, db } = await getFirebase();
const { a, auth } = await getAuthKit();

// Guard - must login
a.onAuthStateChanged(auth, u => { if (!u) location.href = "admin-login.html"; });
const logoutBtn = $("#logoutBtn");
if (logoutBtn) logoutBtn.onclick = () => a.signOut(auth).then(() => location.href = "admin-login.html");

// Tabs
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== "tab-" + b.dataset.tab);
});
const msg = (id, t) => { const el = $(id); if (el) el.textContent = t; };

// Load site/config into forms
const cfgSnap = await fs.getDoc(fs.doc(db, "site", "config"));
const cfg = cfgSnap.exists() ? cfgSnap.data() : {};
const fill = (form, obj) => { if (!form) return; for (const [k, v] of Object.entries(obj)) { const el = form.elements[k]; if (el && v !== undefined) el.value = v; } };
fill($("#contentForm"), cfg); fill($("#settingsForm"), cfg);

// Save Content + Settings -> same doc, merge = never deletes other fields
// Firebase WINS: whatever you save here overrides index.html code
$("#contentForm").onsubmit = async e => {
  e.preventDefault();
  try {
    const d = Object.fromEntries(new FormData(e.target));
    await fs.setDoc(fs.doc(db, "site", "config"), d, { merge: true });
    msg("#contentMsg", "Saved ✅ Website will now show this (Firebase overrides code).");
  } catch (err) { console.error(err); msg("#contentMsg", "❌ Save failed: " + err.message); }
};
$("#settingsForm").onsubmit = async e => {
  e.preventDefault();
  try {
    const d = Object.fromEntries(new FormData(e.target));
    await fs.setDoc(fs.doc(db, "site", "config"), d, { merge: true });
    msg("#settingsMsg", "Saved ✅ Contacts / Logo / Socials updated on website.");
  } catch (err) { console.error(err); msg("#settingsMsg", "❌ Save failed: " + err.message); }
};

// Generic list renderer
function renderList(elId, docs, makeRow) {
  const el = $(elId); if (!el) return;
  el.innerHTML = "";
  // Sort by order so Admin list matches Website order
  const sorted = [...docs].sort((x, y) => (x.data().order || 0) - (y.data().order || 0));
  sorted.forEach(d => {
    const row = document.createElement("div"); row.className = "item";
    row.append(makeRow(d.data()));
    const del = document.createElement("button"); del.className = "del"; del.textContent = "Delete";
    del.onclick = async () => { if (confirm("Delete? This will also remove it from the website.")) { try { await fs.deleteDoc(d.ref); } catch (err) { alert("Delete failed: " + err.message); } } };
    row.append(del); el.append(row);
  });
  if (!sorted.length) el.innerHTML = "<p class='hint'>Empty — Firebase has nothing yet. Click ⚡ Seed once, or Add below.</p>";
}
fs.onSnapshot(fs.collection(db, "site/slider"), s => renderList("#sliderList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<img src="${d.img}"><b>${d.title}</b> — ${d.sub || ""}`; return w;
}), err => console.error("Slider listen failed:", err));
fs.onSnapshot(fs.collection(db, "site/gallery"), s => renderList("#galleryList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<img src="${d.img}"><b>${d.cap}</b>`; return w;
}), err => console.error("Gallery listen failed:", err));
fs.onSnapshot(fs.collection(db, "site/faq"), s => renderList("#faqList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<b>${d.q}</b><br>${d.a}`; return w;
}), err => console.error("FAQ listen failed:", err));
fs.onSnapshot(fs.collection(db, "courses"), s => renderList("#courseList", s.docs, d => {
  const w = document.createElement("span"); w.innerHTML = `<b>${d.kind}: ${d.name}</b> — ${d.rules?.mean ? "Min mean " + d.rules.mean : "Open"}`; return w;
}), err => console.error("Courses listen failed:", err));

// Add forms — Firebase WINS, so adding here = shows on website, deleting here = removes from website
$("#sliderForm").onsubmit = async e => { e.preventDefault(); try { const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/slider"), { ...d, order: Date.now() }); e.target.reset(); } catch (err) { alert("Add slide failed: " + err.message); } };
$("#galleryForm").onsubmit = async e => { e.preventDefault(); try { const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/gallery"), { ...d, order: Date.now() }); e.target.reset(); } catch (err) { alert("Add gallery failed: " + err.message); } };
$("#faqForm").onsubmit = async e => { e.preventDefault(); try { const d = Object.fromEntries(new FormData(e.target)); await fs.addDoc(fs.collection(db, "site/faq"), { ...d, order: Date.now() }); e.target.reset(); } catch (err) { alert("Add FAQ failed: " + err.message); } };
$("#courseForm").onsubmit = async e => {
  e.preventDefault();
  try {
    const f = new FormData(e.target), g = k => String(f.get(k) || "").trim();
    const rules = g("mean") ? { mean: g("mean"), ...(g("english") && { english: g("english") }), ...(g("maths") && { maths: g("maths") }), ...(g("subject") && { subject: g("subject") }) } : null;
    await fs.addDoc(fs.collection(db, "courses"), { kind: g("kind"), name: g("name"), desc: g("desc"), rules, active: true, order: Date.now() });
    e.target.reset();
  } catch (err) { alert("Add course failed: " + err.message); }
};

// Applications
let ALL = [];
fs.onSnapshot(fs.query(fs.collection(db, "applications"), fs.orderBy("createdAt", "desc"), fs.limit(300)), s => {
  ALL = s.docs.map(d => ({ id: d.id, ...d.data() })); drawApps();
}, err => console.error("Applications listen failed:", err));
function drawApps() {
  const q = ($("#searchApps").value || "").toLowerCase();
  const list = $("#appsList"); if (!list) return;
  list.innerHTML = "";
  ALL.filter(x => `${x.name} ${x.phone} ${x.course}`.toLowerCase().includes(q)).forEach(x => {
    const row = document.createElement("div"); row.className = "item";
    row.innerHTML = `<span><b>${x.name || "-"}</b><br>${x.phone || ""} • ${x.course || ""}<br>${x.comment || ""}</span>`;
    const del = document.createElement("button"); del.className = "del"; del.textContent = "Delete";
    del.onclick = () => confirm("Delete application?") && fs.deleteDoc(fs.doc(db, "applications", x.id));
    row.append(del); list.append(row);
  });
  if (!ALL.length) list.innerHTML = "<p class='hint'>No applications yet.</p>";
}
const searchEl = $("#searchApps"); if (searchEl) searchEl.oninput = drawApps;

// ===== SEED ONCE: Move code presets into Firebase so Admin owns everything =====
const seedBtn = document.getElementById("seedBtn");
if (seedBtn) seedBtn.onclick = async () => {
  if (!confirm("Seed 5 slides + 10 gallery + 7 FAQ + 6 courses + all texts to Firebase? Click OK only ONCE. If you already seeded, clicking again will DUPLICATE.")) return;
  seedBtn.disabled = true; seedBtn.textContent = "Seeding... please wait";
  try {
    const SLIDES = [
      { img: "images/campus1.jpg", title: "Campus One • Ishiara", sub: "Quiet grounds for focus, faith & friendship", order: 1 },
      { img: "images/campus2.jpg", title: "Campus Two", sub: "January 2027 Open — 15% offer on fees", order: 2 },
      { img: "images/campus3.jpg", title: "Campus Three", sub: "Charity in Truth • Since 1991", order: 3 },
      { img: "images/campus4.jpg", title: "Campus Four", sub: "Learn, grow, lead", order: 4 },
      { img: "images/campus5.jpg", title: "Campus Five", sub: "Owned by Diocese of Embu", order: 5 },
    ];
    const GALLERY = [
      { img: "images/campus1.jpg", cap: "Our Latest Graduation", order: 1 },
      { img: "images/campus2.jpg", cap: "Happy Moments", order: 2 },
      { img: "images/campus3.jpg", cap: "See Students Learning", order: 3 },
      { img: "images/campus4.jpg", cap: "See Teachers Teaching", order: 4 },
      { img: "images/campus5.jpg", cap: "Faith & Community", order: 5 },
      { img: "images/campus6.jpg", cap: "In The Classroom", order: 6 },
      { img: "images/campus7.jpg", cap: "Our Campus Life", order: 7 },
      { img: "images/campus8.jpg", cap: "Proud Moments", order: 8 },
      { img: "images/campus9.jpg", cap: "Together in Prayer", order: 9 },
      { img: "images/campus10.jpg", cap: "Friendship & Growth", order: 10 },
    ];
    const FAQS = [
      { q: "When does the college open for January 2027?", a: "College opens on 5 January 2027. Intakes are ongoing now — apply early to enjoy the 15% offer on fees.", order: 1 },
      { q: "What KCSE grade do I need to join?", a: "Diploma in Secondary Teacher Education needs mean grade C+ and above. Diploma in Primary and Guidance & Counselling needs mean grade C and above. Certificates in Computer Packages, ICT and Coding — apply and our admissions team will guide you on enrolment.", order: 2 },
      { q: "How do I check if I qualify?", a: "Go to Check Eligibility & Apply, select your course, enter your KCSE grades. The system will tell you instantly if you qualify, and show you other courses you qualify for.", order: 3 },
      { q: "How do I apply?", a: "Select your course, check eligibility, fill in your name and WhatsApp number, then submit. We will contact you on WhatsApp. You can also tap the green WhatsApp button to message us directly.", order: 4 },
      { q: "Is there a fee offer?", a: "Yes! Enjoy 15% offer on fees for January 2027 intake. Contact us on 0722 908 044 for the full fee structure.", order: 5 },
      { q: "Where is the college located?", a: "We are in Ishiara, Embu County. Owned by the Diocese of Embu and affiliated with Catholic University of Eastern Africa (CUEA). Open Google Maps in the footer to find us.", order: 6 },
      { q: "Can I visit before applying?", a: "Yes, you are welcome to visit the college in Ishiara. Call 0722 908 044 or WhatsApp us on 0714 661 321 to book your visit.", order: 7 },
    ];
    const COURSES = [
      { kind: "Diploma", name: "Secondary Teacher Education", desc: "Train to teach in secondary schools in your two teaching subjects.", rules: { mean: "C+", english: "C", maths: "D+", subject: "C+" }, active: true, order: 1 },
      { kind: "Diploma", name: "Primary Teacher Education (PP&P)", desc: "Train to teach pre-primary and primary learners.", rules: { mean: "C", onlyMean: true }, active: true, order: 2 },
      { kind: "Diploma", name: "Guidance and Counselling Psychology", desc: "Support learners and communities as a professional counsellor.", rules: { mean: "C", onlyMean: true }, active: true, order: 3 },
      { kind: "Certificate", name: "Computer Packages", desc: "Word, Excel, PowerPoint, internet and email for any office job.", rules: null, active: true, order: 4 },
      { kind: "Certificate", name: "ICT", desc: "Computer fundamentals, networks, hardware and digital skills.", rules: null, active: true, order: 5 },
      { kind: "Certificate", name: "Programming and Coding", desc: "Build websites and apps with HTML, CSS, JavaScript and more.", rules: null, active: true, order: 6 },
    ];
    for (const s of SLIDES) await fs.addDoc(fs.collection(db, "site/slider"), s);
    for (const g of GALLERY) await fs.addDoc(fs.collection(db, "site/gallery"), g);
    for (const f of FAQS) await fs.addDoc(fs.collection(db, "site/faq"), f);
    for (const c of COURSES) await fs.addDoc(fs.collection(db, "courses"), c);
    await fs.setDoc(fs.doc(db, "site", "config"), {
      notice: "Intakes ongoing! Enjoy 15% offer on fees. College opens 5 January. • Apply now for January 2027 — Check eligibility in 2 mins. • Call 0722 908 044 • WhatsApp 0714 661 321 •",
      heroScript: "Welcome to St. Augustine", heroTag: "January 2027 intake open",
      heroTitle: "Become the teacher your community needs.",
      heroLead: "Teaching diplomas, guidance and counselling, and practical ICT and coding certificates. Check if you qualify in two minutes.",
      chip1Num: "1991", chip1Label: "Established", chip2Num: "CUEA", chip2Label: "Affiliated", chip3Num: "5 Jan", chip3Label: "Opening date",
      whyTitle: "Why St. Augustine’s College",
      whyAbout: "Established in 1991 and owned by the Diocese of Embu, St. Augustine TTC Ishiara forms professional educators through Charity in Truth.",
      storyTitle: "Our Story — Charity in Truth",
      storyText: "Founded by the first Bishop of Embu, His Grace Cardinal John Njue, with an aim of moulding, training and forming teachers of integrity. Watch, then explore life at St. Augustine.",
      youtubeId: "u3dMwxRdoVE", videoTitle: "Watch: Who We Are in 30 Seconds",
      videoSub: "Real students, real teachers, real faith. No hiding. Tap 🔊 Tap to unmute on video for sound.",
      applyTitle: "See where you will learn", applyText: "Quiet grounds in Ishiara, Embu, built for focus, faith and friendship.",
      phone1: "0722 908 044", phone2: "0735 424 580", wa: "254714661321", email: "st.augustintc@gmail.com", location: "Ishiara, Embu County",
      mapQuery: "St. Augustine Teachers Training College Ishiara", mainWebsite: "https://staugustinecollege.ac.ke/",
      fb: "https://facebook.com/", ig: "https://instagram.com/", x: "https://x.com/", tk: "https://tiktok.com/", tg: "https://t.me/", yt: "https://youtube.com/",
      photo1: "images/campus1.webp", photo2: "images/campus2.webp", logo: "images/logo.png"
    }, { merge: true });
    alert("Seeded ✅ Admin now overrides everything. Refresh website in Incognito.");
  } catch (err) { console.error(err); alert("Seed failed: " + err.message); }
  seedBtn.disabled = false; seedBtn.textContent = "⚡ Seed Presets to Firebase (Click ONCE)";
};