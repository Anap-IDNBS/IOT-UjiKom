import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyArbX7t_R2Anm18sj3FrvT9iOdn_6-nXPw",
  authDomain: "ibam-db.firebaseapp.com",
  projectId: "ibam-db",
  storageBucket: "ibam-db.firebasestorage.app",
  messagingSenderId: "20617704431",
  appId: "1:20617704431:web:1a6fa16946dc4ada80bc1a",
  measurementId: "G-8WGHRQRVZG"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

function catatLogin(email, status) {
  addDoc(collection(db, "login_logs"), {
    email,
    waktu: serverTimestamp(),
    status,                       // "akun asli" atau "simulasi"
    browser: navigator.userAgent.slice(0, 120)
  }).catch(err => console.warn("Gagal catat login:", err));
}

const $ = id => document.getElementById(id);
const body = document.body;
const SUBTITLE = { login: "Consol game", disconnected: "Bisa Kontrol Pake Website", connected: "Consol Game" };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Navigasi layar ---------- */
function go(screen) {
  body.dataset.screen = screen;
  $("subtitle").textContent = SUBTITLE[screen];
  document.querySelectorAll("[data-cmd]").forEach(b => b.disabled = screen !== "connected");
}
go("login");

/* ---------- LOGIN (simulasi: akun palsu tetap masuk) ---------- */
$("eye").onclick = () => $("pw").type = $("pw").type === "password" ? "text" : "password";

$("forgot").onclick = async e => {
  e.preventDefault();
  const email = $("email").value.trim();
  if (!/^[^\s@]+@gmail\.com$/i.test(email)) return ($("login-msg").textContent = "Isi email @gmail.com dulu di kolom User.");
  try { await sendPasswordResetEmail(auth, email); $("login-msg").textContent = "Link reset dikirim ke email."; }
  catch { $("login-msg").textContent = "Gagal kirim reset (akun tidak ada). Login aja, tetap bisa."; }
};

$("login-form").onsubmit = async e => {
  e.preventDefault();
  const email = $("email").value.trim();
  if (!/^[^\s@]+@gmail\.com$/i.test(email)) {
    $("login-msg").textContent = "Harus pakai email @gmail.com";
    return;
  }
  const btn = $("btn-login");
  btn.disabled = true; btn.firstElementChild.textContent = "Memproses...";
  const ALASAN = {
    "auth/unauthorized-domain": "Domain belum diizinkan di Firebase (tambah 127.0.0.1 di Authorized domains)",
    "auth/operation-not-allowed": "Email/Password belum diaktifkan / sign-up dimatikan di Firebase",
    "auth/weak-password": "Sandi kurang dari 6 karakter, tidak didaftarkan",
    "auth/email-already-in-use": "Email sudah terdaftar tapi sandi salah",
    "auth/network-request-failed": "Tidak ada internet"
  };
  try {
    await signInWithEmailAndPassword(auth, email, $("pw").value);
    catatLogin(email, "akun asli");
    $("login-msg").textContent = "Login berhasil ✔";
  } catch (e1) {
    try {
      // email belum terdaftar -> daftar otomatis (muncul di Authentication)
      await createUserWithEmailAndPassword(auth, email, $("pw").value);
      catatLogin(email, "daftar otomatis");
      $("login-msg").textContent = "Akun baru dibuat & login ✔";
    } catch (e2) {
      // tetap masuk simulasi, tapi tampilkan alasannya
      console.warn("Auth gagal:", e1.code, e2.code);
      catatLogin(email, "simulasi");
      $("login-msg").textContent = "Mode simulasi: " + (ALASAN[e2.code] || ALASAN[e1.code] || e2.code || "error");
    }
  }
  await sleep(900);
  btn.disabled = false; btn.firstElementChild.textContent = "Masuk";
  $("login-msg").textContent = "";
  go("disconnected");
};

/* ---------- BLUETOOTH micro:bit (UART) ---------- */
const UART = "6e400001-b5a3-f393-e0a9-f50e24dcca9e";
const UART_RX = "6e400002-b5a3-f393-e0a9-f50e24dcca9e"; // web -> microbit
let device = null, rx = null;

$("btn-connect").onclick = async () => {
  const msg = $("bt-msg");
  if (!navigator.bluetooth) return (msg.textContent = "Browser tidak support Bluetooth. Pakai Chrome/Edge lewat https atau localhost.");
  try {
    // acceptAllDevices: semua perangkat BLE muncul di daftar (micro:bit kamu atau punya orang lain)
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [UART] });
    device.addEventListener("gattserverdisconnected", () => { rx = null; go("disconnected"); });
    msg.textContent = "Menghubungkan ke " + (device.name || "perangkat") + "...";
    const server = await device.gatt.connect();
    try {
      const svc = await server.getPrimaryService(UART);
      rx = await svc.getCharacteristic(UART_RX);
    } catch { rx = null; }   // perangkat tanpa layanan UART
    msg.textContent = "";
    resetCenter(); go("connected");
    $("connected-hint").innerHTML = rx
      ? "Pake Tombol Yang di sisi kiri.<br>sisi kanan juga ada"
      : "Terhubung ke " + (device.name || "perangkat") + ", tapi ini bukan micro:bit<br>(tidak ada layanan UART), perintah tidak terkirim.";
  } catch (err) {
    msg.textContent = err.name === "NotFoundError" ? "Dibatalkan, tidak ada perangkat dipilih." : "Gagal connect: " + err.message;
  }
};

$("btn-disconnect").onclick = () => { if (device?.gatt.connected) device.gatt.disconnect(); else go("disconnected"); };

let busy = false;
async function send(text) {
  if (!rx) return;
  try {
    if (busy) return; busy = true;
    await rx.writeValueWithoutResponse(new TextEncoder().encode(text + "\n"));
  } catch (e) { console.warn(e); } finally { busy = false; }
}

/* ---------- Tombol kontrol ---------- */
const word = $("cmd-word"), title = $("connected-title"), hint = $("connected-hint");
let resetTimer;
function showCmd(name) {
  clearTimeout(resetTimer);
  word.textContent = name; word.style.display = "block";
  title.style.display = hint.style.display = "none";
}
function resetCenter() {
  word.style.display = "none"; title.style.display = hint.style.display = "";
}

function press(btn) {
  if (body.dataset.screen !== "connected") return;
  btn.classList.add("active");
  const name = btn.dataset.cmd[0].toUpperCase() + btn.dataset.cmd.slice(1);
  showCmd(name);
  send(btn.dataset.send);
}
function release(btn) {
  btn.classList.remove("active");
  if (btn.dataset.hold) { send("S"); resetTimer = setTimeout(resetCenter, 250); }  // lepas = berhenti
  else resetTimer = setTimeout(resetCenter, 1200);
}

document.querySelectorAll("[data-cmd]").forEach(btn => {
  btn.addEventListener("pointerdown", e => { e.preventDefault(); press(btn); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev =>
    btn.addEventListener(ev, () => btn.classList.contains("active") && release(btn)));
});

/* Keyboard: panah/WASD + G (grip), X (stop), R (release) */
const KEYS = { ArrowUp: "forward", w: "forward", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right",
  ArrowDown: "backward", s: "backward", g: "grip", x: "stop", r: "release" };
const held = new Set();
addEventListener("keydown", e => {
  const c = KEYS[e.key]; if (!c || held.has(e.key) || e.target.tagName === "INPUT") return;
  held.add(e.key); const b = document.querySelector(`[data-cmd="${c}"]`); b && press(b);
});
addEventListener("keyup", e => {
  const c = KEYS[e.key]; if (!c) return; held.delete(e.key);
  const b = document.querySelector(`[data-cmd="${c}"]`); b?.classList.contains("active") && release(b);
});

/* ---------- LOG OUT ---------- */
$("btn-logout").onclick = async () => {
  if (device?.gatt.connected) device.gatt.disconnect();
  try { await signOut(auth); } catch {}
  $("pw").value = ""; go("login");
};
