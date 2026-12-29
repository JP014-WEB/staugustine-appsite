// Paste your config from Firebase Console > Project settings > Your apps > Web app.
export  const firebaseConfig = {
  apiKey: "AIzaSyCDDfQjEOnIhkQFEVdv0ZFUCtzP_ivEmBk",
  authDomain: "landing-page-st-augustine.firebaseapp.com",
  projectId: "landing-page-st-augustine",
  storageBucket: "landing-page-st-augustine.firebasestorage.app",
  messagingSenderId: "750759321264",
  appId: "1:750759321264:web:507ca30f53b22ff7756575"
};
const V = "10.12.2", CDN = `https://www.gstatic.com/firebasejs/${V}/`;
let p;
// One shared connection for index.js and admin.js. Loaded only when needed, so the page stays fast.
export function getFirebase() {
  return (p ||= (async () => {
    const { initializeApp } = await import(CDN + "firebase-app.js");
    const fs = await import(CDN + "firebase-firestore.js");
    const app = initializeApp(firebaseConfig);
    return { app, fs, db: fs.getFirestore(app) };
  })());
}
export async function getAuthKit() {
  const { app } = await getFirebase();
  const a = await import(CDN + "firebase-auth.js");
  return { a, auth: a.getAuth(app) };
}