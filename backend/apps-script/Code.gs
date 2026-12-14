/**
 * Gym App — Backend independiente para Google Apps Script.
 *
 * NO reutiliza ni modifica el endpoint ni la planilla de Catálogo Social.
 * Configuración requerida en Propiedades del script:
 *   SPREADSHEET_ID  (planilla propia de Gym App)
 *   ADMIN_EMAIL     (solo para el primer administrador)
 *   ADMIN_PASSWORD  (contraseña temporal; cambiarla luego)
 *   DRIVE_FOLDER_ID (opcional, para subida de imágenes)
 *
 * Despliegue: Implementar > Nueva implementación > Aplicación web,
 * ejecutar como el propietario, acceso "cualquier usuario".
 */

var SHEETS = {
  usuarios: ['id', 'nombre', 'apellido', 'nombreVisible', 'email', 'telefono', 'whatsapp', 'fotoUrl', 'fechaNacimiento', 'alturaCm', 'objetivo', 'preferencias', 'rol', 'activo', 'entrenadorId', 'passwordHash', 'passwordSalt', 'creadoEn', 'actualizadoEn'],
  sesiones: ['token', 'usuarioId', 'expiraEn', 'creadoEn'],
  ejercicios: ['id', 'nombre', 'descripcion', 'grupoMuscular', 'musculosSecundarios', 'equipamiento', 'dificultad', 'instrucciones', 'imagenUrl', 'animacionUrl', 'activo', 'fuente', 'idExterno', 'urlOrigen', 'licencia', 'atribucion', 'creadoEn', 'actualizadoEn'],
  catalogo_externo: ['idLocal', 'idExterno', 'fuente', 'licencia', 'urlOrigen', 'atribucion', 'fechaImportacion'],
  grupos_musculares: ['id', 'nombre'],
  equipamientos: ['id', 'nombre'],
  rutinas: ['id', 'usuarioId', 'nombre', 'descripcion', 'objetivo', 'dias', 'favorita', 'creadoEn', 'actualizadoEn'],
  rutina_ejercicios: ['id', 'rutinaId', 'ejercicioId', 'orden', 'series', 'repeticiones', 'peso', 'descansoSegundos', 'notas'],
  entrenamientos: ['id', 'usuarioId', 'rutinaId', 'rutinaNombre', 'fecha', 'inicioEn', 'finEn', 'duracionSegundos', 'estado', 'notas', 'creadoEn', 'actualizadoEn'],
  entrenamiento_ejercicios: ['id', 'entrenamientoId', 'ejercicioId', 'nombre', 'orden', 'notas'],
  series: ['id', 'entrenamientoEjercicioId', 'orden', 'peso', 'repeticiones', 'completada', 'tipo'],
  medidas_corporales: ['id', 'usuarioId', 'fecha', 'pesoKg', 'grasaPct', 'cinturaCm', 'pechoCm', 'brazoCm', 'piernaCm', 'notas', 'creadoEn'],
  fotografias_progreso: ['id', 'usuarioId', 'fecha', 'driveFileId', 'descripcion', 'creadoEn'],
  entrenadores_alumnos: ['entrenadorId', 'alumnoId', 'creadoEn'],
  asignaciones_rutinas: ['id', 'rutinaId', 'usuarioId', 'fechaAsignacion', 'activa'],
  favoritos: ['usuarioId', 'ejercicioId', 'creadoEn'],
  notificaciones: ['id', 'usuarioId', 'titulo', 'mensaje', 'leida', 'creadoEn'],
  configuracion: ['clave', 'valor', 'tipo', 'actualizadoEn', 'actualizadoPor'],
  auditoria: ['id', 'usuarioId', 'usuarioEmail', 'accion', 'entidad', 'entidadId', 'detalle', 'fecha'],
  importaciones: ['id', 'fecha', 'fuente', 'total', 'importados', 'duplicados', 'errores', 'estado', 'detalle']
};

var DEFAULT_CONFIG = {
  'theme.primaryButton': '#22c55e',
  'theme.secondaryButton': '#334155',
  'theme.successButton': '#16a34a',
  'theme.dangerButton': '#ef4444',
  'theme.background': '#0f1115',
  'theme.surface': '#171a21',
  'theme.text': '#f3f4f6',
  'theme.mutedText': '#9ca3af',
  'theme.border': '#2a2f3a',
  'theme.radius': '0.75rem',
  'training.maxExercisesPerRoutine': 12,
  'training.defaultRestSeconds': 90,
  'training.weightUnit': 'kg',
  'app.name': 'Gym App',
  'app.gymName': 'Mi Gimnasio',
  'app.contact': '',
  'app.whatsapp': '',
  'app.logoDriveId': '',
  'pdf.footerText': 'Entrená con constancia. Consultá a tu entrenador ante cualquier duda.',
  'app.timezone': 'America/Argentina/Buenos_Aires'
};

var CONFIG_TYPES = {
  'training.maxExercisesPerRoutine': 'number',
  'training.defaultRestSeconds': 'number'
};

var TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* Entrada HTTP                                                        */
/* ------------------------------------------------------------------ */

function doGet() {
  return json_({ ok: true, data: { service: 'gym-app', status: 'ready' } });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(body.action || '');
    var payload = body.payload || {};
    var data = route_(action, payload);
    return json_({ ok: true, data: data });
  } catch (error) {
    var code = error && error.code ? error.code : 'SERVER';
    var message = error && error.message ? error.message : 'Error interno del servidor.';
    console.error(code + ': ' + message);
    return json_({ ok: false, error: { code: code, message: message } });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  var error = new Error(message);
  error.code = code;
  throw error;
}

/* ------------------------------------------------------------------ */
/* Inicialización                                                      */
/* ------------------------------------------------------------------ */

function initializeApp() {
  var ss = getSpreadsheet_();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SPREADSHEET_ID')) props.setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    var headers = SHEETS[name];
    var current = sheet.getRange(1, 1, 1, Math.max(headers.length, sheet.getLastColumn() || 1)).getValues()[0];
    if (current.join('') !== headers.join('')) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
  });

  var configRows = readRows_('configuracion');
  var existing = {};
  configRows.forEach(function (row) { existing[row.clave] = true; });
  var now = new Date().toISOString();
  Object.keys(DEFAULT_CONFIG).forEach(function (key) {
    if (!existing[key]) {
      writeRow_('configuracion', {
        clave: key,
        valor: DEFAULT_CONFIG[key],
        tipo: CONFIG_TYPES[key] || 'string',
        actualizadoEn: now,
        actualizadoPor: 'setup'
      });
    }
  });

  var users = readRows_('usuarios');
  if (users.length === 0) {
    var email = props.getProperty('ADMIN_EMAIL');
    var password = props.getProperty('ADMIN_PASSWORD');
    if (!email || !password) {
      fail_('SETUP_REQUIRED', 'Creá un administrador inicial definiendo ADMIN_EMAIL y ADMIN_PASSWORD en Propiedades del script, o cargá usuarios manualmente.');
    }
    var salt = Utilities.getUuid();
    writeRow_('usuarios', {
      id: 'usr_admin',
      nombre: 'Administrador',
      apellido: 'Gym',
      nombreVisible: 'Administrador Gym',
      email: String(email).toLowerCase(),
      telefono: '',
      whatsapp: '',
      fotoUrl: '',
      fechaNacimiento: '',
      alturaCm: '',
      objetivo: '',
      preferencias: '',
      rol: 'admin',
      activo: true,
      entrenadorId: '',
      passwordHash: hash_(password, salt),
      passwordSalt: salt,
      creadoEn: now,
      actualizadoEn: now
    });
  }
  return 'Gym App inicializada en la planilla ' + ss.getId();
}

function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) fail_('SETUP_REQUIRED', 'Definí SPREADSHEET_ID en Propiedades del script.');
  return active;
}

function getSheet_(name) {
  var sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) fail_('SETUP_REQUIRED', 'Falta la hoja "' + name + '". Ejecutá initializeApp().');
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Utilidades de hojas                                                 */
/* ------------------------------------------------------------------ */

function readRows_(name) {
  var values = getSheet_(name).getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(String);
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.join('') === '') continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) obj[headers[j]] = normalizeCell_(row[j]);
    rows.push(obj);
  }
  return rows;
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function rowFor_(name, obj) {
  return SHEETS[name].map(function (key) {
    var value = obj[key];
    if (value === undefined || value === null) return '';
    if (Array.isArray(value) || (typeof value === 'object' && !(value instanceof Date))) return JSON.stringify(value);
    return value;
  });
}

function writeRow_(name, obj) {
  var sheet = getSheet_(name);
  var headers = SHEETS[name];
  var keyColumn = headers[0];
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(obj[keyColumn])) {
      sheet.getRange(i + 1, 1, 1, headers.length).setValues([rowFor_(name, obj)]);
      return;
    }
  }
  sheet.appendRow(rowFor_(name, obj));
}

function deleteRows_(name, predicate) {
  var sheet = getSheet_(name);
  var headers = SHEETS[name];
  var values = sheet.getDataRange().getValues();
  var kept = [];
  for (var i = 1; i < values.length; i++) {
    if (values[i].join('') === '') continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) obj[headers[j]] = values[i][j];
    if (!predicate(obj)) kept.push(values[i]);
  }
  if (values.length > 1) sheet.getRange(2, 1, values.length - 1, headers.length).clearContent();
  if (kept.length > 0) sheet.getRange(2, 1, kept.length, headers.length).setValues(kept);
}

function appendRows_(name, objects) {
  if (!objects.length) return;
  var sheet = getSheet_(name);
  var rows = objects.map(function (obj) { return rowFor_(name, obj); });
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, SHEETS[name].length).setValues(rows);
}

/* ------------------------------------------------------------------ */
/* Utilidades de datos                                                  */
/* ------------------------------------------------------------------ */

function hash_(password, salt) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password) + ':' + String(salt), Utilities.Charset.UTF_8);
  return digest.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function bool_(value) {
  return value === true || value === 'TRUE' || value === 'true' || value === 1 || value === '1';
}

function num_(value, fallback) {
  if (value === '' || value === null || value === undefined) return fallback;
  var n = Number(value);
  return isFinite(n) ? n : fallback;
}

function numOrNull_(value) {
  if (value === '' || value === null || value === undefined) return null;
  var n = Number(value);
  return isFinite(n) ? n : null;
}

function jsonArray_(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    var parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function str_(value, fallback) {
  return value === undefined || value === null ? (fallback || '') : String(value);
}

function publicUser_(user) {
  var copy = {};
  Object.keys(user).forEach(function (key) {
    if (key !== 'passwordHash' && key !== 'passwordSalt') copy[key] = user[key];
  });
  copy.rol = copy.rol || 'alumno';
  copy.activo = bool_(copy.activo);
  copy.alturaCm = numOrNull_(copy.alturaCm);
  copy.entrenadorId = copy.entrenadorId || null;
  return copy;
}

function userFromRow_(row) {
  var user = publicUser_(row);
  return user;
}

function exerciseFromRow_(row) {
  return {
    id: str_(row.id),
    nombre: str_(row.nombre),
    descripcion: str_(row.descripcion),
    grupoMuscular: str_(row.grupoMuscular),
    musculosSecundarios: jsonArray_(row.musculosSecundarios),
    equipamiento: str_(row.equipamiento),
    dificultad: str_(row.dificultad, 'intermedio'),
    instrucciones: str_(row.instrucciones),
    imagenUrl: str_(row.imagenUrl),
    animacionUrl: str_(row.animacionUrl),
    activo: bool_(row.activo),
    fuente: str_(row.fuente),
    idExterno: str_(row.idExterno),
    urlOrigen: str_(row.urlOrigen),
    licencia: str_(row.licencia),
    atribucion: str_(row.atribucion),
    creadoEn: str_(row.creadoEn),
    actualizadoEn: str_(row.actualizadoEn)
  };
}

function getConfig_() {
  var rows = readRows_('configuracion');
  var config = {};
  Object.keys(DEFAULT_CONFIG).forEach(function (key) { config[key] = DEFAULT_CONFIG[key]; });
  rows.forEach(function (row) {
    if (!(row.clave in DEFAULT_CONFIG)) return;
    var type = CONFIG_TYPES[row.clave] || 'string';
    if (type === 'number') config[row.clave] = num_(row.valor, DEFAULT_CONFIG[row.clave]);
    else config[row.clave] = str_(row.valor);
  });
  return config;
}

function audit_(actor, action, entity, entityId, detail) {
  writeRow_('auditoria', {
    id: 'aud_' + Utilities.getUuid(),
    usuarioId: actor ? actor.id : '',
    usuarioEmail: actor ? actor.email : '',
    accion: action,
    entidad: entity,
    entidadId: entityId,
    detalle: detail,
    fecha: new Date().toISOString()
  });
}

function sessionUser_(token) {
  if (!token) fail_('UNAUTHORIZED', 'Sesión no válida. Iniciá sesión nuevamente.');
  var sessions = readRows_('sesiones');
  var now = Date.now();
  var session = null;
  for (var i = 0; i < sessions.length; i++) {
    if (sessions[i].token === token) { session = sessions[i]; break; }
  }
  if (!session) fail_('UNAUTHORIZED', 'Sesión no válida o expirada.');
  if (new Date(session.expiraEn).getTime() < now) {
    deleteRows_('sesiones', function (row) { return row.token === token; });
    fail_('UNAUTHORIZED', 'La sesión expiró. Iniciá sesión nuevamente.');
  }
  var users = readRows_('usuarios');
  for (var j = 0; j < users.length; j++) {
    if (users[j].id === session.usuarioId) {
      if (!bool_(users[j].activo)) fail_('FORBIDDEN', 'La cuenta está desactivada.');
      return users[j];
    }
  }
  fail_('UNAUTHORIZED', 'Usuario inexistente.');
}

function requireRole_(user, roles, message) {
  if (roles.indexOf(user.rol) === -1) fail_('FORBIDDEN', message || 'No tenés permisos para esta acción.');
}

function hex_(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || ''));
}

/* ------------------------------------------------------------------ */
/* Enrutador                                                           */
/* ------------------------------------------------------------------ */

function route_(action, payload) {
  if (action === 'auth.login') return login_(payload);

  var user = sessionUser_(payload.token);

  switch (action) {
    case 'auth.me': return { user: userFromRow_(user) };
    case 'auth.logout':
      deleteRows_('sesiones', function (row) { return row.token === payload.token; });
      return { ok: true };
    case 'config.get': return { config: getConfig_() };
    case 'config.save': return saveConfig_(user, payload);
    case 'users.list': return listUsers_(user);
    case 'users.save': return saveUser_(user, payload);
    case 'users.setActive': return setUserActive_(user, payload);
    case 'profile.update': return updateProfile_(user, payload);
    case 'exercises.list': return listExercises_(user, payload);
    case 'exercises.save': return saveExercise_(user, payload);
    case 'exercises.setActive': return setExerciseActive_(user, payload);
    case 'exercises.delete': return deleteExercise_(user, payload);
    case 'favorites.toggle': return toggleFavorite_(user, payload);
    case 'routines.list': return listRoutines_(user, payload);
    case 'routines.all':
      requireRole_(user, ['admin'], 'Solo un administrador puede consultar todas las rutinas.');
      return { routines: buildRoutines_(''), maxExercises: getConfig_()['training.maxExercisesPerRoutine'] };
    case 'routines.save': return saveRoutine_(user, payload);
    case 'routines.delete': return deleteRoutine_(user, payload);
    case 'routines.duplicate': return duplicateRoutine_(user, payload);
    case 'workouts.list': return listWorkouts_(user, payload);
    case 'workouts.save': return saveWorkout_(user, payload);
    case 'workouts.delete': return deleteWorkout_(user, payload);
    case 'measures.list': return listMeasures_(user);
    case 'measures.save': return saveMeasure_(user, payload);
    case 'measures.delete': return deleteMeasure_(user, payload);
    case 'catalog.import': return importCatalog_(user, payload);
    case 'catalog.history':
      requireRole_(user, ['admin'], 'Solo un administrador puede ver el historial.');
      return { imports: readRows_('importaciones').reverse().map(mapImport_) };
    case 'audit.list':
      requireRole_(user, ['admin'], 'Solo un administrador puede ver la auditoría.');
      return { entries: readRows_('auditoria').reverse().slice(0, 500) };
    case 'files.upload': return uploadFile_(user, payload);
    default:
      fail_('UNKNOWN_ACTION', 'Acción no reconocida: ' + action);
  }
}

/* ------------------------------------------------------------------ */
/* Autenticación                                                       */
/* ------------------------------------------------------------------ */

function login_(payload) {
  var email = str_(payload.email).trim().toLowerCase();
  var password = str_(payload.password);
  var users = readRows_('usuarios');
  var user = null;
  for (var i = 0; i < users.length; i++) {
    if (str_(users[i].email).toLowerCase() === email) { user = users[i]; break; }
  }
  if (!user) fail_('AUTH_FAILED', 'Correo o contraseña incorrectos.');
  if (!bool_(user.activo)) fail_('FORBIDDEN', 'La cuenta está desactivada. Contactá al administrador.');
  if (hash_(password, user.passwordSalt) !== String(user.passwordHash)) {
    fail_('AUTH_FAILED', 'Correo o contraseña incorrectos.');
  }
  var token = 'tok_' + Utilities.getUuid().replace(/-/g, '');
  var expiraEn = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
  deleteRows_('sesiones', function (row) { return row.usuarioId === user.id; });
  writeRow_('sesiones', { token: token, usuarioId: user.id, expiraEn: expiraEn, creadoEn: new Date().toISOString() });
  return { token: token, expiraEn: expiraEn, user: userFromRow_(user) };
}

/* ------------------------------------------------------------------ */
/* Configuración                                                       */
/* ------------------------------------------------------------------ */

function saveConfig_(user, payload) {
  requireRole_(user, ['admin'], 'Solo un administrador puede cambiar la configuración global.');
  var input = payload.config || {};
  var config = getConfig_();
  var previousMax = config['training.maxExercisesPerRoutine'];

  Object.keys(DEFAULT_CONFIG).forEach(function (key) {
    if (!(key in input)) return;
    if (CONFIG_TYPES[key] === 'number') {
      var n = Number(input[key]);
      if (!isFinite(n) || n < 0) fail_('VALIDATION', 'Valor inválido para ' + key + '.');
      config[key] = n;
    } else if (key === 'training.weightUnit') {
      if (input[key] !== 'kg' && input[key] !== 'lb') fail_('VALIDATION', 'Unidad de peso inválida.');
      config[key] = input[key];
    } else {
      config[key] = str_(input[key]);
    }
  });

  if (config['training.maxExercisesPerRoutine'] < 1 || config['training.maxExercisesPerRoutine'] > 50) {
    fail_('VALIDATION', 'El máximo de ejercicios por rutina debe estar entre 1 y 50.');
  }
  if (config['training.defaultRestSeconds'] < 0 || config['training.defaultRestSeconds'] > 3600) {
    fail_('VALIDATION', 'El descanso predeterminado debe estar entre 0 y 3600 segundos.');
  }
  if (config['app.whatsapp'] && !/^\+[1-9]\d{7,14}$/.test(String(config['app.whatsapp']).replace(/[\s()-]/g, ''))) {
    fail_('VALIDATION', 'El WhatsApp institucional debe tener formato internacional.');
  }
  ['theme.primaryButton', 'theme.secondaryButton', 'theme.successButton', 'theme.dangerButton', 'theme.background', 'theme.surface', 'theme.text', 'theme.mutedText', 'theme.border'].forEach(function (key) {
    if (!hex_(config[key])) fail_('VALIDATION', 'Color inválido en ' + key + '. Usá #RRGGBB.');
  });

  var now = new Date().toISOString();
  Object.keys(DEFAULT_CONFIG).forEach(function (key) {
    writeRow_('configuracion', {
      clave: key,
      valor: config[key],
      tipo: CONFIG_TYPES[key] || 'string',
      actualizadoEn: now,
      actualizadoPor: user.email
    });
  });
  audit_(user, 'config.save', 'configuracion', 'global', 'Máximo de ejercicios: ' + previousMax + ' → ' + config['training.maxExercisesPerRoutine']);
  return { config: config };
}

/* ------------------------------------------------------------------ */
/* Usuarios                                                            */
/* ------------------------------------------------------------------ */

function listUsers_(user) {
  requireRole_(user, ['admin', 'entrenador'], 'No tenés acceso a la gestión de usuarios.');
  return { users: readRows_('usuarios').map(userFromRow_) };
}

function saveUser_(user, payload) {
  requireRole_(user, ['admin'], 'Solo un administrador puede editar usuarios.');
  var input = payload.user || {};
  if (!input.id) fail_('VALIDATION', 'Usuario inválido.');
  var users = readRows_('usuarios');
  var target = null;
  users.forEach(function (row) { if (row.id === input.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Usuario inexistente.');
  var email = str_(input.email, target.email).trim().toLowerCase();
  users.forEach(function (row) {
    if (row.id !== target.id && str_(row.email).toLowerCase() === email) fail_('VALIDATION', 'Ese correo ya está asignado a otro usuario.');
  });
  var role = str_(input.rol, target.rol);
  if (['admin', 'entrenador', 'alumno'].indexOf(role) === -1) fail_('VALIDATION', 'Rol inválido.');
  if (target.rol === 'admin' && role !== 'admin') ensureAnotherAdmin_(users, target.id);

  target.nombre = str_(input.nombre, target.nombre).trim();
  target.apellido = str_(input.apellido, target.apellido).trim();
  if (!target.nombre || !target.apellido) fail_('VALIDATION', 'Nombre y apellido son obligatorios.');
  target.nombreVisible = str_(input.nombreVisible, target.nombreVisible) || (target.nombre + ' ' + target.apellido);
  target.email = email;
  target.telefono = str_(input.telefono, target.telefono);
  target.whatsapp = str_(input.whatsapp, target.whatsapp);
  target.objetivo = str_(input.objetivo, target.objetivo);
  target.rol = role;
  target.entrenadorId = input.entrenadorId === undefined ? target.entrenadorId : (input.entrenadorId || '');
  target.actualizadoEn = new Date().toISOString();
  writeRow_('usuarios', target);
  audit_(user, 'users.save', 'usuarios', target.id, 'Rol: ' + role);
  return { user: userFromRow_(target) };
}

function setUserActive_(user, payload) {
  requireRole_(user, ['admin'], 'Solo un administrador puede activar o desactivar cuentas.');
  var users = readRows_('usuarios');
  var target = null;
  users.forEach(function (row) { if (row.id === payload.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Usuario inexistente.');
  var active = bool_(payload.activo);
  if (!active && target.rol === 'admin') ensureAnotherAdmin_(users, target.id);
  target.activo = active;
  target.actualizadoEn = new Date().toISOString();
  writeRow_('usuarios', target);
  audit_(user, 'users.setActive', 'usuarios', target.id, active ? 'Cuenta activada' : 'Cuenta desactivada');
  return { user: userFromRow_(target) };
}

function ensureAnotherAdmin_(users, excludedId) {
  var count = 0;
  users.forEach(function (row) {
    if (row.id !== excludedId && row.rol === 'admin' && bool_(row.activo)) count++;
  });
  if (count === 0) fail_('VALIDATION', 'Debe quedar al menos un administrador activo.');
}

function updateProfile_(user, payload) {
  var input = payload.data || {};
  var users = readRows_('usuarios');
  var target = null;
  users.forEach(function (row) { if (row.id === user.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Usuario inexistente.');
  var email = str_(input.email, target.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail_('VALIDATION', 'Correo electrónico inválido.');
  users.forEach(function (row) {
    if (row.id !== target.id && str_(row.email).toLowerCase() === email) fail_('VALIDATION', 'Ese correo ya está registrado.');
  });
  var whatsapp = str_(input.whatsapp, target.whatsapp).replace(/[\s()-]/g, '');
  if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp)) {
    fail_('VALIDATION', 'El WhatsApp debe estar en formato internacional, por ejemplo +54911...');
  }
  target.nombre = str_(input.nombre, target.nombre).trim();
  target.apellido = str_(input.apellido, target.apellido).trim();
  if (!target.nombre || !target.apellido) fail_('VALIDATION', 'Nombre y apellido son obligatorios.');
  target.nombreVisible = str_(input.nombreVisible, target.nombreVisible);
  target.email = email;
  target.telefono = str_(input.telefono, target.telefono);
  target.whatsapp = whatsapp;
  target.fotoUrl = str_(input.fotoUrl, target.fotoUrl);
  target.fechaNacimiento = str_(input.fechaNacimiento, target.fechaNacimiento);
  target.alturaCm = input.alturaCm === null || input.alturaCm === undefined ? '' : numOrNull_(input.alturaCm);
  target.objetivo = str_(input.objetivo, target.objetivo);
  target.preferencias = str_(input.preferencias, target.preferencias);
  target.actualizadoEn = new Date().toISOString();
  writeRow_('usuarios', target);
  return { user: userFromRow_(target) };
}

/* ------------------------------------------------------------------ */
/* Ejercicios y favoritos                                              */
/* ------------------------------------------------------------------ */

function listExercises_(user, payload) {
  var includeInactive = user.rol !== 'alumno' && bool_(payload.includeInactive);
  var exercises = readRows_('ejercicios').map(exerciseFromRow_).filter(function (exercise) {
    return includeInactive || exercise.activo;
  });
  var favorites = readRows_('favoritos').filter(function (row) { return row.usuarioId === user.id; }).map(function (row) { return row.ejercicioId; });
  return { exercises: exercises, favoriteIds: favorites };
}

function saveExercise_(user, payload) {
  requireRole_(user, ['admin', 'entrenador'], 'No podés editar el catálogo.');
  var input = payload.exercise || {};
  if (!str_(input.nombre).trim()) fail_('VALIDATION', 'El nombre es obligatorio.');
  if (!str_(input.grupoMuscular).trim()) fail_('VALIDATION', 'El grupo muscular es obligatorio.');
  var exercises = readRows_('ejercicios');
  var existing = null;
  exercises.forEach(function (row) { if (row.id === input.id) existing = row; });
  if (input.id && !existing) fail_('NOT_FOUND', 'Ejercicio inexistente.');
  var now = new Date().toISOString();
  var record = {
    id: existing ? existing.id : 'ex_' + Utilities.getUuid().slice(0, 12),
    nombre: str_(input.nombre).trim(),
    descripcion: str_(input.descripcion),
    grupoMuscular: str_(input.grupoMuscular).trim(),
    musculosSecundarios: Array.isArray(input.musculosSecundarios) ? input.musculosSecundarios : [],
    equipamiento: str_(input.equipamiento, 'Sin equipamiento'),
    dificultad: ['principiante', 'intermedio', 'avanzado'].indexOf(input.dificultad) === -1 ? 'intermedio' : input.dificultad,
    instrucciones: str_(input.instrucciones),
    imagenUrl: str_(input.imagenUrl),
    animacionUrl: str_(input.animacionUrl),
    activo: input.activo === undefined ? true : bool_(input.activo),
    fuente: str_(input.fuente, existing ? existing.fuente : 'Gym App'),
    idExterno: str_(input.idExterno, existing ? existing.idExterno : ''),
    urlOrigen: str_(input.urlOrigen, existing ? existing.urlOrigen : ''),
    licencia: str_(input.licencia, existing ? existing.licencia : 'Contenido propio'),
    atribucion: str_(input.atribucion, existing ? existing.atribucion : ''),
    creadoEn: existing ? existing.creadoEn : now,
    actualizadoEn: now
  };
  writeRow_('ejercicios', record);
  audit_(user, existing ? 'exercises.update' : 'exercises.create', 'ejercicios', record.id, record.nombre);
  return { exercise: exerciseFromRow_(record) };
}

function setExerciseActive_(user, payload) {
  requireRole_(user, ['admin'], 'Solo un administrador puede activar ejercicios.');
  var exercises = readRows_('ejercicios');
  var target = null;
  exercises.forEach(function (row) { if (row.id === payload.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Ejercicio inexistente.');
  target.activo = bool_(payload.activo);
  target.actualizadoEn = new Date().toISOString();
  writeRow_('ejercicios', target);
  audit_(user, 'exercises.setActive', 'ejercicios', target.id, target.activo ? 'Activado' : 'Desactivado');
  return { exercise: exerciseFromRow_(target) };
}

function deleteExercise_(user, payload) {
  requireRole_(user, ['admin', 'entrenador'], 'No podés eliminar ejercicios del catálogo.');
  var exercises = readRows_('ejercicios');
  var target = null;
  exercises.forEach(function (row) { if (row.id === payload.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Ejercicio inexistente.');
  var routineUsage = readRows_('rutina_ejercicios').filter(function (row) { return row.ejercicioId === target.id; }).length;
  var workoutUsage = readRows_('entrenamiento_ejercicios').filter(function (row) { return row.ejercicioId === target.id; }).length;
  if (routineUsage > 0 || workoutUsage > 0) {
    fail_('IN_USE', 'No se puede eliminar "' + target.nombre + '": está en ' + routineUsage + ' rutina(s) y ' + workoutUsage + ' entrenamiento(s). Desactivalo para ocultarlo de la biblioteca.');
  }
  deleteRows_('ejercicios', function (row) { return row.id === target.id; });
  deleteRows_('favoritos', function (row) { return row.ejercicioId === target.id; });
  deleteRows_('catalogo_externo', function (row) { return row.idLocal === target.id; });
  audit_(user, 'exercises.delete', 'ejercicios', target.id, target.nombre);
  return { ok: true };
}

function toggleFavorite_(user, payload) {
  var exerciseId = str_(payload.ejercicioId);
  var favorites = readRows_('favoritos');
  var exists = favorites.some(function (row) { return row.usuarioId === user.id && row.ejercicioId === exerciseId; });
  if (exists) {
    deleteRows_('favoritos', function (row) { return row.usuarioId === user.id && row.ejercicioId === exerciseId; });
  } else {
    writeRow_('favoritos', { usuarioId: user.id, ejercicioId: exerciseId, creadoEn: new Date().toISOString() });
  }
  return {
    favoriteIds: readRows_('favoritos').filter(function (row) { return row.usuarioId === user.id; }).map(function (row) { return row.ejercicioId; })
  };
}

/* ------------------------------------------------------------------ */
/* Rutinas                                                             */
/* ------------------------------------------------------------------ */

function buildRoutines_(userId) {
  var routines = readRows_('rutinas');
  var items = readRows_('rutina_ejercicios');
  return routines.filter(function (routine) { return !userId || routine.usuarioId === userId; }).map(function (routine) {
    var exercises = items.filter(function (item) { return item.rutinaId === routine.id; }).sort(function (a, b) { return num_(a.orden, 0) - num_(b.orden, 0); });
    return {
      id: routine.id,
      usuarioId: routine.usuarioId,
      nombre: str_(routine.nombre),
      descripcion: str_(routine.descripcion),
      objetivo: str_(routine.objetivo),
      dias: jsonArray_(routine.dias).map(Number),
      favorita: bool_(routine.favorita),
      ejercicios: exercises.map(function (item, index) {
        return {
          id: item.id,
          rutinaId: item.rutinaId,
          ejercicioId: item.ejercicioId,
          orden: index,
          series: Math.max(1, num_(item.series, 3)),
          repeticiones: str_(item.repeticiones, '10'),
          peso: numOrNull_(item.peso),
          descansoSegundos: Math.max(0, num_(item.descansoSegundos, 90)),
          notas: str_(item.notas)
        };
      }),
      creadoEn: str_(routine.creadoEn),
      actualizadoEn: str_(routine.actualizadoEn)
    };
  });
}

function listRoutines_(user, payload) {
  var targetId = user.rol === 'admin' && payload.usuarioId ? payload.usuarioId : user.id;
  return { routines: buildRoutines_(targetId), maxExercises: getConfig_()['training.maxExercisesPerRoutine'] };
}

function saveRoutine_(user, payload) {
  var input = payload.routine || {};
  if (!input || typeof input !== 'object') fail_('VALIDATION', 'Rutina inválida.');
  var name = str_(input.nombre).trim();
  if (!name) fail_('VALIDATION', 'El nombre de la rutina es obligatorio.');
  var targetUserId = user.rol === 'admin' && input.usuarioId ? input.usuarioId : user.id;
  var users = readRows_('usuarios');
  var targetExists = users.some(function (row) { return row.id === targetUserId; });
  if (!targetExists) fail_('VALIDATION', 'Usuario destino inexistente.');

  var routines = readRows_('rutinas');
  var existing = null;
  routines.forEach(function (row) { if (row.id === input.id) existing = row; });
  if (existing && existing.usuarioId !== targetUserId) fail_('FORBIDDEN', 'No podés modificar una rutina de otro usuario.');

  var existingCount = existing ? readRows_('rutina_ejercicios').filter(function (item) { return item.rutinaId === existing.id; }).length : 0;
  var requested = Array.isArray(input.ejercicios) ? input.ejercicios : [];
  var max = getConfig_()['training.maxExercisesPerRoutine'];
  var allowed = Math.max(max, existingCount);
  if (requested.length > allowed) {
    fail_('LIMIT_EXCEEDED', existingCount > max
      ? 'Esta rutina ya tenía ' + existingCount + ' ejercicios antes de reducir el límite a ' + max + '. Podés conservarlos o quitarlos, pero no agregar más.'
      : 'El máximo configurado es ' + max + ' ejercicios por rutina. No se puede guardar con ' + requested.length + '.');
  }

  var exercises = readRows_('ejercicios');
  var seen = {};
  requested.forEach(function (item, index) {
    if (!item.ejercicioId || !exercises.some(function (row) { return row.id === item.ejercicioId; })) {
      fail_('VALIDATION', 'El ejercicio de la posición ' + (index + 1) + ' no existe.');
    }
    if (seen[item.ejercicioId]) fail_('VALIDATION', 'Hay un ejercicio repetido en la rutina.');
    seen[item.ejercicioId] = true;
  });

  var now = new Date().toISOString();
  var id = existing ? existing.id : 'rut_' + Utilities.getUuid().slice(0, 12);
  var routine = {
    id: id,
    usuarioId: targetUserId,
    nombre: name,
    descripcion: str_(input.descripcion),
    objetivo: str_(input.objetivo),
    dias: Array.isArray(input.dias) ? input.dias.filter(function (d) { return Number.isInteger(Number(d)) && Number(d) >= 0 && Number(d) <= 6; }).map(Number) : [],
    favorita: bool_(input.favorita),
    creadoEn: existing ? existing.creadoEn : now,
    actualizadoEn: now
  };
  writeRow_('rutinas', routine);
  deleteRows_('rutina_ejercicios', function (item) { return item.rutinaId === id; });
  appendRows_('rutina_ejercicios', requested.map(function (item, index) {
    return {
      id: item.id || 're_' + Utilities.getUuid().slice(0, 12),
      rutinaId: id,
      ejercicioId: item.ejercicioId,
      orden: index,
      series: Math.max(1, Math.round(num_(item.series, 3))),
      repeticiones: str_(item.repeticiones, '10'),
      peso: numOrNull_(item.peso),
      descansoSegundos: Math.max(0, Math.round(num_(item.descansoSegundos, 90))),
      notas: str_(item.notas)
    };
  }));
  return { routine: buildRoutines_(targetUserId).filter(function (r) { return r.id === id; })[0], maxExercises: max };
}

function deleteRoutine_(user, payload) {
  var routines = readRows_('rutinas');
  var target = null;
  routines.forEach(function (row) { if (row.id === payload.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Rutina inexistente.');
  if (target.usuarioId !== user.id && user.rol !== 'admin') fail_('FORBIDDEN', 'No podés eliminar esta rutina.');
  deleteRows_('rutinas', function (row) { return row.id === target.id; });
  deleteRows_('rutina_ejercicios', function (row) { return row.rutinaId === target.id; });
  audit_(user, 'routines.delete', 'rutinas', target.id, target.nombre);
  return { ok: true };
}

function duplicateRoutine_(user, payload) {
  var routines = readRows_('rutinas');
  var source = null;
  routines.forEach(function (row) { if (row.id === payload.id && row.usuarioId === user.id) source = row; });
  if (!source) fail_('NOT_FOUND', 'Rutina inexistente.');
  var items = readRows_('rutina_ejercicios').filter(function (row) { return row.rutinaId === source.id; });
  var max = getConfig_()['training.maxExercisesPerRoutine'];
  if (items.length > max) fail_('LIMIT_EXCEEDED', 'La rutina original supera el máximo actual. No se puede duplicar hasta ajustarla.');
  var now = new Date().toISOString();
  var newId = 'rut_' + Utilities.getUuid().slice(0, 12);
  writeRow_('rutinas', {
    id: newId,
    usuarioId: user.id,
    nombre: source.nombre + ' (copia)',
    descripcion: source.descripcion,
    objetivo: source.objetivo,
    dias: jsonArray_(source.dias),
    favorita: false,
    creadoEn: now,
    actualizadoEn: now
  });
  appendRows_('rutina_ejercicios', items.map(function (item, index) {
    return {
      id: 're_' + Utilities.getUuid().slice(0, 12),
      rutinaId: newId,
      ejercicioId: item.ejercicioId,
      orden: index,
      series: Math.max(1, num_(item.series, 3)),
      repeticiones: str_(item.repeticiones, '10'),
      peso: numOrNull_(item.peso),
      descansoSegundos: Math.max(0, num_(item.descansoSegundos, 90)),
      notas: str_(item.notas)
    };
  }));
  return { routine: buildRoutines_(user.id).filter(function (r) { return r.id === newId; })[0] };
}

/* ------------------------------------------------------------------ */
/* Entrenamientos                                                      */
/* ------------------------------------------------------------------ */

function buildWorkouts_(userId) {
  var workouts = readRows_('entrenamientos');
  var workoutExercises = readRows_('entrenamiento_ejercicios');
  var sets = readRows_('series');
  return workouts.filter(function (row) { return !userId || row.usuarioId === userId; }).map(function (row) {
    var exercises = workoutExercises.filter(function (item) { return item.entrenamientoId === row.id; }).sort(function (a, b) { return num_(a.orden, 0) - num_(b.orden, 0); });
    return {
      id: row.id,
      usuarioId: row.usuarioId,
      rutinaId: row.rutinaId || null,
      rutinaNombre: str_(row.rutinaNombre, 'Entrenamiento libre'),
      fecha: str_(row.fecha),
      inicioEn: str_(row.inicioEn),
      finEn: row.finEn ? str_(row.finEn) : null,
      duracionSegundos: num_(row.duracionSegundos, 0),
      estado: str_(row.estado, 'en_curso'),
      notas: str_(row.notas),
      ejercicios: exercises.map(function (item, index) {
        return {
          id: item.id,
          ejercicioId: item.ejercicioId,
          nombre: str_(item.nombre, 'Ejercicio'),
          orden: index,
          notas: str_(item.notas),
          series: sets.filter(function (set) { return set.entrenamientoEjercicioId === item.id; })
            .sort(function (a, b) { return num_(a.orden, 0) - num_(b.orden, 0); })
            .map(function (set, setIndex) {
              return {
                id: set.id,
                orden: setIndex,
                peso: numOrNull_(set.peso),
                repeticiones: num_(set.repeticiones, 0),
                completada: bool_(set.completada),
                tipo: str_(set.tipo, 'normal') === 'calentamiento' ? 'calentamiento' : 'normal'
              };
            })
        };
      }),
      creadoEn: str_(row.creadoEn),
      actualizadoEn: str_(row.actualizadoEn)
    };
  });
}

function listWorkouts_(user, payload) {
  var targetId = user.rol === 'admin' && payload.usuarioId ? payload.usuarioId : user.id;
  return { workouts: buildWorkouts_(targetId) };
}

function saveWorkout_(user, payload) {
  var input = payload.workout || {};
  if (!input || typeof input !== 'object') fail_('VALIDATION', 'Entrenamiento inválido.');
  var existing = null;
  readRows_('entrenamientos').forEach(function (row) { if (row.id === input.id) existing = row; });
  if (existing && existing.usuarioId !== user.id) fail_('FORBIDDEN', 'No podés modificar un entrenamiento de otro usuario.');
  var exercises = Array.isArray(input.ejercicios) ? input.ejercicios : [];
  var now = new Date().toISOString();
  var id = existing ? existing.id : (input.id || 'wkt_' + Utilities.getUuid().slice(0, 12));
  var inicioEn = str_(input.inicioEn, now);
  var finEn = input.finEn ? str_(input.finEn) : '';
  var duration = finEn
    ? Math.max(0, Math.round((new Date(finEn).getTime() - new Date(inicioEn).getTime()) / 1000))
    : Math.max(0, Math.round(num_(input.duracionSegundos, 0)));
  var workout = {
    id: id,
    usuarioId: user.id,
    rutinaId: input.rutinaId || '',
    rutinaNombre: str_(input.rutinaNombre, 'Entrenamiento libre'),
    fecha: str_(input.fecha, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')),
    inicioEn: inicioEn,
    finEn: finEn,
    duracionSegundos: duration,
    estado: ['en_curso', 'pausado', 'finalizado'].indexOf(input.estado) === -1 ? 'en_curso' : input.estado,
    notas: str_(input.notas),
    creadoEn: existing ? existing.creadoEn : now,
    actualizadoEn: now
  };
  writeRow_('entrenamientos', workout);

  var previousExerciseIds = readRows_('entrenamiento_ejercicios')
    .filter(function (row) { return row.entrenamientoId === id; })
    .map(function (row) { return row.id; });
  deleteRows_('entrenamiento_ejercicios', function (row) { return row.entrenamientoId === id; });
  if (previousExerciseIds.length > 0) {
    deleteRows_('series', function (set) { return previousExerciseIds.indexOf(set.entrenamientoEjercicioId) !== -1; });
  }

  var exerciseRows = [];
  var setRows = [];
  exercises.forEach(function (exercise, index) {
    var exerciseId = exercise.id || 'we_' + Utilities.getUuid().slice(0, 12);
    exerciseRows.push({
      id: exerciseId,
      entrenamientoId: id,
      ejercicioId: str_(exercise.ejercicioId),
      nombre: str_(exercise.nombre, 'Ejercicio'),
      orden: index,
      notas: str_(exercise.notas)
    });
    (Array.isArray(exercise.series) ? exercise.series : []).forEach(function (set, setIndex) {
      setRows.push({
        id: set.id || 'ws_' + Utilities.getUuid().slice(0, 12),
        entrenamientoEjercicioId: exerciseId,
        orden: setIndex,
        peso: numOrNull_(set.peso),
        repeticiones: Math.max(0, Math.round(num_(set.repeticiones, 0))),
        completada: bool_(set.completada),
        tipo: str_(set.tipo, 'normal') === 'calentamiento' ? 'calentamiento' : 'normal'
      });
    });
  });
  appendRows_('entrenamiento_ejercicios', exerciseRows);
  appendRows_('series', setRows);
  return { workout: buildWorkouts_(user.id).filter(function (w) { return w.id === id; })[0] };
}

function deleteWorkout_(user, payload) {
  var workouts = readRows_('entrenamientos');
  var target = null;
  workouts.forEach(function (row) { if (row.id === payload.id) target = row; });
  if (!target) fail_('NOT_FOUND', 'Entrenamiento inexistente.');
  if (target.usuarioId !== user.id) fail_('FORBIDDEN', 'No podés eliminar este entrenamiento.');
  var exerciseIds = readRows_('entrenamiento_ejercicios').filter(function (row) { return row.entrenamientoId === target.id; }).map(function (row) { return row.id; });
  deleteRows_('entrenamientos', function (row) { return row.id === target.id; });
  deleteRows_('entrenamiento_ejercicios', function (row) { return row.entrenamientoId === target.id; });
  deleteRows_('series', function (row) { return exerciseIds.indexOf(row.entrenamientoEjercicioId) !== -1; });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Medidas                                                             */
/* ------------------------------------------------------------------ */

function listMeasures_(user) {
  var measures = readRows_('medidas_corporales').filter(function (row) { return row.usuarioId === user.id; }).map(function (row) {
    return {
      id: row.id,
      usuarioId: row.usuarioId,
      fecha: str_(row.fecha),
      pesoKg: numOrNull_(row.pesoKg),
      grasaPct: numOrNull_(row.grasaPct),
      cinturaCm: numOrNull_(row.cinturaCm),
      pechoCm: numOrNull_(row.pechoCm),
      brazoCm: numOrNull_(row.brazoCm),
      piernaCm: numOrNull_(row.piernaCm),
      notas: str_(row.notas),
      creadoEn: str_(row.creadoEn)
    };
  });
  return { measures: measures };
}

function saveMeasure_(user, payload) {
  var input = payload.measure || {};
  var existing = null;
  readRows_('medidas_corporales').forEach(function (row) { if (row.id === input.id && row.usuarioId === user.id) existing = row; });
  var now = new Date().toISOString();
  var record = {
    id: existing ? existing.id : (input.id || 'med_' + Utilities.getUuid().slice(0, 12)),
    usuarioId: user.id,
    fecha: str_(input.fecha, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')),
    pesoKg: numOrNull_(input.pesoKg),
    grasaPct: numOrNull_(input.grasaPct),
    cinturaCm: numOrNull_(input.cinturaCm),
    pechoCm: numOrNull_(input.pechoCm),
    brazoCm: numOrNull_(input.brazoCm),
    piernaCm: numOrNull_(input.piernaCm),
    notas: str_(input.notas),
    creadoEn: existing ? existing.creadoEn : now
  };
  writeRow_('medidas_corporales', record);
  return { measure: record };
}

function deleteMeasure_(user, payload) {
  deleteRows_('medidas_corporales', function (row) { return row.id === payload.id && row.usuarioId === user.id; });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Catálogo externo                                                    */
/* ------------------------------------------------------------------ */

function mapImport_(row) {
  return {
    id: row.id,
    fecha: str_(row.fecha),
    fuente: str_(row.fuente),
    total: num_(row.total, 0),
    importados: num_(row.importados, 0),
    duplicados: num_(row.duplicados, 0),
    errores: num_(row.errores, 0),
    estado: str_(row.estado),
    detalle: str_(row.detalle)
  };
}

function normalizeName_(value) {
  return str_(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function importCatalog_(user, payload) {
  requireRole_(user, ['admin'], 'Solo un administrador puede importar el catálogo.');
  var list = Array.isArray(payload.ejercicios) ? payload.ejercicios : [];
  if (!list.length) fail_('VALIDATION', 'No hay ejercicios para importar.');
  var source = str_(payload.fuente, 'openGym');
  var license = str_(payload.licencia, 'Revisar licencia');
  var exercises = readRows_('ejercicios');
  var imported = 0;
  var duplicates = 0;
  var errors = 0;
  var now = new Date().toISOString();
  var newRows = [];
  var catalogRows = [];

  list.forEach(function (item) {
    if (!item || !item.nombre || !item.grupoMuscular || !item.equipamiento) { errors++; return; }
    var normalized = normalizeName_(item.nombre);
    var duplicate = exercises.some(function (row) { return normalizeName_(row.nombre) === normalized; }) ||
      (item.idExterno && exercises.some(function (row) { return row.idExterno === item.idExterno && row.fuente === source; }));
    if (duplicate) { duplicates++; return; }
    var id = 'ex_' + Utilities.getUuid().slice(0, 12);
    var row = {
      id: id,
      nombre: str_(item.nombre).trim(),
      descripcion: str_(item.descripcion),
      grupoMuscular: str_(item.grupoMuscular),
      musculosSecundarios: Array.isArray(item.musculosSecundarios) ? item.musculosSecundarios : [],
      equipamiento: str_(item.equipamiento),
      dificultad: ['principiante', 'intermedio', 'avanzado'].indexOf(item.dificultad) === -1 ? 'intermedio' : item.dificultad,
      instrucciones: str_(item.instrucciones),
      imagenUrl: str_(item.imagenUrl),
      animacionUrl: str_(item.animacionUrl),
      activo: true,
      fuente: source,
      idExterno: str_(item.idExterno),
      urlOrigen: str_(payload.urlOrigen),
      licencia: license,
      atribucion: str_(payload.atribucion),
      creadoEn: now,
      actualizadoEn: now
    };
    newRows.push(row);
    exercises.push(row);
    catalogRows.push({
      idLocal: id,
      idExterno: str_(item.idExterno),
      fuente: source,
      licencia: license,
      urlOrigen: str_(payload.urlOrigen),
      atribucion: str_(payload.atribucion),
      fechaImportacion: now
    });
    imported++;
  });

  appendRows_('ejercicios', newRows);
  appendRows_('catalogo_externo', catalogRows);
  var result = {
    id: 'imp_' + Utilities.getUuid().slice(0, 12),
    fecha: now,
    fuente: source,
    total: list.length,
    importados: imported,
    duplicados: duplicates,
    errores: errors,
    estado: errors > 0 && imported === 0 ? 'error' : errors > 0 ? 'parcial' : 'ok',
    detalle: imported + ' importados, ' + duplicates + ' duplicados, ' + errors + ' con errores.'
  };
  writeRow_('importaciones', result);
  audit_(user, 'catalog.import', 'catalogo_externo', result.id, result.detalle);
  return { result: result, exercises: readRows_('ejercicios').map(exerciseFromRow_) };
}

/* ------------------------------------------------------------------ */
/* Archivos (Drive)                                                    */
/* ------------------------------------------------------------------ */

function uploadFile_(user, payload) {
  var folderId = PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID');
  if (!folderId) fail_('SETUP_REQUIRED', 'Falta DRIVE_FOLDER_ID en Propiedades del script.');
  var base64 = str_(payload.base64);
  if (!base64) fail_('VALIDATION', 'Archivo vacío.');
  var mime = str_(payload.mimeType, 'image/jpeg');
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) === -1) fail_('VALIDATION', 'Tipo de archivo no permitido.');
  if (base64.length > 8 * 1024 * 1024) fail_('VALIDATION', 'La imagen supera el tamaño máximo permitido.');
  var target = str_(payload.target, 'profile');
  if (target === 'exercise') requireRole_(user, ['admin', 'entrenador'], 'No podés subir imágenes del catálogo.');
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, str_(payload.fileName, 'imagen'));
  var file = DriveApp.getFolderById(folderId).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  // URL apta para <img>: el enlace uc?export=view suele fallar o pedir confirmación.
  var url = 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1200';
  if (target === 'profile') {
    var users = readRows_('usuarios');
    users.forEach(function (row) {
      if (row.id === user.id) {
        row.fotoUrl = url;
        row.actualizadoEn = new Date().toISOString();
        writeRow_('usuarios', row);
      }
    });
  } else {
    var exercises = readRows_('ejercicios');
    exercises.forEach(function (row) {
      if (row.id === payload.ejercicioId) {
        row.imagenUrl = url;
        row.actualizadoEn = new Date().toISOString();
        writeRow_('ejercicios', row);
      }
    });
  }
  return { fileId: file.getId(), url: url };
}
