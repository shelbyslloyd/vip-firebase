import {
  db,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from '../firebase-client.js';
import { COLECCIONES, ESTADOS_NO_POSICION_PRE, PARAMETROS_DEFAULT, PLANTILLAS_DEFAULT } from './config-schema.js';
import {
  fechaIso,
  fechaDisplay,
  calcularComplianceCandidato,
  normalizarCompliance,
  renderPlantilla,
  generarCodigoPre
} from './utils-compliance.js';

export async function registrarLog(usuario, id, candidato, campo, anterior, nuevo) {
  return addDoc(collection(db, COLECCIONES.logs), {
    fecha: serverTimestamp(),
    id: id || '',
    candidato: candidato || '',
    campo: campo || '',
    anterior: anterior ?? '',
    nuevo: nuevo ?? '',
    usuario: usuario || 'abierto'
  });
}

export async function listarLogs(limite = 200) {
  const q = query(collection(db, COLECCIONES.logs), orderBy('fecha', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.slice(0, limite).map((d) => {
    const r = d.data();
    return {
      idDoc: d.id,
      fecha: fechaDisplay(r.fecha),
      id: r.id || '',
      candidato: r.candidato || '',
      campo: r.campo || '',
      anterior: r.anterior || '',
      nuevo: r.nuevo || '',
      usuario: r.usuario || ''
    };
  });
}

export function suscribirCandidatos(onData, onError) {
  const q = query(collection(db, COLECCIONES.candidatos), orderBy('actualizadoEn', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const lista = snap.docs.map((d) => {
        const r = d.data();
        return {
          idDoc: d.id,
          id: r.id || d.id,
          nombre: r.nombre || '',
          posicion: r.posicion || '',
          email: r.email || '',
          estatus: r.estatus || '',
          barco: r.barco || '',
          puerto: r.puerto || '',
          fechaEmbIso: fechaIso(r.fechaEmbIso),
          fechaEmbDisplay: fechaDisplay(r.fechaEmbIso),
          fechaDesembIso: fechaIso(r.fechaDesembIso),
          fechaDesembDisplay: fechaDisplay(r.fechaDesembIso),
          pasaporte: r.pasaporte || '',
          xpert: r.xpert || '',
          fechaEntrevistaIso: fechaIso(r.fechaEntrevistaIso),
          fechaEntrevistaDisplay: fechaDisplay(r.fechaEntrevistaIso),
          visaC1D: r.visaC1D || '',
          visaItaliana: r.visaItaliana || '',
          medicalCert: r.medicalCert || '',
          mmr: r.mmr || '',
          varicela: r.varicela || '',
          cursosStcw: r.cursosStcw || '',
          contrato: r.contrato || '',
          medFit: r.medFit || '',
          tb: r.tb || '',
          cultivos: r.cultivos || '',
          compliance: normalizarCompliance(r.compliance, r),
          compania: r.compania || 'Costa Crociere'
        };
      });
      onData(lista);
    },
    onError
  );
}

export async function crearCandidato(d, usuario = 'abierto') {
  const payload = {
    id: String(d.id || '').trim(),
    nombre: String(d.nombre || '').trim(),
    posicion: String(d.posicion || '').trim(),
    email: String(d.email || '').trim(),
    estatus: String(d.estatus || '').trim(),
    barco: String(d.barco || '').trim(),
    puerto: String(d.puerto || '').trim(),
    fechaEmbIso: fechaIso(d.fechaEmbIso),
    fechaDesembIso: fechaIso(d.fechaDesembIso),
    pasaporte: String(d.pasaporte || '').trim(),
    xpert: String(d.xpert || '').trim(),
    fechaEntrevistaIso: fechaIso(d.fechaEntrevistaIso),
    visaC1D: String(d.visaC1D || '').trim(),
    visaItaliana: String(d.visaItaliana || '').trim(),
    medicalCert: String(d.medicalCert || '').trim(),
    mmr: String(d.mmr || '').trim(),
    varicela: String(d.varicela || '').trim(),
    cursosStcw: String(d.cursosStcw || '').trim(),
    contrato: String(d.contrato || '').trim(),
    medFit: String(d.medFit || '').trim(),
    tb: String(d.tb || '').trim(),
    cultivos: String(d.cultivos || '').trim(),
    compania: String(d.compania || 'Costa Crociere').trim(),
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp()
  };
  payload.compliance = d.compliance ? normalizarCompliance(d.compliance, payload) : calcularComplianceCandidato(payload);

  const ref = await addDoc(collection(db, COLECCIONES.candidatos), payload);
  await registrarLog(usuario, payload.id || ref.id, payload.nombre, 'crear_candidato', '', payload.estatus);
  return ref.id;
}

export async function guardarCandidato(idDoc, d, prevEstatus = '', usuario = 'abierto') {
  const ref = doc(db, COLECCIONES.candidatos, idDoc);
  const patch = { ...d, actualizadoEn: serverTimestamp() };
  if ('fechaEmbIso' in patch) patch.fechaEmbIso = fechaIso(patch.fechaEmbIso);
  if ('fechaDesembIso' in patch) patch.fechaDesembIso = fechaIso(patch.fechaDesembIso);
  if ('fechaEntrevistaIso' in patch) patch.fechaEntrevistaIso = fechaIso(patch.fechaEntrevistaIso);
  patch.compliance = normalizarCompliance(patch.compliance, patch);

  await updateDoc(ref, patch);
  if (d.estatus !== undefined && String(prevEstatus || '') !== String(d.estatus || '')) {
    await registrarLog(usuario, d.id || idDoc, d.nombre || '', 'Status', prevEstatus, d.estatus);
  }
}

export async function eliminarCandidato(idDoc, nombre = '', usuario = 'abierto') {
  await deleteDoc(doc(db, COLECCIONES.candidatos, idDoc));
  await registrarLog(usuario, idDoc, nombre, 'eliminar_candidato', 'activo', '');
}

export async function guardarRegistroStcw(d, usuario = 'abierto') {
  const totalUsd = Number(d.totalUsd || 0);
  const montoPagado = Number(d.montoPagado || 0);
  const montoPendiente = Math.max(0, totalUsd - montoPagado);
  const estadoPago = montoPendiente <= 0 ? 'Completo' : 'Pendiente';

  const payload = {
    fechaRegistro: serverTimestamp(),
    matricula: String(d.matricula || '').trim(),
    nombre: String(d.nombre || '').trim(),
    pasaporte: String(d.pasaporte || '').trim(),
    email: String(d.email || '').trim(),
    compania: String(d.compania || 'Costa').trim(),
    concepto: String(d.concepto || 'Cursos STCW').trim(),
    totalUsd,
    montoPagado,
    montoPendiente,
    metodoPago: String(d.metodoPago || 'Transferencia').trim(),
    referencia: String(d.referencia || '').trim(),
    estadoPago,
    estadoVirtual: String(d.estadoVirtual || 'Pendiente').trim(),
    estadoPractica: String(d.estadoPractica || 'Pendiente').trim(),
    registradoPor: usuario
  };

  if (d.idDoc) {
    await updateDoc(doc(db, COLECCIONES.stcw, d.idDoc), payload);
  } else {
    await addDoc(collection(db, COLECCIONES.stcw), payload);
  }
  await registrarLog(usuario, payload.matricula, payload.nombre, 'STCW_Registros', '', `Pagado $${montoPagado}`);
}

export async function listarStcw() {
  const snap = await getDocs(collection(db, COLECCIONES.stcw));
  return snap.docs.map((d) => {
    const r = d.data();
    return {
      idDoc: d.id,
      fechaRegistro: fechaDisplay(r.fechaRegistro),
      matricula: r.matricula || '',
      nombre: r.nombre || '',
      pasaporte: r.pasaporte || '',
      email: r.email || '',
      compania: r.compania || 'Costa',
      concepto: r.concepto || 'Cursos STCW',
      totalUsd: Number(r.totalUsd || 0),
      montoPagado: Number(r.montoPagado || 0),
      montoPendiente: Number(r.montoPendiente || 0),
      metodoPago: r.metodoPago || 'Transferencia',
      referencia: r.referencia || '',
      estadoPago: r.estadoPago || 'Pendiente',
      estadoVirtual: r.estadoVirtual || 'Pendiente',
      estadoPractica: r.estadoPractica || 'Pendiente'
    };
  });
}

export async function guardarPreEntrevista(d, usuario = 'abierto') {
  const payload = {
    numeroArchivo: String(d.numeroArchivo || '').trim(),
    nombre: String(d.nombre || '').trim(),
    apellidos: String(d.apellidos || '').trim(),
    sexo: String(d.sexo || '').trim(),
    fechaNacIso: fechaIso(d.fechaNacIso),
    fechaIso: fechaIso(d.fechaIso),
    telefono: String(d.telefono || '').trim(),
    email: String(d.email || '').trim(),
    pasaporte: String(d.pasaporte || '').trim(),
    posicionAplicada: String(d.posicionAplicada || '').trim(),
    posicionAsignada: String(d.posicionAsignada || '').trim(),
    comentarios: String(d.comentarios || '').trim(),
    correoPosicionEnviado: Boolean(d.correoPosicionEnviado),
    actualizadoPor: usuario,
    ultimaSincronizacion: serverTimestamp()
  };

  if (d.idDoc) {
    await updateDoc(doc(db, COLECCIONES.preEntrevista, d.idDoc), payload);
  } else {
    await addDoc(collection(db, COLECCIONES.preEntrevista), payload);
  }
  await registrarLog(usuario, payload.numeroArchivo, `${payload.nombre} ${payload.apellidos}`.trim(), 'PreEntrevista', '', payload.posicionAsignada);
}

export async function archivarPreEntrevista(idDoc, usuario = 'abierto') {
  const snap = await getDocs(collection(db, COLECCIONES.preEntrevista));
  const target = snap.docs.find((x) => x.id === idDoc);
  if (!target) throw new Error('Registro de pre entrevista no encontrado.');
  const data = target.data();

  await addDoc(collection(db, COLECCIONES.preArchivados), {
    ...data,
    fechaArchivado: serverTimestamp(),
    archivadoPor: usuario
  });
  await deleteDoc(doc(db, COLECCIONES.preEntrevista, idDoc));
  await registrarLog(usuario, data.numeroArchivo || idDoc, `${data.nombre || ''} ${data.apellidos || ''}`.trim(), 'archivar_pre', 'activo', 'archivado');
}

export async function generarNumerosArchivoFaltantesPre(usuario = 'abierto') {
  const snap = await getDocs(collection(db, COLECCIONES.preEntrevista));
  let creados = 0;
  for (const d of snap.docs) {
    const r = d.data();
    if (!r.numeroArchivo && (r.nombre || r.apellidos)) {
      const cod = generarCodigoPre(r.nombre, r.apellidos, r.fechaIso);
      await updateDoc(doc(db, COLECCIONES.preEntrevista, d.id), { numeroArchivo: cod });
      creados++;
    }
  }
  await registrarLog(usuario, 'PRE', 'Batch', 'codigos', '', String(creados));
  return creados;
}

export async function obtenerPosicionesPreEntrevista() {
  const snap = await getDocs(collection(db, COLECCIONES.posicionesPre));
  const vistos = new Set();
  const lista = [];
  for (const d of snap.docs) {
    const r = d.data();
    const posicion = String(r.posicion || '').trim();
    if (!posicion || ESTADOS_NO_POSICION_PRE.has(posicion.toLowerCase())) continue;
    const estado = String(r.estado || 'Activa').trim();
    if (['inactiva', 'inactivo', 'cerrada', 'cerrado', 'false', 'no'].includes(estado.toLowerCase())) continue;
    const key = posicion.toLowerCase();
    if (vistos.has(key)) continue;
    vistos.add(key);
    lista.push({ idDoc: d.id, ...r, posicion, estado });
  }
  return lista;
}

export async function guardarPosicionPreEntrevista(payload, usuario = 'abierto') {
  const posicion = String(payload.posicion || '').trim();
  if (!posicion) throw new Error('La posición es obligatoria.');
  const docData = {
    posicion,
    estado: String(payload.estado || 'Activa').trim(),
    solicitadoPor: String(payload.solicitadoPor || '').trim(),
    aprobadoPor: String(payload.aprobadoPor || '').trim(),
    departamento: String(payload.departamento || '').trim(),
    notas: String(payload.notas || '').trim(),
    actualizadoPor: usuario
  };
  if (payload.idDoc) {
    await updateDoc(doc(db, COLECCIONES.posicionesPre, payload.idDoc), docData);
  } else {
    await addDoc(collection(db, COLECCIONES.posicionesPre), docData);
  }
  return obtenerPosicionesPreEntrevista();
}

export async function listarPlantillas() {
  const snap = await getDocs(collection(db, COLECCIONES.plantillas));
  if (snap.empty) return PLANTILLAS_DEFAULT;
  return snap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
}

export async function guardarPlantilla(payload, usuario = 'abierto') {
  const docData = {
    id: String(payload.id || '').trim(),
    nombre: String(payload.nombre || '').trim(),
    asunto: String(payload.asunto || '').trim(),
    cuerpo: String(payload.cuerpo || ''),
    activa: payload.activa !== false
  };
  if (!docData.id || !docData.nombre || !docData.asunto) {
    throw new Error('ID, nombre y asunto son obligatorios.');
  }
  if (payload.idDoc) {
    await updateDoc(doc(db, COLECCIONES.plantillas, payload.idDoc), docData);
  } else {
    await addDoc(collection(db, COLECCIONES.plantillas), docData);
  }
  await registrarLog(usuario, docData.id, docData.nombre, 'plantilla_guardar', '', docData.activa ? 'Activa' : 'Inactiva');
}

export function previsualizarPlantilla(tpl, candidato = {}, extra = '', compania = 'Costa Crociere') {
  const datos = {
    nombre: candidato.nombre || '',
    posicion: candidato.posicion || '',
    compania,
    barco: candidato.barco || '',
    puerto: candidato.puerto || '',
    fechaEmb: fechaDisplay(candidato.fechaEmbIso),
    compliance: candidato.compliance || calcularComplianceCandidato(candidato),
    extra
  };
  return {
    email: candidato.email || '',
    asunto: renderPlantilla(tpl?.asunto || '', datos),
    cuerpo: renderPlantilla(tpl?.cuerpo || '', datos)
  };
}

export async function guardarMetaNaviera(m, usuario = 'abierto') {
  const meta = Number(m.meta || 0);
  const avance = Number(m.avance || 0);
  const faltantes = Math.max(0, meta - avance);
  await addDoc(collection(db, COLECCIONES.metas), {
    compania: m.compania || '',
    departamento: m.departamento || '',
    posicion: m.posicion || '',
    idiomas: m.idiomas || '',
    meta,
    avance,
    faltantes,
    periodo: m.periodo || '',
    estatus: m.estatus || ''
  });
  await registrarLog(usuario, m.compania || '', m.posicion || '', 'meta_guardar', '', String(meta));
}

export async function eliminarMetaNaviera(idDoc, usuario = 'abierto') {
  await deleteDoc(doc(db, COLECCIONES.metas, idDoc));
  await registrarLog(usuario, idDoc, '', 'meta_eliminar', '', '');
}

export async function leerParametros() {
  const snap = await getDocs(collection(db, COLECCIONES.parametros));
  const docParam = snap.docs[0]?.data();
  return { ...PARAMETROS_DEFAULT, ...(docParam || {}) };
}
