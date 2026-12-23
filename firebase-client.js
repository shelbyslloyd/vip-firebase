import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD6fyYZ4A9-ERWrV6KygnTiUUUuLThLJlA",
  authDomain: "vipcaribbean-tracking.firebaseapp.com",
  projectId: "vipcaribbean-tracking",
  storageBucket: "vipcaribbean-tracking.firebasestorage.app",
  messagingSenderId: "838027775430",
  appId: "1:838027775430:web:52fa245e5c36de2f2bf6c7",
  measurementId: "G-T8M5JKJ0V3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let unsubs = [];

function limpiarListeners() {
  unsubs.forEach((fn) => {
    try { fn(); } catch (_) {}
  });
  unsubs = [];
}

function normalizarCompliance_(raw) {
  if (raw === null || raw === undefined || raw === "") return "0%";
  if (typeof raw === "number") {
    const n = raw > 0 && raw <= 1 ? raw * 100 : raw;
    return Math.round(Math.max(0, Math.min(100, n))) + "%";
  }
  const txt = String(raw).trim();
  const tienePct = txt.includes("%");
  let n = parseFloat(txt.replace("%", "").replace(",", "."));
  if (isNaN(n)) return "0%";
  if (!tienePct && n > 0 && n <= 1) n *= 100;
  return Math.round(Math.max(0, Math.min(100, n))) + "%";
}

function registrarLogLocal_(entidadId, candidato, campo, anterior, nuevo) {
  const user = auth.currentUser;
  const ref = doc(collection(db, "change_logs"));
  return setDoc(ref, {
    fecha: new Date().toISOString(),
    fechaDisplay: new Date().toLocaleDateString("es-DO"),
    id: entidadId || "",
    candidato: candidato || "",
    campo: campo || "",
    anterior: String(anterior ?? ""),
    nuevo: String(nuevo ?? ""),
    usuario: (user && user.email) || (window.USUARIO_ACTUAL && window.USUARIO_ACTUAL.email) || "",
    createdAt: serverTimestamp()
  }).catch(() => {});
}

function iniciarListenersFirestore() {
  limpiarListeners();

  const pushSub = (unsub) => { if (typeof unsub === "function") unsubs.push(unsub); };

  pushSub(onSnapshot(doc(db, "config", "params"), (snap) => {
    const data = snap.exists() ? snap.data() : {};
    window.STATE = window.STATE || {};
    window.STATE.catalogos = {
      estados: data.estados || [],
      posiciones: data.posiciones || [],
      barcos: data.barcos || [],
      checks: data.checks || [],
      xpert: data.xpert || [],
      vacunas: data.vacunas || [],
      puertos: data.puertos || []
    };
    if (typeof data.emailsActivos === "boolean") {
      window.STATE.emailsActivos = data.emailsActivos;
    }
    if (typeof window.actualizarInterfaz === "function") window.actualizarInterfaz();
  }, (err) => console.error("config params:", err)));

  pushSub(onSnapshot(collection(db, "candidates"), (snap) => {
    const lista = snap.docs.map((d, idx) => {
      const r = d.data();
      return {
        ...r,
        docId: d.id,
        fila: r.fila || d.id || (idx + 2),
        compliance: normalizarCompliance_(r.compliance)
      };
    });
    window.STATE = window.STATE || {};
    window.STATE.candidatos = lista;
    if (window.CostaMod && typeof window.CostaMod.sincronizarDesdeHost === "function") {
      window.CostaMod.sincronizarDesdeHost({
        candidatos: lista,
        parametros: window.STATE.catalogos || {}
      });
    }
    if (typeof window.actualizarInterfaz === "function") window.actualizarInterfaz();
  }, (err) => console.error("candidates:", err)));

  pushSub(onSnapshot(collection(db, "stcw_records"), (snap) => {
    window.STATE = window.STATE || {};
    window.STATE.stcwRegistros = snap.docs.map((d, idx) => {
      const r = d.data();
      return { ...r, docId: d.id, fila: r.fila || d.id || (idx + 2) };
    });
    if (typeof window.renderTablaStcw === "function") window.renderTablaStcw();
    if (typeof window.actualizarInterfaz === "function") window.actualizarInterfaz();
  }, (err) => console.error("stcw_records:", err)));

  pushSub(onSnapshot(collection(db, "pre_interviews"), (snap) => {
    window.STATE = window.STATE || {};
    window.STATE.preEntrevistas = snap.docs.map((d, idx) => {
      const r = d.data();
      return { ...r, docId: d.id, fila: r.fila || d.id || (idx + 2) };
    });
    if (typeof window.renderVistaPreEntrevista === "function") window.renderVistaPreEntrevista();
    if (typeof window.actualizarInterfaz === "function") window.actualizarInterfaz();
  }, (err) => console.error("pre_interviews:", err)));

  pushSub(onSnapshot(collection(db, "positions_pre"), (snap) => {
    window.STATE = window.STATE || {};
    window.STATE.posicionesPre = snap.docs.map((d, idx) => {
      const r = d.data();
      return { ...r, docId: d.id, fila: r.fila || d.id || (idx + 2) };
    });
    if (typeof window.poblarPosicionesPreEntrevista === "function") {
      window.poblarPosicionesPreEntrevista(window.STATE.posicionesPre);
    }
  }, (err) => console.error("positions_pre:", err)));

  pushSub(onSnapshot(collection(db, "email_templates"), (snap) => {
    window.STATE = window.STATE || {};
    window.STATE.plantillas = snap.docs.map((d, idx) => {
      const r = d.data();
      return { ...r, docId: d.id, fila: r.fila || d.id || (idx + 2) };
    });
    if (typeof window.poblarSelectorPlantillasModal_ === "function") {
      window.poblarSelectorPlantillasModal_(window.STATE.plantillas);
    }
  }, (err) => console.error("email_templates:", err)));

  pushSub(onSnapshot(collection(db, "targets"), (snap) => {
    window.STATE = window.STATE || {};
    window.STATE.targets = snap.docs.map((d, idx) => {
      const r = d.data();
      return { ...r, docId: d.id, fila: r.fila || d.id || (idx + 2) };
    });
    if (typeof window.renderTablaTargets === "function") window.renderTablaTargets();
  }, (err) => console.error("targets:", err)));

  if (typeof window.esUsuarioAdmin === "function" && window.esUsuarioAdmin()) {
    const qLogs = query(collection(db, "change_logs"), orderBy("fecha", "desc"), limit(200));
    pushSub(onSnapshot(qLogs, (snap) => {
      window.STATE = window.STATE || {};
      window.STATE.logs = snap.docs.map((d) => ({ ...d.data(), docId: d.id }));
      if (typeof window.renderTablaLogs === "function") window.renderTablaLogs();
    }, (err) => console.error("change_logs:", err)));

    pushSub(onSnapshot(collection(db, "users"), (snap) => {
      window.STATE = window.STATE || {};
      window.STATE.usuarios = snap.docs.map((d) => ({ ...d.data(), uid: d.id }));
      if (window.UsuariosMod && typeof window.UsuariosMod.sincronizarDesdeHost === "function") {
        window.UsuariosMod.sincronizarDesdeHost(window.STATE.usuarios);
      }
    }, (err) => console.error("users:", err)));
  }
}

async function construirUsuarioSesion_(user) {
  const token = await user.getIdTokenResult(true);
  const roleClaim = token.claims.role || "Lectura";
  let perfil = { nombre: user.displayName || user.email, rol: roleClaim, activo: true };

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) {
      const d = snap.data();
      perfil = {
        nombre: d.nombre || perfil.nombre,
        rol: d.rol || roleClaim,
        activo: d.activo !== false
      };
    }
  } catch (_) {}

  return { email: user.email, nombre: perfil.nombre, rol: perfil.rol, uid: user.uid, activo: perfil.activo };
}

const FirebaseBridge = {
  async iniciarSesion(email, pass) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      const u = await construirUsuarioSesion_(cred.user);
      if (!u.activo) {
        await signOut(auth);
        return { ok: false, mensaje: "Usuario inactivo." };
      }
      return { ok: true, usuario: u };
    } catch (e) {
      return { ok: false, mensaje: e.message || "Acceso denegado." };
    }
  },

  async cerrarSesion() {
    limpiarListeners();
    await signOut(auth);
  },

  async restablecerClave(email) {
    try {
      await sendPasswordResetEmail(auth, email);
      return { ok: true, mensaje: "Correo de recuperación enviado." };
    } catch (e) {
      return { ok: false, mensaje: e.message || "No se pudo enviar el correo." };
    }
  },

  async cambiarClave(email, actual, nueva) {
    try {
      const user = auth.currentUser;
      if (!user) return { ok: false, mensaje: "Sesión no activa." };
      const cred = EmailAuthProvider.credential(email || user.email, actual);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, nueva);
      await registrarLogLocal_("AUTH", user.email, "Clave", "***", "actualizada");
      return { ok: true, mensaje: "Contraseña actualizada." };
    } catch (e) {
      return { ok: false, mensaje: e.message || "No se pudo actualizar la clave." };
    }
  },

  async crearCandidato(payload) {
    const ref = doc(collection(db, "candidates"));
    await setDoc(ref, { ...payload, docId: ref.id, updatedAt: serverTimestamp() });
    await registrarLogLocal_(payload.id, payload.nombre, "crear_candidato", "", payload.estatus || "");
    return { ok: true, id: ref.id };
  },

  async guardarCandidato(payload) {
    const targetId = payload.docId || String(payload.fila);
    const ref = doc(db, "candidates", targetId);
    const prevSnap = await getDoc(ref);
    const prevStatus = prevSnap.exists() ? prevSnap.data().estatus : "";
    await setDoc(ref, { ...payload, docId: targetId, updatedAt: serverTimestamp() }, { merge: true });
    if (String(prevStatus || "") !== String(payload.estatus || "")) {
      await registrarLogLocal_(payload.id, payload.nombre, "Status", prevStatus, payload.estatus || "");
    }
    return { ok: true };
  },

  async eliminarCandidato(filaOrDocId) {
    const state = window.STATE || {};
    const cand = (state.candidatos || []).find(
      (c) => c.docId === filaOrDocId || String(c.fila) === String(filaOrDocId)
    );
    const docId = (cand && cand.docId) || String(filaOrDocId);
    await deleteDoc(doc(db, "candidates", docId));
    await registrarLogLocal_(docId, (cand && cand.nombre) || "", "eliminar_candidato", "activo", "");
    return { ok: true };
  },

  async guardarStcw(payload) {
    const docId = payload.docId || doc(collection(db, "stcw_records")).id;
    const total = Number(payload.totalUsd || 0);
    const pagado = Number(payload.montoPagado || 0);
    const pendiente = Math.max(0, total - pagado);
    const estadoPago = pendiente <= 0 ? "Completo" : "Pendiente";
    await setDoc(doc(db, "stcw_records", docId), {
      ...payload,
      docId,
      totalUsd: total,
      montoPagado: pagado,
      montoPendiente: pendiente,
      estadoPago,
      fechaRegistro: payload.fechaRegistro || new Date().toLocaleDateString("es-DO"),
      updatedAt: serverTimestamp()
    }, { merge: true });
    await registrarLogLocal_(payload.matricula, payload.nombre, "STCW_Registros", "", `Pagado $${pagado}`);
    return { ok: true };
  },

  async guardarPre(payload) {
    const docId = payload.docId || doc(collection(db, "pre_interviews")).id;
    await setDoc(doc(db, "pre_interviews", docId), {
      ...payload,
      docId,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await registrarLogLocal_(payload.numeroArchivo, `${payload.nombre || ""} ${payload.apellidos || ""}`.trim(), "PreEntrevista", "", payload.posicionAsignada || "");
    return { ok: true };
  },

  async archivarPre(filaOrDocId) {
    const state = window.STATE || {};
    const rec = (state.preEntrevistas || []).find(
      (r) => r.docId === filaOrDocId || String(r.fila) === String(filaOrDocId)
    );
    if (!rec) return { ok: false };
    const archRef = doc(collection(db, "pre_interviews_archived"));
    await setDoc(archRef, { ...rec, archivedAt: new Date().toISOString() });
    await deleteDoc(doc(db, "pre_interviews", rec.docId));
    return { ok: true };
  },

  async guardarPosicionPre(payload) {
    const docId = payload.docId || doc(collection(db, "positions_pre")).id;
    await setDoc(doc(db, "positions_pre", docId), { ...payload, docId, updatedAt: serverTimestamp() }, { merge: true });
    return { ok: true };
  },

  async guardarPlantilla(payload) {
    const docId = payload.docId || doc(collection(db, "email_templates")).id;
    await setDoc(doc(db, "email_templates", docId), { ...payload, docId, updatedAt: serverTimestamp() }, { merge: true });
    return { ok: true };
  },

  async eliminarPlantilla(docId) {
    await deleteDoc(doc(db, "email_templates", String(docId)));
    return { ok: true };
  },

  async guardarMeta(payload) {
    const docId = payload.docId || doc(collection(db, "targets")).id;
    const meta = Number(payload.meta || 0);
    const avance = Number(payload.avance || 0);
    await setDoc(doc(db, "targets", docId), {
      ...payload,
      docId,
      meta,
      avance,
      faltantes: Math.max(0, meta - avance),
      updatedAt: serverTimestamp()
    }, { merge: true });
    return { ok: true };
  },

  async eliminarMeta(docId) {
    await deleteDoc(doc(db, "targets", String(docId)));
    return { ok: true };
  },

  async toggleCorreos() {
    window.STATE = window.STATE || {};
    const actual = window.STATE.emailsActivos !== false;
    const nuevo = !actual;
    await setDoc(doc(db, "config", "params"), { emailsActivos: nuevo }, { merge: true });
    window.STATE.emailsActivos = nuevo;
    return nuevo;
  }
};

window.FirebaseBridge = FirebaseBridge;
window.firebaseAuth = auth;
window.firebaseDb = db;

onAuthStateChanged(auth, async (user) => {
  if (user) {
    const u = await construirUsuarioSesion_(user);
    if (!u.activo) {
      limpiarListeners();
      await signOut(auth);
      return;
    }
    iniciarListenersFirestore();
    if (typeof window.activarAppConUsuario === "function") {
      window.activarAppConUsuario(u);
    }
  } else {
    limpiarListeners();
  }
});