import { getFirebase } from "./firebase-config.js";
const $ = (s) => document.querySelector(s);
let WA = "254714661321";

/* ---------- DEFAULTS = BACKUP ONLY, Firebase wins ---------- */
const DEFAULTS = [
  { id: "sec", kind: "Diploma", name: "Secondary Teacher Education", desc: "Train to teach in secondary schools in your two teaching subjects.", rules: { mean: "C+", english: "C", maths: "D+", subject: "C+" } },
  { id: "pri", kind: "Diploma", name: "Primary Teacher Education (PP&P)", desc: "Train to teach pre-primary and primary learners.", rules: { mean: "C", onlyMean: true } },
  { id: "gcp", kind: "Diploma", name: "Guidance and Counselling Psychology", desc: "Support learners and communities as a professional counsellor.", rules: { mean: "C", onlyMean: true } },
  { id: "cpk", kind: "Certificate", name: "Computer Packages", desc: "Word, Excel, PowerPoint, internet and email for any office job.", rules: null },
  { id: "ict", kind: "Certificate", name: "ICT", desc: "Computer fundamentals, networks, hardware and digital skills.", rules: null },
  { id: "cod", kind: "Certificate", name: "Programming and Coding", desc: "Build websites and apps with HTML, CSS, JavaScript and more.", rules: null }
];
let COURSES = [...DEFAULTS];
const PTS = { A: 12, "A-": 11, "B+": 10, B: 9, "B-": 8, "C+": 7, C: 6, "C-": 5, "D+": 4, D: 3, "D-": 2, E: 1 };
const LABEL = { mean: "Mean grade", english: "English", maths: "Mathematics" };
const full = (c) => `${c.kind} in ${c.name}`;
const byId = (id) => COURSES.find((c) => c.id === id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const setText = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== "") el.textContent = val; };
const setHref = (id, val) => { const el = document.getElementById(id); if (el && val) el.href = val; };

function renderCourses() {
  const grid = $("#courseGrid"); if (!grid) return;
  grid.innerHTML = COURSES.map((c) => `<article class="card ${c.rules ? "" : "open"}"><span class="kind">${esc(c.kind)}</span><h3>${esc(c.name)}</h3><p>${esc(c.desc || "")}</p><span class="req">${c.rules ? "Min. mean grade " + esc(c.rules.mean) : "Apply now"}</span><button data-pick="${esc(c.id)}">Check &amp; apply</button></article>`).join("");
  const sel = $("#course"); if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = `<option value="">Select a course</option>` + COURSES.map((c) => `<option value="${esc(c.id)}">${esc(full(c))}</option>`).join("");
  sel.value = cur;
}
document.querySelectorAll(".g").forEach((s) => (s.innerHTML = `<option value="">Select</option>` + Object.keys(PTS).map((g) => `<option>${g}</option>`).join("")));
renderCourses();
const yrEl = $("#yr"); if (yrEl) yrEl.textContent = new Date().getFullYear();

let cur = 0, slideTimer = null, sliderBound = false;
function initSlider() {
  const slides = document.querySelectorAll(".slide"), dots = document.querySelectorAll(".dot");
  function showSlide(n) { slides.forEach((s, i) => s.classList.toggle("active", i === n)); dots.forEach((d, i) => d.classList.toggle("active", i === n)); cur = n; }
  if (!sliderBound) { sliderBound = true; dots.forEach((d, i) => d.addEventListener("click", () => showSlide(i))); }
  if (slides.length) { clearInterval(slideTimer); slideTimer = setInterval(() => showSlide((cur + 1) % slides.length), 4000); }
}
initSlider();

const vals = () => Object.fromEntries(new FormData($("#form")));
const SUBJ = ["maths", "english", "kiswahili", "subject1", "subject2"];
function failures(c, v) {
  const r = c.rules, f = []; if (!r) return f;
  if (r.onlyMean) { if (PTS[v.mean] < PTS[r.mean]) f.push(`Mean grade ${r.mean} or above`); return f; }
  for (const k of ["mean", "english", "maths"]) if (r[k] && PTS[v[k]] < PTS[r[k]]) f.push(`${LABEL[k]} ${r[k]} or above`);
  if (r.subject && (PTS[v.subject1] < PTS[r.subject] || PTS[v.subject2] < PTS[r.subject])) f.push(`both teaching subjects ${r.subject} or above`);
  return f;
}
function showEl(el, show, display) { if (!el) return; if (!show) { el.style.display = "none"; el.setAttribute("hidden", ""); } else { el.style.display = display; el.removeAttribute("hidden"); el.hidden = false; } }
function evaluate() {
  const form = $("#form"); if (!form) return { ok: false };
  const v = vals(), c = byId(v.course), box = $("#result");
  showEl($("#kcse"), !!(c && c.rules), "grid"); showEl($("#openNote"), !!(c && !c.rules), "block");
  const onlyMean = !!(c && c.rules && c.rules.onlyMean);
  document.querySelectorAll("#kcse label").forEach(function (l) { const sel = l.querySelector("select"); if (!sel) return; l.style.display = (onlyMean && sel.name !== "mean") ? "none" : ""; });
  if (box) { box.className = ""; box.innerHTML = ""; }
  const det = $("#details"); if (det) det.hidden = true;
  const clEl = $("#cluster"); if (clEl) clEl.textContent = "";
  if (!c) return { ok: false };
  if (!c.rules) { if (det) det.hidden = false; return { ok: true }; }
  if (onlyMean) { if (!v.mean) return { ok: false, pending: true }; } else if (["mean", ...SUBJ].some(k => !v[k])) return { ok: false, pending: true };
  const f = failures(c, v);
  if (!f.length) { if (box) { box.className = "ok"; box.textContent = `You qualify for the ${full(c)}. Fill in your details below.`; } if (det) det.hidden = false; return { ok: true }; }
  const alts = COURSES.filter(x => x.id !== c.id && !failures2(x, v));
  if (box) { box.className = "no"; box.innerHTML = `You do not yet meet the minimum for the ${esc(full(c))}: ${esc(f.join(", "))}.` + (alts.length ? `<br>You qualify for:<br>${alts.map(a => `<button type="button" data-pick="${esc(a.id)}">${esc(full(a))}</button>`).join("")}` : ""); }
  return { ok: false };
}
const failures2 = (c, v) => c.rules && failures(c, v).length;
document.addEventListener("click", (e) => { const p = e.target.closest("[data-pick]"); if (p) { const sel = $("#course"); if (sel) sel.value = p.dataset.pick; evaluate(); document.getElementById("apply")?.scrollIntoView(); } });
$("#form")?.addEventListener("change", evaluate);
$("#course")?.addEventListener("change", evaluate);
const burger = $("#burger"), nav = $("#nav");
burger?.addEventListener("click", () => { const o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", o); });
nav?.addEventListener("click", () => nav.classList.remove("open"));
const clean = (s) => String(s || "").normalize("NFKC").replace(/[<>`{}\\-\u001f]/g, "").replace(/\s+/g, " ").trim();
const NAME = /^[A-Za-z][A-Za-z'.-]{1,29}( [A-Za-z][A-Za-z'.-]{1,29}){1,3}$/;
const PHONE = /^(?:\+?254|0)([71]\d{8})$/;
const MAIL = /^[a-z0-9._%+-]{3,40}@([a-z0-9-]+\.)+[a-z]{2,}$/i;
const PROVIDERS = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com", "proton.me", "protonmail.com"];
const validMail = (m) => MAIL.test(m) && (PROVIDERS.includes(m.split("@")[1].toLowerCase()) || /\.ac\.ke$/i.test(m));
const MAX = 5, WINDOW = 5 * 60000;
function waitMinutes() { try { const now = Date.now(), a = JSON.parse(localStorage.getItem("aps") || "[]").filter(t => now - t < WINDOW); localStorage.setItem("aps", JSON.stringify(a)); return a.length >= MAX ? Math.ceil((WINDOW - (now - a[0])) / 60000) : 0; } catch { return 0; } }
const markSent = () => { try { const a = JSON.parse(localStorage.getItem("aps") || "[]"); a.push(Date.now()); localStorage.setItem("aps", JSON.stringify(a)); } catch {} };
$("#form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = vals(), msg = $("#formMsg"), btn = $("#submit"), c = byId(v.course);
  const bad = (t) => { if (msg) { msg.className = "no"; msg.textContent = t; } };
  if (v.website) return;
  if (!c || !evaluate().ok) return bad("Please complete the eligibility check first.");
  const name = clean(v.name), phone = String(v.phone).replace(/[\s-]/g, ""), email = clean(v.email).toLowerCase(), comment = clean(v.comment);
  if (!NAME.test(name)) return bad("Enter your first and last name, using letters only.");
  const pm = phone.match(PHONE); if (!pm) return bad("Enter a valid Kenyan mobile number, like 0722 123 456.");
  if (email && !validMail(email)) return bad("Enter a real email, like name@gmail.com or name@yahoo.com.");
  if (/https?:|www\.|\.com\/|script/i.test(comment)) return bad("Links and code are not allowed in the message.");
  const w = waitMinutes(); if (w) return bad(`Too many applications from this device. Please wait ${w} minute(s) and try again.`);
  if (btn) { btn.disabled = true; btn.textContent = "Opening WhatsApp..."; }
  const lines = ["Hello St. Augustine TTC, I want to apply.", "Name: " + name, "Phone: " + phone];
  if (email) lines.push("Email: " + email);
  lines.push("Course: " + full(c));
  if (c.rules) { lines.push("Mean grade: " + (v.mean || "-")); if (!c.rules.onlyMean) { lines.push("English: " + (v.english || "-") + " | Maths: " + (v.maths || "-") + " | Kiswahili: " + (v.kiswahili || "-")); lines.push("Teaching Subject 1: " + (v.subject1 || "-") + " | Teaching Subject 2: " + (v.subject2 || "-")); } }
  if (comment) lines.push("Message: " + comment);
  const waUrl = "https://wa.me/" + WA + "?text=" + encodeURIComponent(lines.join("\n"));
  const win = window.open(waUrl, "_blank"); if (!win) window.location.href = waUrl;
  try {
    const data = { name, phone: "254" + pm[1], email, comment, courseId: c.id, course: full(c), status: "new" };
    if (c.rules) Object.assign(data, { mean: v.mean, english: v.english, maths: v.maths, kiswahili: v.kiswahili, subject1: v.subject1, subject2: v.subject2 });
    getFirebase().then(f => f.fs.addDoc(f.fs.collection(f.db, "applications"), { ...data, createdAt: f.fs.serverTimestamp() })).catch(err => console.error("Save application failed:", err));
  } catch (err) { console.error(err); }
  markSent();
  const r = $("#result"); if (r) { r.className = "ok"; r.textContent = "WhatsApp opened. Your details are already filled — just press Send in WhatsApp."; }
  if (msg) { msg.className = ""; msg.textContent = ""; }
  $("#form").reset(); evaluate();
  if (btn) { btn.disabled = false; btn.textContent = "Submit via WhatsApp →"; }
});
const sv = document.getElementById("storyVideo"), pb = document.getElementById("playBtn"), mb = document.getElementById("muteBtn");
if (sv) {
  const io = new IntersectionObserver(e => { if (e[0].isIntersecting) sv.play().catch(() => {}); else sv.pause(); }, { threshold: .4 });
  io.observe(sv);
  pb?.addEventListener("click", () => { sv.play(); sv.muted = false; if (mb) mb.textContent = "🔇 Tap to mute"; pb.style.display = "none"; });
  mb?.addEventListener("click", () => { sv.muted = !sv.muted; mb.textContent = sv.muted ? "🔊 Tap to unmute" : "🔇 Tap to mute"; });
}
const gal = document.getElementById("gallery"), gc = document.getElementById("gCount");
if (gal && gc) gal.addEventListener("scroll", () => { const i = Math.round(gal.scrollTop / 420) + 1; gc.textContent = Math.min(i, gal.children.length); });
const lb = document.getElementById("lightbox"), lbImg = document.getElementById("lbImg"), lbCap = document.getElementById("lbCap");
function bindGallery() { document.querySelectorAll(".g-card").forEach(c => { if (c.dataset.bound) return; c.dataset.bound = "1"; c.addEventListener("click", () => { if (!lb) return; lbImg.src = c.querySelector("img").src; lbCap.textContent = c.querySelector("figcaption").textContent; lb.hidden = false; }); }); }
bindGallery();
document.querySelector(".lb-close")?.addEventListener("click", () => { if (lb) lb.hidden = true; });
lb?.addEventListener("click", e => { if (e.target === lb) lb.hidden = true; });
const topBtn = document.getElementById("topBtn");
if (topBtn) { window.addEventListener("scroll", () => { topBtn.classList.toggle("show", window.scrollY > 500); }, { passive: true }); topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" })); }

/* ===== UPDATED: FIREBASE WINS — Admin overrides everything ===== */
const okUrl = (u) => /^(images\/|https:\/\/)[^"'()\s]+$/.test(u || "");
async function remote() {
  try {
    const { fs, db } = await getFirebase();
    const s = await fs.getDoc(fs.doc(db, "site", "config"));
    if (s.exists()) {
      const d = s.data();
      console.log("✅ Firebase config loaded — Admin overrides code:", d);
      if (d.wa) WA = String(d.wa).replace(/\D/g, "");
      // TEXT + CONTACTS — override code
      setText("noticeText", d.notice); setText("heroScript", d.heroScript); setText("heroTag", d.heroTag);
      setText("heroTitle", d.heroTitle); setText("heroLead", d.heroLead);
      setText("chip1Num", d.chip1Num); setText("chip1Label", d.chip1Label);
      setText("chip2Num", d.chip2Num); setText("chip2Label", d.chip2Label);
      setText("chip3Num", d.chip3Num); setText("chip3Label", d.chip3Label);
      setText("whyTitle", d.whyTitle); setText("whyAbout", d.whyAbout);
      setText("storyTitle", d.storyTitle); setText("storyText", d.storyText);
      setText("videoTitle", d.videoTitle); setText("videoSub", d.videoSub);
      setText("applyTitle", d.applyTitle); setText("applyText", d.applyText);
      setText("phone1Text", d.phone1); setText("phone2Text", d.phone2);
      setText("emailText", d.email); setText("locationText", d.location);
      setHref("socFb", d.fb); setHref("socIg", d.ig); setHref("socX", d.x);
      setHref("socTk", d.tk); setHref("socTg", d.tg); setHref("socYt", d.yt);
      if (d.mainWebsite) { const m = document.getElementById("mainWebsiteLink"); if (m) m.href = d.mainWebsite; }
      const waEl = document.getElementById("wa"); if (waEl) waEl.href = `https://wa.me/${WA}?text=Hello%20St.%20Augustine%2C%20I%20want%20to%20apply`;
      if (okUrl(d.photo1)) document.documentElement.style.setProperty("--p1", `url("${d.photo1}")`);
      if (okUrl(d.photo2)) document.documentElement.style.setProperty("--p2", `url("${d.photo2}")`);
      // LOGO — override code
      if (okUrl(d.logo)) { document.querySelectorAll('img[src*="logo.png"]').forEach(img => img.src = d.logo); const fav = document.querySelector('link[rel="icon"]'); if (fav) fav.href = d.logo; }
      if (d.youtubeId) { const box = document.getElementById("storyBox"); if (box) box.dataset.youtubeId = d.youtubeId; }
    } else {
      console.warn("⚠️ site/config empty — showing code backup. Save once in Admin.");
    }
    // COURSES — Firebase REPLACES code (was: [...DEFAULTS, ...extra])
    const q = await fs.getDocs(fs.collection(db, "courses"));
    const extra = q.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.active !== false && c.name).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (extra.length) { COURSES = [...extra]; renderCourses(); console.log("✅ Courses from Firebase (OVERRIDE):", extra.length); }

    // SLIDER — Firebase REPLACES code (was: ADD only)
    const sq = await fs.getDocs(fs.collection(db, "site/slider"));
    const slides = sq.docs.map(d => d.data()).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (slides.length) {
      const slider = document.getElementById("heroSlider") || document.querySelector(".hero-slider");
      const dotsBox = document.querySelector(".dots");
      if (slider) {
        slider.querySelectorAll(".slide").forEach(el => el.remove());
        if (dotsBox) dotsBox.innerHTML = "";
        slides.forEach((sl, i) => {
          const div = document.createElement("div"); div.className = "slide" + (i === 0 ? " active" : "");
          div.innerHTML = `<img src="${esc(sl.img)}" alt="${esc(sl.title || "")}"><div class="slide-tag glass"><b>${esc(sl.title || "")}</b><span>${esc(sl.sub || "")}</span></div>`;
          slider.appendChild(div);
          if (dotsBox) { const dot = document.createElement("button"); dot.className = "dot" + (i === 0 ? " active" : ""); dot.setAttribute("aria-label", "Slide"); dotsBox.appendChild(dot); }
        });
        sliderBound = false; initSlider();
      }
    }

    // GALLERY — Firebase REPLACES code (was: ADD only)
    const gq = await fs.getDocs(fs.collection(db, "site/gallery"));
    const photos = gq.docs.map(d => d.data()).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (photos.length && gal) {
      gal.innerHTML = "";
      photos.forEach(p => {
        const fig = document.createElement("figure"); fig.className = "g-card";
        fig.innerHTML = `<img src="${esc(p.img)}" alt="${esc(p.cap || "")}"><figcaption class="glass">${esc(p.cap || "")}</figcaption>`;
        gal.appendChild(fig);
      });
      bindGallery(); if (gc) gc.textContent = "1";
    }

    // FAQ — Firebase REPLACES code (was: ADD only)
    const fq = await fs.getDocs(fs.collection(db, "site/faq"));
    const faqs = fq.docs.map(d => d.data()).sort((a, b) => (a.order || 0) - (b.order || 0));
    const faqList = document.getElementById("faqList") || document.querySelector(".faq-list");
    if (faqs.length && faqList) {
      faqList.innerHTML = "";
      faqs.forEach(f => {
        const det = document.createElement("details"); det.className = "faq glass";
        det.innerHTML = `<summary>${esc(f.q)}</summary><p>${esc(f.a)}</p>`;
        faqList.appendChild(det);
      });
    }
  } catch (e) { console.error("❌ REMOTE ERROR:", e); }
}
remote();
setTimeout(remote, 3000);