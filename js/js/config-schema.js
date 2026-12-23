export const CONFIG = {
  HOJA_CANDIDATOS: 'Master Costa Candidates Listing',
  HOJA_POSICIONES_PRE: 'Posiciones_PreEntrevista',
  HOJA_PRE: 'Registro Pre Entrevista',
  HOJA_PRE_ARCHIVADOS: 'Registro Pre Entrevista_Archivados',
  HOJA_STCW: 'STCW_Registros',
  HOJA_USUARIOS: 'Usuarios_App',
  HOJA_LOGS: 'Change_LOG',
  HOJA_PARAMETROS: 'Parametros',
  HOJA_PLANTILLAS: 'Plantillas_Correo',
  HOJA_METAS: 'Metas',
  EMAIL_ALERTA_OFICINA: 'vipcaribbean@yahoo.com',
  EMAIL_REPORTE_STCW: 'stcwpuertoplata@gmail.com'
};

export const COLECCIONES = {
  candidatos: 'candidatos',
  posicionesPre: 'posiciones_pre',
  preEntrevista: 'pre_entrevistas',
  preArchivados: 'pre_entrevistas_archivados',
  stcw: 'stcw_registros',
  usuarios: 'usuarios_app',
  logs: 'change_log',
  parametros: 'parametros',
  plantillas: 'plantillas_correo',
  metas: 'metas'
};

export const DEPARTAMENTOS_PRE_BASE = [
  'F&B / Bar / Restaurante',
  'Cocina / Pastelería',
  'Hotel / Housekeeping / Cabinas',
  'Recepción / Guest Services / Oficina',
  'Tiendas / Especialistas',
  'Animación / Entretenimiento / Salud'
];

export const ESTADOS_NO_POSICION_PRE = new Set([
  'back in 1 month',
  'back in 3 months',
  'checking info',
  'llamar a oficina',
  'no offer',
  'pendiente',
  'por definir'
]);

export const PARAMETROS_DEFAULT = {
  estados: [
    'Potential Candidate', 'Under Analysis', 'Ready for Approval',
    'Trainee at School', 'Available Planning', 'Pre embark', 'Embarked',
    'Holidays', 'Disembark', 'Resigned', 'Medical Unfit', 'Out', 'Dismissed'
  ],
  posiciones: ['Waiter', 'Assistant Waiter', 'Bartender', 'Bar Waiter', 'Commis', 'Cabin Steward', 'Receptionist'],
  barcos: ['Costa Toscana', 'Costa Smeralda', 'Costa Pacifica', 'Costa Favolosa', 'Costa Fascinosa', 'Costa Deliziosa', 'Costa Fortuna'],
  checks: ['OK', 'Pending', 'Missing', 'Expired'],
  xpert: ['Passed', 'Pending', 'Failed'],
  vacunas: ['Complete', '1st Dose', 'Pending'],
  puertos: ['Santo Domingo', 'La Romana', 'Amber Cove', 'Miami', 'Barcelona', 'Savona', 'Genoa']
};

export const PLANTILLAS_DEFAULT = [
  {
    id: '1',
    nombre: 'Potential Candidate',
    asunto: 'VIP Caribbean - Proceso de Selección',
    cuerpo: 'Hola {{nombre}},\n\nHemos revisado tu perfil para {{posicion}} con {{compania}}.\n\nSaludos,\nVIP Caribbean Musumeci Alfio S.R.L.',
    activa: true
  },
  {
    id: '2',
    nombre: 'Pre Embark',
    asunto: 'VIP Caribbean - Preparación Pre Embarque',
    cuerpo: 'Hola {{nombre}},\n\nTu embarque en {{barco}} ({{puerto}}) está programado para {{fechaEmb}}. {{extra}}',
    activa: true
  },
  {
    id: '6',
    nombre: 'Documentos de Abordaje',
    asunto: 'VIP Caribbean - Documentos de Abordaje',
    cuerpo: 'Hola {{nombre}},\n\nPor favor completa y envía tus documentos pendientes para {{barco}}. Cumplimiento actual: {{compliance}}. {{extra}}',
    activa: true
  },
  {
    id: '14',
    nombre: 'Cambio de Fecha de Embarque',
    asunto: 'VIP Caribbean - Actualización de Embarque',
    cuerpo: 'Hola {{nombre}},\n\nSe ha actualizado tu fecha de embarque a {{fechaEmb}} en {{barco}}. {{extra}}',
    activa: true
  }
];
