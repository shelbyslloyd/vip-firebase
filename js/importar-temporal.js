import { getFirestore, writeBatch, doc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const MAPA = {
  'Master Costa Candidates Listing': { col: 'candidatos_costa', idKey: 'ID' },
  'Registro Pre Entrevista': { col: 'pre_entrevistas', idKey: 'Número de Archivo' },
  'STCW_Registros': { col: 'stcw_registros', idKey: 'No. Matrícula' },
  'Usuarios_App': { col: 'usuarios_app', idKey: 'Email' },
  'Plantillas_Correo': { col: 'plantillas_correo', idKey: 'ID Plantilla' },
  'Metas': { col: 'metas', idKey: null },
  'Change_LOG': { col: 'change_log', idKey: null },
  'Posiciones_PreEntrevista': { col: 'posiciones_pre', idKey: null }
};

function limpiarId(v) {
  return String(v ?? '').trim().toLowerCase().replace(/[\/\\#?\[\]]+/g, '_').slice(0, 150);
}

function limpiarCampos(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    const key = String(k).replace(/[.#$/\[\]]+/g, '_');
    if (key) out[key] = v === undefined ? '' : v;
  }
  return out;
}

export async function importarJsonAFirestore(data) {
  const db = getFirestore();
  let batch = writeBatch(db);
  let ops = 0;

  const commitSiToca = async (forzar = false) => {
    if (ops >= 400 || (forzar && ops > 0)) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  };

  for (const [hoja, cfg] of Object.entries(MAPA)) {
    const filas = Array.isArray(data[hoja]) ? data[hoja] : [];
    for (const fila of filas) {
      const id = cfg.idKey ? limpiarId(fila[cfg.idKey]) : '';
      const ref = id ? doc(db, cfg.col, id) : doc(db, cfg.col);
      batch.set(ref, { ...limpiarCampos(fila), _sourceSheet: hoja }, { merge: true });
      ops++;
      await commitSiToca(false);
    }
  }

  for (const [hoja, docId] of [
    ['Parametros', 'costa_parametros'],
    ['Catalogos_Dept', 'departamentos'],
    ['Estatus_No_Posicion', 'estatus_no_posicion']
  ]) {
    if (Array.isArray(data[hoja])) {
      batch.set(doc(db, 'catalogos', docId), { rows: data[hoja] }, { merge: true });
      ops++;
      await commitSiToca(false);
    }
  }

  await commitSiToca(true);
}
