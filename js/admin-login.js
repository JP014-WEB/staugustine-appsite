import { getFirebase, getAuthKit } from "./firebase-config.js";

const form = document.getElementById("loginForm");
const msg = document.getElementById("loginMsg");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  msg.hidden = true;
  msg.textContent = "";
  try {
    const { auth, a } = await getAuthKit();
    await a.signInWithEmailAndPassword(auth, data.get("email"), data.get("password"));
    window.location.href = "admin.html";
  } catch {
    msg.hidden = false;
    msg.textContent = "Wrong email or password.";
  }
});