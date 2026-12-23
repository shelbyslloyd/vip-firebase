import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

const STORAGE_EMAIL_KEY = 'vip_login_email';
const STORAGE_LANG_KEY = 'vip_login_lang';

const TEXTOS = {
  es: {
    subtitle: 'Gestión de Tripulación y Operaciones • TRACKING SYSTEM v1.9',
    emailPlaceholder: 'Correo electrónico',
    passPlaceholder: 'Contraseña',
    recordar: 'Recordar correo',
    olvide: '¿Olvidé mi contraseña?',
    entrar: 'Entrar a la Plataforma',
    idiomaBtn: 'English',
    errCredenciales: 'Ingresa tu correo y contraseña.',
    errCorreoReset: 'Escribe tu correo para enviar el enlace de recuperación.',
    msgResetEnviado: 'Se envió el correo de restablecimiento.',
    msgEntrando: 'Verificando acceso...'
  },
  en: {
    subtitle: 'Crew & Operations Management • TRACKING SYSTEM v1.9',
    emailPlaceholder: 'Email address',
    passPlaceholder: 'Password',
    recordar: 'Remember email',
    olvide: 'Forgot my password?',
    entrar: 'Sign in to Platform',
    idiomaBtn: 'Español',
    errCredenciales: 'Enter your email and password.',
    errCorreoReset: 'Enter your email to send the reset link.',
    msgResetEnviado: 'Password reset email sent.',
    msgEntrando: 'Signing in...'
  }
};

export function initLoginScreen(firebaseConfig, { onAuthenticated, onSignedOut } = {}) {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);

  const loginScreen = document.getElementById('loginScreen');
  const emailInput = document.getElementById('emailInput');
  const passInput = document.getElementById('passInput');
  const recordarCheck = document.getElementById('recordarCorreoCheck');
  const loginMsg = document.getElementById('loginMsg');
  const loginError = document.getElementById('loginError');
  const btnTogglePass = document.getElementById('btnTogglePass');
  const btnOlvide = document.getElementById('btnOlvideClave');
  const btnEntrar = document.getElementById('btnEntrar');
  const btnIdioma = document.getElementById('btnIdiomaLogin');
  const subtitleEl = document.getElementById('loginSubtitle');
  const lblRecordar = document.getElementById('lblRecordarCorreo');

  let lang = localStorage.getItem(STORAGE_LANG_KEY) === 'en' ? 'en' : 'es';

  function limpiarMensajes() {
    if (loginMsg) { loginMsg.textContent = ''; loginMsg.style.display = 'none'; }
    if (loginError) { loginError.textContent = ''; loginError.style.display = 'none'; }
  }

  function mostrarMsg(texto) {
    limpiarMensajes();
    if (loginMsg) { loginMsg.textContent = texto; loginMsg.style.display = 'block'; }
  }

  function mostrarError(texto) {
    limpiarMensajes();
    if (loginError) { loginError.textContent = texto; loginError.style.display = 'block'; }
  }

  function aplicarIdioma() {
    const t = TEXTOS[lang] || TEXTOS.es;
    if (subtitleEl) subtitleEl.textContent = t.subtitle;
    if (emailInput) emailInput.placeholder = t.emailPlaceholder;
    if (passInput) passInput.placeholder = t.passPlaceholder;
    if (lblRecordar) lblRecordar.textContent = t.recordar;
    if (btnOlvide) btnOlvide.textContent = t.olvide;
    if (btnEntrar) btnEntrar.textContent = t.entrar;
    if (btnIdioma) btnIdioma.textContent = t.idiomaBtn;
  }

  window.alternarIdioma = () => {
    lang = lang === 'es' ? 'en' : 'es';
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    aplicarIdioma();
  };

  window.alternarVisibilidadClave = () => {
    if (!passInput) return;
    passInput.type = passInput.type === 'password' ? 'text' : 'password';
  };

  window.iniciarSesion = async () => {
    const t = TEXTOS[lang] || TEXTOS.es;
    const email = (emailInput?.value || '').trim();
    const pass = passInput?.value || '';
    if (!email || !pass) {
      mostrarError(t.errCredenciales);
      return;
    }
    if (recordarCheck?.checked) {
      localStorage.setItem(STORAGE_EMAIL_KEY, email);
    } else {
      localStorage.removeItem(STORAGE_EMAIL_KEY);
    }
    mostrarMsg(t.msgEntrando);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) {
      mostrarError(err?.message || String(err));
    }
  };

  window.olvideMiClave = async () => {
    const t = TEXTOS[lang] || TEXTOS.es;
    const email = (emailInput?.value || '').trim();
    if (!email) {
      mostrarError(t.errCorreoReset);
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      mostrarMsg(t.msgResetEnviado);
    } catch (err) {
      mostrarError(err?.message || String(err));
    }
  };

  window.cerrarSesion = () => signOut(auth);

  const correoGuardado = localStorage.getItem(STORAGE_EMAIL_KEY);
  if (correoGuardado && emailInput) {
    emailInput.value = correoGuardado;
  }
  aplicarIdioma();

  onAuthStateChanged(auth, (user) => {
    if (user) {
      if (loginScreen) loginScreen.style.display = 'none';
      onAuthenticated?.(user);
    } else {
      if (loginScreen) loginScreen.style.display = '';
      onSignedOut?.();
    }
  });

  return auth;
}
