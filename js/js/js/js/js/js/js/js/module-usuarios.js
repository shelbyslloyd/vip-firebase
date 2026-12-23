import { db, collection, getDocs, doc, setDoc, updateDoc, serverTimestamp } from '../firebase-client.js';
import { COLECCIONES } from './config-schema.js';

const COLECCION_USUARIOS = COLECCIONES.usuarios || 'usuarios_app';

export function initModuleUsuarios() {
  const state = { lista: [], editando: false, editIdDoc: '', cargando: false };

  const esAdmin = () => {
    if (typeof window.esUsuarioAdmin === 'function') return Boolean(window.esUsuarioAdmin());
    const rol = String(window.USUARIO_ACTUAL?.rol || '').toLowerCase().trim();
    return ['admin', 'administrador'].includes(rol);
  };

  const toast = (msg) => window.mostrarToast?.(msg);

  const esc = (s) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(s)
    : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  const escJs = (s) => (typeof window.escaparJs_ === 'function'
    ? window.escaparJs_(s)
    : String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));

  function montar() {
    const root = document.getElementById('usuariosModuleRoot');
    const slot = document.getElementById('usuariosHostSlot');
    if (root && slot && root.parentNode !== slot) slot.appendChild(root);
    const vistaOk = typeof window.VISTA_ACTIVA === 'undefined' || window.VISTA_ACTIVA === 'usuarios';
    const activa = esAdmin() && vistaOk;
    if (root) root.style.display = activa ? 'block' : 'none';
    return activa;
  }

  function normalizarDoc(snapDoc) {
    const d = snapDoc.data() || {};
    return {
      idDoc: snapDoc.id,
      email: String(d.email || snapDoc.id || '').trim().toLowerCase(),
      nombre: d.nombre || '',
      rol: d.rol || 'Lectura',
      activo: d.activo !== false
    };
  }

  window.UsuariosMod = {
    sincronizarDesdeHost(lista) {
      if (!esAdmin()) return;
      state.lista = Array.isArray(lista) ? lista : [];
      if (montar()) this.render();
    },

    async recargar(verbose = false) {
      if (!esAdmin() || state.cargando) return;
      state.cargando = true;
      try {
        const snap = await getDocs(collection(db, COLECCION_USUARIOS));
        state.lista = snap.docs.map(normalizarDoc);
        if (window.STATE) window.STATE.usuarios = state.lista;
        if (montar()) this.render();
        if (verbose) toast('Usuarios actualizados.');
      } catch (err) {
        toast(err?.message || 'Error cargando usuarios.');
      } finally {
        state.cargando = false;
      }
    },

    abrirModalNuevo() {
      if (!esAdmin()) return;
      state.editando = false;
      state.editIdDoc = '';
      document.getElementById('tituloModalUsuario').textContent = 'Nuevo Usuario';
      const emailEl = document.getElementById('usrEmail');
      emailEl.value = '';
      emailEl.disabled = false;
      document.getElementById('usrNombre').value = '';
      document.getElementById('usrRol').value = 'Coordinador';
      document.getElementById('usrActivo').value = 'true';
      document.getElementById('usrPassword').value = '';
      document.getElementById('modalUsuarioBackdrop').style.display = 'flex';
    },

    abrirModalEditar(email) {
      if (!esAdmin()) return;
      const u = state.lista.find((x) => x.email === email || x.idDoc === email);
      if (!u) return;
      state.editando = true;
      state.editIdDoc = u.idDoc || u.email;
      document.getElementById('tituloModalUsuario').textContent = 'Editar Usuario';
      const emailEl = document.getElementById('usrEmail');
      emailEl.value = u.email;
      emailEl.disabled = true;
      document.getElementById('usrNombre').value = u.nombre;
      document.getElementById('usrRol').value = u.rol || 'Lectura';
      document.getElementById('usrActivo').value = u.activo ? 'true' : 'false';
      document.getElementById('usrPassword').value = '';
      document.getElementById('modalUsuarioBackdrop').style.display = 'flex';
    },

    cerrarModal() {
      const m = document.getElementById('modalUsuarioBackdrop');
      if (m) m.style.display = 'none';
    },

    async guardar() {
      if (!esAdmin()) return;
      const email = document.getElementById('usrEmail').value.trim().toLowerCase();
      const nombre = document.getElementById('usrNombre').value.trim();
      const rol = document.getElementById('usrRol').value;
      const activo = document.getElementById('usrActivo').value === 'true';
      const pwd = document.getElementById('usrPassword').value;

      if (!email) return toast('El correo es obligatorio.');
      if (!nombre) return toast('El nombre es obligatorio.');
      if (!state.editando && !pwd) return toast('Debes asignar una contraseña inicial.');
      if (pwd && pwd.length < 6) return toast('La clave debe tener al menos 6 caracteres.');

      const idDoc = state.editando ? (state.editIdDoc || email) : email;
      const payload = {
        email,
        nombre,
        rol,
        activo,
        actualizadoEn: serverTimestamp()
      };

      try {
        if (state.editando) {
          await updateDoc(doc(db, COLECCION_USUARIOS, idDoc), payload);
        } else {
          await setDoc(doc(db, COLECCION_USUARIOS, idDoc), { ...payload, creadoEn: serverTimestamp() }, { merge: true });
        }
        this.cerrarModal();
        await this.recargar(false);
        toast(pwd ? 'Usuario guardado. Cambia o gestiona su clave en Firebase Auth.' : 'Usuario guardado.');
      } catch (err) {
        toast(err?.message || 'No se pudo guardar el usuario.');
      }
    },

    async alternarActivo(email) {
      if (!esAdmin()) return;
      const u = state.lista.find((x) => x.email === email || x.idDoc === email);
      if (!u) return;
      const idDoc = u.idDoc || u.email;
      const nuevoEstado = !u.activo;
      try {
        await updateDoc(doc(db, COLECCION_USUARIOS, idDoc), { activo: nuevoEstado, actualizadoEn: serverTimestamp() });
        await this.recargar(false);
        toast(nuevoEstado ? 'Usuario activado.' : 'Usuario desactivado.');
      } catch (err) {
        toast(err?.message || 'No se pudo cambiar el estado.');
      }
    },

    async resetearClave(email) {
      if (!esAdmin() || !email) return;
      toast('El reseteo de contraseña se gestiona desde Firebase Authentication o una Cloud Function.');
    },

    render() {
      if (!montar()) return;
      const tbody = document.getElementById('tbodyUsuariosApp');
      if (!tbody) return;
      const q = (document.getElementById('filtroUsuariosTexto')?.value || '').toLowerCase().trim();
      const rol = document.getElementById('filtroUsuariosRol')?.value || '';

      const items = state.lista.filter((u) => {
        if (rol && String(u.rol || '').toLowerCase() !== rol.toLowerCase()) return false;
        if (!q) return true;
        return [u.email, u.nombre, u.rol].join(' ').toLowerCase().includes(q);
      });

      if (!items.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted);">Sin usuarios para mostrar.</td></tr>';
        return;
      }

      tbody.innerHTML = items.map((u) => {
        const eJs = escJs(u.email);
        return (
          '<tr>' +
            `<td><strong>${esc(u.email)}</strong></td>` +
            `<td>${esc(u.nombre)}</td>` +
            `<td>${esc(u.rol)}</td>` +
            `<td>${u.activo ? '<span class="pill-status" style="background:#dcfce7;color:#166534;">Activo</span>' : '<span class="pill-status" style="background:#fee2e2;color:#991b1b;">Inactivo</span>'}</td>` +
            '<td style="display:flex;gap:6px;flex-wrap:wrap;">' +
              `<button type="button" class="btn btn-outline" onclick="window.UsuariosMod.abrirModalEditar('${eJs}')">Editar</button>` +
              `<button type="button" class="btn btn-outline" onclick="window.UsuariosMod.alternarActivo('${eJs}')">${u.activo ? 'Desactivar' : 'Activar'}</button>` +
              `<button type="button" class="btn btn-outline" onclick="window.UsuariosMod.resetearClave('${eJs}')">Reset clave</button>` +
            '</td>' +
          '</tr>'
        );
      }).join('');
    }
  };
}
