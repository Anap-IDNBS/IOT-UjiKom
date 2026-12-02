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

/* ---------- Dekorasi bergerak (acak) ---------- */
(function () {
  const sh = $("shapes"), cols = ["#4da3ff", "#ff5d78", "#37e38c", "#ff8ad0", "#ffd23f"], sy = ["✕", "○", "△", "□", "★", "◇"];
  for (let i = 0; i < 18; i++) {
    const e = document.createElement("i");
    e.textContent = sy[i % sy.length];
    e.style.left = Math.random() * 96 + "%"; e.style.color = cols[i % cols.length];
    e.style.animationDuration = 12 + Math.random() * 12 + "s"; e.style.animationDelay = -Math.random() * 20 + "s";
    e.style.fontSize = 20 + Math.random() * 40 + "px";
    sh.appendChild(e);
  }
  const sp = $("sparkles");
  for (let i = 0; i < 34; i++) {
    const e = document.createElement("i"), s = 2 + Math.random() * 3;
    e.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-delay:${-Math.random() * 3}s;animation-duration:${2 + Math.random() * 3}s`;
    sp.appendChild(e);
  }
})();

/* ---------- Efek game ---------- */
const fx = $("fx"), fxT = $("fx-title"), fxS = $("fx-sub"), fxB = $("fx-bar");
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot() {                       // layar loading ala game setelah login
  fx.className = "fx show"; fxT.textContent = "LOADING"; fxB.style.width = "0";
  const tips = ["Mengecek motor...", "Menyiapkan gripper...", "Mencari sinyal Bluetooth...", "Pemanasan roda..."];
  for (let i = 0; i <= 100; i += 4) {
    fxB.style.width = i + "%";
    fxS.textContent = tips[Math.min(3, Math.floor(i / 26))] + " " + i + "%";
    await sleep(55);
  }
  fxT.textContent = "PLAYER 1 READY!"; fxS.textContent = "Siap jalan!"; fx.classList.add("ready");
  await sleep(1000);
  go("disconnected"); fx.classList.remove("show", "ready");
  await sleep(500); openGuide(0);
}
async function flash(t, s, ms) {              // banner singkat (CONNECTED!, GAME OVER)
  fx.className = "fx show flash"; fxT.textContent = t; fxS.textContent = s;
  await sleep(ms); fx.classList.remove("show");
}
function confetti() {
  const c = $("confetti");
  for (let i = 0; i < 48; i++) {
    const s = document.createElement("span"), a = Math.random() * 6.28, d = 150 + Math.random() * 320;
    s.style.setProperty("--x", Math.cos(a) * d + "px"); s.style.setProperty("--y", Math.sin(a) * d + "px");
    s.style.setProperty("--r", Math.random() * 720 + "deg");
    s.style.background = ["#37e38c", "#148cf7", "#f83a57", "#ffd23f", "#fff"][i % 5];
    c.appendChild(s); setTimeout(() => s.remove(), 1400);
  }
}

/* ---------- ROBI: pemandu langkah demi langkah ---------- */
const STEPS = [
  { t: "Halo, aku <b>Robi</b>! 👋 Aku bakal pandu kamu pakai website ini. Cuma 6 langkah kok, gampang!", sel: null },
  { t: "<b>Langkah 1:</b> Nyalain dulu robot dan <b>micro:bit</b> kamu. Pastiin program Bluetooth-nya sudah masuk ya.", sel: null },
  { t: "<b>Langkah 2:</b> Klik <b>Hubungkan Bluetooth</b>, pilih micro:bit kamu di daftar, lalu klik <b>Pair</b>.", sel: "#btn-connect" },
  { t: "<b>Langkah 3:</b> Kalau sudah <b>Udah Connect</b>, pakai tombol sisi <b>kiri</b> buat jalan. <b>Tahan</b> buat jalan, <b>lepas</b> buat berhenti. Bisa juga pakai panah / WASD di keyboard.", sel: ".dpad" },
  { t: "<b>Langkah 4:</b> Tombol sisi <b>kanan</b>: <b>Grip</b> buat menjepit, <b>Release</b> buat melepas, <b>Stop</b> buat berhenti total.", sel: ".actions" },
  { t: "<b>Langkah 5:</b> Robot diam padahal sudah Connect? Klik <b>Robot tidak merespons?</b>, aku bantu cek penyebabnya. Tenang, kalau koneksi putus saat robot jalan, robot <b>berhenti otomatis</b> 🛡", sel: "#btn-diag" },
  { t: "<b>Langkah 6:</b> Udah selesai? Klik <b>Putuskan Bluetooth</b> atau <b>Log Out</b>. Mau lihat panduan ini lagi? Klik tombol <b>?</b> di pojok kanan atas. Selamat mencoba! 🎮", sel: "#btn-logout" }
];
const guide = $("guide"), robi = guide.querySelector(".robi");
let gStep = 0, typer;
$("g-dots").innerHTML = STEPS.map(() => "<i></i>").join("");

function typeHTML(el, html) {
  clearInterval(typer);
  el.innerHTML = html;
  const nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) nodes.push([w.currentNode, w.currentNode.data]);
  const total = nodes.reduce((a, n) => a + n[1].length, 0);
  nodes.forEach(([nd]) => nd.data = "");
  let n = 0; robi.classList.add("talk");
  typer = setInterval(() => {
    n++; let left = n;
    nodes.forEach(([nd, full]) => { nd.data = full.slice(0, Math.max(0, Math.min(full.length, left))); left -= full.length; });
    if (n >= total) { clearInterval(typer); robi.classList.remove("talk"); }
  }, 16);
}
function showStep(i) {
  gStep = i; const s = STEPS[i];
  typeHTML($("g-text"), s.t);
  $("g-count").textContent = (i + 1) + "/" + STEPS.length;
  $("g-prev").disabled = i === 0;
  $("g-next").textContent = i === STEPS.length - 1 ? "Selesai ✔" : "Lanjut ›";
  [...$("g-dots").children].forEach((d, k) => d.classList.toggle("on", k === i));
  document.querySelectorAll(".spot").forEach(e => e.classList.remove("spot"));
  if (s.sel) document.querySelector(s.sel)?.classList.add("spot");
}
function openGuide(i = 0) { guide.classList.add("show"); body.classList.add("guiding"); showStep(i); }
function closeGuide() {
  clearInterval(typer); robi.classList.remove("talk");
  guide.classList.remove("show"); body.classList.remove("guiding");
  document.querySelectorAll(".spot").forEach(e => e.classList.remove("spot"));
}
$("g-next").onclick = () => gStep < STEPS.length - 1 ? showStep(gStep + 1) : closeGuide();
$("g-prev").onclick = () => gStep > 0 && showStep(gStep - 1);
$("g-skip").onclick = closeGuide;
$("help").onclick = () => openGuide(0);
addEventListener("keydown", e => e.key === "Escape" && closeGuide());

/* ---------- Navigasi layar ---------- */
function go(screen) {
  body.dataset.screen = screen;
  if (screen === "login") closeGuide();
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
    $("login-msg").classList.add("err"); $("login-msg").textContent = "Harus pakai email @gmail.com (contoh: nama@gmail.com)";
    const f = $("email").closest(".field"); f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
    return;
  }
  $("login-msg").classList.remove("err");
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
      const alasan = ALASAN[e2.code] || ALASAN[e1.code] || e2.code;
      $("login-msg").textContent = "Masuk mode simulasi" + (alasan ? " · " + alasan : "");
    }
  }
  setTimeout(() => {
    btn.disabled = false; btn.firstElementChild.textContent = "Masuk";
    $("login-msg").textContent = "";
    boot();
  }, 1400);
};

/* ---------- BLUETOOTH (logika dari web guru: BLE UART) ---------- */
// UUID standar Nordic UART (dipakai micro:bit)
const BLE_SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const BLE_CHARACTERISTIC_TX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";   // browser menulis ke micro:bit
// UUID alternatif (modul HM-10 / CC2541)
const BLE_SERVICE_ALT = "0000ffe0-0000-1000-8000-00805f9b34fb";
const BLE_CHARACTERISTIC_ALT = "0000ffe1-0000-1000-8000-00805f9b34fb";

let bluetoothDevice = null, rxCharacteristic = null, manual = false;

function onDisconnected() {                    // dipanggil saat koneksi terputus
  const moving = timers.size > 0 || !!document.querySelector(".key.active");
  failSafe(); rxCharacteristic = null; bluetoothDevice = null; go("disconnected"); $("diag").hidden = true;
  if (!manual) {   // putus mendadak
    $("bt-msg").textContent = "Koneksi terputus" + (moving ? " saat robot bergerak" : "") + ". Robot berhenti otomatis, hubungkan ulang ya.";
    flash("KONEKSI TERPUTUS", moving ? "Robot dihentikan otomatis (fail-safe)" : "Bluetooth terputus", 2000);
  }
}

$("btn-connect").onclick = async () => {
  const msg = $("bt-msg");
  if (!navigator.bluetooth) return (msg.textContent = "Browser tidak support Bluetooth. Pakai Chrome/Edge lewat https atau localhost.");
  try {
    msg.textContent = "Mencari perangkat...";
    // minta izin pengguna memilih perangkat BLE (micro:bit kamu atau perangkat lain)
    bluetoothDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [BLE_SERVICE_UUID, BLE_SERVICE_ALT]
    });
    manual = false;
    msg.textContent = "Menghubungkan ke " + (bluetoothDevice.name || "Perangkat") + "...";
    bluetoothDevice.addEventListener("gattserverdisconnected", onDisconnected);
    const server = await bluetoothDevice.gatt.connect();

    // cari service BLE UART (micro:bit / Nordic UART)
    let service;
    try {
      service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const chars = await service.getCharacteristics();       // ambil karakteristik yang bisa ditulis
      rxCharacteristic = chars.find(c => c.properties.write || c.properties.writeWithoutResponse);
      if (!rxCharacteristic) rxCharacteristic = await service.getCharacteristic(BLE_CHARACTERISTIC_TX);
    } catch (e) {
      try {                                                    // coba service alternatif HM-10
        service = await server.getPrimaryService(BLE_SERVICE_ALT);
        rxCharacteristic = await service.getCharacteristic(BLE_CHARACTERISTIC_ALT);
      } catch { rxCharacteristic = null; }                     // perangkat tanpa layanan UART
    }

    msg.textContent = "";
    resetCenter(); go("connected");
    $("connected-hint").innerHTML = rxCharacteristic
      ? "Pake Tombol Yang di sisi kiri.<br>sisi kanan juga ada"
      : "Terhubung ke " + (bluetoothDevice.name || "perangkat") + ", tapi ini bukan micro:bit<br>(tidak ada layanan UART), perintah tidak terkirim.";
    confetti(); flash("CONNECTED!", "Robot siap dikendalikan", 1200);
  } catch (err) {
    console.error("Gagal menghubungkan Bluetooth:", err);
    msg.textContent = err.name === "NotFoundError" ? "Dibatalkan, tidak ada perangkat dipilih." : "Gagal connect: " + err.message;
  }
};

$("btn-disconnect").onclick = async () => {
  await stopSafe(); manual = true; $("bt-msg").textContent = "";
  if (bluetoothDevice?.gatt.connected) bluetoothDevice.gatt.disconnect(); else go("disconnected");
};

let busy = false;
const timers = new Map();     // pengulang perintah selama tombol ditahan (keep-alive)
async function send(text, force = false) {      // mengirim teks + baris baru, seperti web guru
  if (!rxCharacteristic || (busy && !force)) return false;
  busy = true;
  try {
    const data = new TextEncoder().encode(text + "\n");
    if (rxCharacteristic.writeValueWithResponse) await rxCharacteristic.writeValueWithResponse(data);
    else await rxCharacteristic.writeValue(data);
    return true;
  } catch (error) { console.error("Gagal mengirim perintah via Bluetooth:", error); return false; }
  finally { busy = false; }
}
const sendCommand = command => { console.log("Kirim perintah:", command); return send(command); };
async function stopSafe() {   // kirim STOP, tunggu kiriman sebelumnya selesai, coba ulang
  for (let i = 0; i < 4; i++) {
    for (let w = 0; busy && w < 25; w++) await sleep(20);
    if (await send("STOP", true) || !rxCharacteristic) break;
    await sleep(60);
  }
}
function failSafe() {         // hentikan semua gerakan di sisi website
  timers.forEach(t => clearInterval(t)); timers.clear();
  document.querySelectorAll(".key.active").forEach(b => b.classList.remove("active"));
  held.clear(); resetCenter(); stopSafe();
}
addEventListener("blur", failSafe);                                   // pindah jendela
document.addEventListener("visibilitychange", () => document.hidden && failSafe());  // pindah tab
addEventListener("pagehide", failSafe);                               // tutup / refresh

/* ---------- Tombol kontrol ---------- */
const word = $("cmd-word"), title = $("connected-title"), hint = $("connected-hint");
let resetTimer;
function showCmd(name) {
  clearTimeout(resetTimer);
  word.textContent = name; word.style.display = "block";
  title.style.display = hint.style.display = "none";
  word.style.animation = "none"; void word.offsetWidth; word.style.animation = "";
}
function resetCenter() {
  word.style.display = "none"; title.style.display = hint.style.display = "";
}

function press(btn, command = btn.dataset.send) {
  if (body.dataset.screen !== "connected") return;
  btn.classList.add("active");
  const name = btn.dataset.cmd[0].toUpperCase() + btn.dataset.cmd.slice(1);
  showCmd(name);
  sendCommand(command);
  if (btn.dataset.hold) timers.set(btn, setInterval(() => sendCommand(command), 150)); // keep-alive
}
function release(btn) {
  btn.classList.remove("active");
  if (btn.dataset.hold) { clearInterval(timers.get(btn)); timers.delete(btn); stopSafe(); resetTimer = setTimeout(resetCenter, 250); }  // lepas = berhenti
  else resetTimer = setTimeout(resetCenter, 1200);
}

document.querySelectorAll("[data-cmd]").forEach(btn => {
  btn.addEventListener("pointerdown", e => { e.preventDefault(); press(btn); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev =>
    btn.addEventListener(ev, () => btn.classList.contains("active") && release(btn)));
});

/* ================= KONTROL KEYBOARD (WASD & PANAH) ================= */
const keyMap = {
  "ArrowUp":    { id: "btnForward",  command: "UP" },
  "KeyW":       { id: "btnForward",  command: "UP" },
  "ArrowDown":  { id: "btnBackward", command: "DOWN" },
  "KeyS":       { id: "btnBackward", command: "DOWN" },
  "ArrowLeft":  { id: "btnLeft",     command: "LEFT" },
  "KeyA":       { id: "btnLeft",     command: "LEFT" },
  "ArrowRight": { id: "btnRight",    command: "RIGHT" },
  "KeyD":       { id: "btnRight",    command: "RIGHT" },
  "Space":      { id: "btnStop",     command: "STOP" },
  "KeyX":       { id: "btnStop",     command: "STOP" },
  "KeyG":       { id: "btnGrip",     command: "GRIP" },
  "KeyO":       { id: "btnRelease",  command: "Release" },
  "KeyR":       { id: "btnRelease",  command: "Release" }
};
const held = new Set();

window.addEventListener("keydown", function (event) {
  if (event.target.tagName === "INPUT") return;                        // abaikan saat mengetik di kolom isian
  if (event.ctrlKey || event.metaKey || event.altKey) return;          // jangan ganggu Ctrl+R, Ctrl+Shift+R, dll
  const mapping = keyMap[event.code];
  if (!mapping) return;
  event.preventDefault();
  if (held.has(event.code)) return;                                    // abaikan tombol yang sedang ditahan
  held.add(event.code);
  const btn = document.getElementById(mapping.id);
  if (btn && !btn.disabled) press(btn, mapping.command);               // tampilan aktif + kirim perintah
});

window.addEventListener("keyup", function (event) {
  const mapping = keyMap[event.code];
  if (!mapping) return;
  held.delete(event.code);
  const btn = document.getElementById(mapping.id);
  if (btn && btn.classList.contains("active")) release(btn);           // tombol arah: otomatis kirim STOP
});

/* ---------- DIAGNOSA: robot tidak merespons ---------- */
const diag = $("diag");
$("btn-diag").onclick = () => { diag.hidden = false; resetChecks(); };
$("diag-close").onclick = () => diag.hidden = true;
diag.addEventListener("click", e => e.target === diag && (diag.hidden = true));
addEventListener("keydown", e => e.key === "Escape" && (diag.hidden = true));
$("diag-run").onclick = runDiag;
const li = k => document.querySelector(`#checks [data-k="${k}"]`);
function setCheck(k, state, text) { const e = li(k); e.className = state; e.querySelector("small").textContent = text; }
function resetChecks() { ["bt", "uart", "write"].forEach(k => setCheck(k, "wait", "menunggu...")); }
async function runDiag() {
  resetChecks(); $("diag-run").disabled = true;
  try {
    setCheck("bt", "run", "memeriksa..."); await sleep(500);
    const bt = !!bluetoothDevice?.gatt.connected;
    setCheck("bt", bt ? "ok" : "bad", bt ? "Tersambung ke " + (bluetoothDevice.name || "perangkat") : "Tidak tersambung. Hubungkan ulang Bluetooth.");
    if (!bt) return;
    setCheck("uart", "run", "memeriksa..."); await sleep(500);
    setCheck("uart", rxCharacteristic ? "ok" : "bad", rxCharacteristic ? "Layanan UART ditemukan" : "Tidak ada UART. Mungkin salah pilih perangkat, pilih BBC micro:bit.");
    if (!rxCharacteristic) return;
    setCheck("write", "run", "mengirim STOP..."); await sleep(400);
    const ok = await send("STOP", true);
    setCheck("write", ok ? "ok" : "bad", ok ? "Perintah terkirim dari website" : "Gagal kirim. Sinyal lemah atau koneksi bermasalah.");
    if (!ok) return;
  } finally { $("diag-run").disabled = false; }
}

/* ---------- LOG OUT ---------- */
$("btn-logout").onclick = async () => {
  await stopSafe(); manual = true;
  if (bluetoothDevice?.gatt.connected) bluetoothDevice.gatt.disconnect();
  try { await signOut(auth); } catch {}
  flash("GAME OVER", "Sampai jumpa lagi!", 1300);
  await sleep(600);
  $("pw").value = ""; go("login");
};