// Paste your config from Firebase Console > Project settings > Your apps > Web app.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY", authDomain: "YOUR_PROJECT.firebaseapp.com", projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com", messagingSenderId: "YOUR_SENDER_ID", appId: "YOUR_APP_ID"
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