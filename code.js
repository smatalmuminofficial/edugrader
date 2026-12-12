/**
 * ============================================================================
 * EDUGRADE SMART GRADE ADJUSTER — GOOGLE APPS SCRIPT BACKEND (V4 MULTI-SCHOOL)
 * ============================================================================
 */

const APP_SECRET_TOKEN = 'EDUGRADE_ALMUMIN_2026';

const CORE_SHEETS = {
  MASTER_LEGER: 'Leger_Lintas_Mapel',
  CLASSES: 'Daftar_Kelas',
  TEACHERS: 'Daftar_Guru',
  CP_LIST: 'Capaian_Pembelajaran',
  SCENARIOS: 'Riwayat_Katrol_All',
  RAW_DB: '_EduGrade_System_DB'
};

function verifyToken_(token) {
  if (!APP_SECRET_TOKEN) return true;
  return String(token || '') === APP_SECRET_TOKEN;
}

function stripSensitiveData_(stateObj) {
  if (!stateObj || typeof stateObj !== 'object') return stateObj;
  const clone = JSON.parse(JSON.stringify(stateObj));
  if (clone.schools && typeof clone.schools === 'object') {
    Object.keys(clone.schools).forEach(function(sid) {
      clone.schools[sid] = stripSensitiveData_(clone.schools[sid]);
    });
    return clone;
  }
  if (Array.isArray(clone.teachers)) {
    clone.teachers = clone.teachers.map(function(t) {
      const safeTeacher = Object.assign({}, t);
      delete safeTeacher.pin;
      return safeTeacher;
    });
  }
  return clone;
}

function verifyTeacherPinServer_(teacher, rawPin, hashedClientPin) {
  if (!teacher || !teacher.pin) return false;
  const stored = String(teacher.pin).trim();
  const cleanRaw = String(rawPin || '').trim();
  const cleanHashed = String(hashedClientPin || '').trim();

  if (stored.indexOf('sha256:') === 0) {
    const parts = stored.split(':');
    if (parts.length === 3) {
      const salt = parts[1];
      const expectedHex = parts[2];
      const computedHex = sha256Hex_(salt + ':' + cleanRaw);
      return computedHex === expectedHex;
    }
    if (parts.length === 2) {
      if (cleanHashed && cleanHashed === stored) return true;
      const computedLegacy = 'sha256:' + sha256Hex_('EDUGRADE_ALMUMIN_SALT:' + cleanRaw);
      return computedLegacy === stored;
    }
  }
  return cleanRaw !== '' && cleanRaw === stored;
}

function sha256Hex_(text) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return digest.map(function(byte) {
    const v = (byte < 0) ? byte + 256 : byte;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action ? String(params.action) : 'ping';
    const token = params.token || '';
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (!verifyToken_(token)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: Token API tidak valid.' });
    }

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'pull') {
      const rawDb = readSystemDatabase_(ss);
      const registry = normalizeMultiSchoolDb_(rawDb);
      const reqSchoolId = params.schoolId ? String(params.schoolId) : '';
      if (reqSchoolId && registry.schools[reqSchoolId]) {
        return jsonResponse({
          ok: true,
          data: stripSensitiveData_(registry.schools[reqSchoolId]),
          timestamp: new Date().toISOString()
        });
      }
      return jsonResponse({
        ok: true,
        data: stripSensitiveData_(registry),
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse({ ok: false, error: 'Aksi GET tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function normalizeMultiSchoolDb_(rawDb) {
  if (!rawDb || typeof rawDb !== 'object') {
    return { isMultiSchool: true, schools: {} };
  }
  if (rawDb.schools && typeof rawDb.schools === 'object') {
    return { isMultiSchool: true, schools: rawDb.schools };
  }
  const sid = rawDb.schoolId || 'sch_default';
  rawDb.schoolId = sid;
  const schools = {};
  schools[sid] = rawDb;
  return { isMultiSchool: true, schools: schools };
}

function isUserAdmin_(schoolState, teacherId) {
  if (!schoolState || !Array.isArray(schoolState.teachers)) return false;
  const idx = schoolState.teachers.findIndex(function(t) { return t.id === teacherId; });
  if (idx === -1) return false;
  const t = schoolState.teachers[idx];
  if (t.role === 'admin') return true;
  const hasExplicitAdmin = schoolState.teachers.some(function(x) { return x.role === 'admin'; });
  return !hasExplicitAdmin && idx === 0;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);

  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Payload POST kosong.');
    }

    const payload = JSON.parse(e.postData.contents);
    if (!verifyToken_(payload.token)) {
      return jsonResponse({ ok: false, error: 'Akses ditolak: Token API tidak valid.' });
    }

    const action = payload.action || 'push';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rawDb = readSystemDatabase_(ss);
    const registry = normalizeMultiSchoolDb_(rawDb);

    if (action === 'login') {
      const reqSchoolId = String(payload.schoolId || '').trim();
      const targetSchool = reqSchoolId && registry.schools[reqSchoolId]
        ? registry.schools[reqSchoolId]
        : Object.values(registry.schools)[0];

      if (!targetSchool || !Array.isArray(targetSchool.teachers)) {
        return jsonResponse({ ok: false, error: 'Database sekolah belum tersedia di server.' });
      }
      const userIn = String(payload.username || '').trim().toLowerCase();
      const rawPin = String(payload.pin || '').trim();
      const hashedPin = String(payload.hashedPin || '').trim();

      const teacher = targetSchool.teachers.find(function(t) {
        return (t.username && String(t.username).toLowerCase() === userIn) ||
               (t.nip && String(t.nip).toLowerCase() === userIn) ||
               (t.name && String(t.name).toLowerCase() === userIn);
      });

      if (!teacher) {
        return jsonResponse({ ok: false, error: 'Akun tidak ditemukan pada sekolah ini.' });
      }

      const valid = verifyTeacherPinServer_(teacher, rawPin, hashedPin);
      if (!valid) {
        return jsonResponse({ ok: false, error: 'PIN / Password salah.' });
      }

      if (rawPin && String(teacher.pin).split(':').length !== 3) {
        const newSalt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
        teacher.pin = 'sha256:' + newSalt + ':' + sha256Hex_(newSalt + ':' + rawPin);
        writeSystemDatabase_(ss, registry);
      }

      const safeTeacher = Object.assign({}, teacher);
      delete safeTeacher.pin;

      return jsonResponse({
        ok: true,
        teacher: safeTeacher,
        data: stripSensitiveData_(targetSchool)
      });
    }

    if (action === 'clear') {
      const reqSchoolId = String(payload.schoolId || '').trim();
      const targetSchool = reqSchoolId ? registry.schools[reqSchoolId] : null;
      if (targetSchool && Array.isArray(targetSchool.teachers) && targetSchool.teachers.length > 0) {
        const reqTeacher = targetSchool.teachers.find(function(t) { return t.id === payload.teacherId; });
        if (!reqTeacher || !isUserAdmin_(targetSchool, reqTeacher.id)) {
          return jsonResponse({ ok: false, error: 'Hanya Admin Sekolah yang dapat menghapus database.' });
        }
        if (!verifyTeacherPinServer_(reqTeacher, payload.pin || '', payload.hashedPin || '')) {
          return jsonResponse({ ok: false, error: 'Verifikasi PIN Admin gagal.' });
        }
        delete registry.schools[reqSchoolId];
        if (Object.keys(registry.schools).length === 0) {
          clearAllSheets_(ss);
        } else {
          writeSystemDatabase_(ss, registry);
        }
      } else {
        clearAllSheets_(ss);
      }
      return jsonResponse({
        ok: true,
        cleared: true,
        timestamp: new Date().toISOString()
      });
    }

    const incoming = payload.data;
    const schoolId = String(payload.schoolId || (incoming && incoming.schoolId) || 'sch_default').trim();
    const activeSubject = (incoming && incoming.settings && incoming.settings.subject)
      ? String(incoming.settings.subject).trim()
      : '';
    const activeTeacherName = (incoming && incoming.settings && incoming.settings.teacherName)
      ? String(incoming.settings.teacherName).trim()
      : '';
    const autoSheetNaming = payload.autoSheetNaming !== false;

    if (action !== 'push' || !incoming) {
      throw new Error('Format payload tidak valid.');
    }

    incoming.schoolId = schoolId;
    const existingSchool = registry.schools[schoolId] || null;
    const mergedState = mergeMultiTeacherState_(existingSchool, incoming, activeSubject);
    mergedState.schoolId = schoolId;
    registry.schools[schoolId] = mergedState;

    writeSystemDatabase_(ss, registry);
    writeClassesSheet_(ss, mergedState.classes || [], mergedState.students || []);
    writeTeachersSheet_(ss, mergedState.teachers || []);
    writeCpMasterSheet_(ss, mergedState);
    writeMasterLegerSheet_(ss, mergedState);

    const createdTabs = [CORE_SHEETS.MASTER_LEGER, CORE_SHEETS.CLASSES, CORE_SHEETS.CP_LIST, CORE_SHEETS.TEACHERS];
    let subjTabName = '';
    if (autoSheetNaming && activeSubject) {
      subjTabName = writeSubjectDetailSheet_(ss, mergedState, activeSubject, activeTeacherName);
      createdTabs.unshift(subjTabName);
    }

    writeScenariosSheet_(ss, mergedState.scenarios || []);

    return jsonResponse({
      ok: true,
      timestamp: new Date().toISOString(),
      schoolId: schoolId,
      activeSubject: activeSubject,
      totalStudents: (mergedState.students || []).length,
      data: stripSensitiveData_(mergedState),
      sheetNames: {
        SUBJECT_TAB: subjTabName,
        MASTER_LEGER: CORE_SHEETS.MASTER_LEGER,
        CLASSES: CORE_SHEETS.CLASSES,
        CP_LIST: CORE_SHEETS.CP_LIST,
        TEACHERS: CORE_SHEETS.TEACHERS,
        SCENARIOS: CORE_SHEETS.SCENARIOS
      },
      updatedTabs: createdTabs
    });

  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Fungsi utilitas yang bisa dijalankan langsung dari editor Apps Script
 * untuk mereset penuh isi Google Spreadsheets ke kondisi bersih awal.
 */
function resetSpreadsheetFromEditor() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  clearAllSheets_(ss);
}

function clearAllSheets_(ss) {
  const sheets = ss.getSheets();
  let baseSheet = ss.getSheetByName(CORE_SHEETS.MASTER_LEGER) || sheets[0];
  baseSheet.clear();
  baseSheet.setName(CORE_SHEETS.MASTER_LEGER);
  if (baseSheet.isSheetHidden()) baseSheet.showSheet();

  ss.getSheets().forEach(function(sh) {
    const name = sh.getName();
    if (name !== CORE_SHEETS.MASTER_LEGER) {
      ss.deleteSheet(sh);
    }
  });
}

function mergeMultiTeacherState_(existing, incoming, activeSubject) {
  if (!existing || (!Array.isArray(existing.students) && !Array.isArray(existing.teachers))) {
    return incoming;
  }

  const teacherMap = {};
  (existing.teachers || []).forEach(function(t) { teacherMap[t.id] = Object.assign({}, t); });
  (incoming.teachers || []).forEach(function(t) {
    if (teacherMap[t.id]) {
      const isAdm = (t.role === 'admin');
      const combinedSubj = isAdm ? [] : Array.from(new Set([].concat(teacherMap[t.id].subjects || [], t.subjects || [])));
      const preservedPin = (t.pin && String(t.pin).trim() !== '') ? t.pin : teacherMap[t.id].pin;
      teacherMap[t.id] = Object.assign({}, teacherMap[t.id], t, {
        role: t.role || teacherMap[t.id].role || 'teacher',
        pin: preservedPin,
        subjects: combinedSubj
      });
    } else {
      teacherMap[t.id] = Object.assign({}, t);
    }
  });

  const deletedSet = {};
  (existing.deletedNis || []).forEach(function(n) { deletedSet[String(n).toLowerCase()] = true; });
  (incoming.deletedNis || []).forEach(function(n) { deletedSet[String(n).toLowerCase()] = true; });
  (incoming.students || []).forEach(function(st) {
    delete deletedSet[String(st.nis).toLowerCase()];
  });

  const studentMap = {};
  (existing.students || []).forEach(function(st) {
    const key = String(st.nis).toLowerCase();
    if (!deletedSet[key]) {
      studentMap[key] = JSON.parse(JSON.stringify(st));
    }
  });

  (incoming.students || []).forEach(function(incSt) {
    const key = String(incSt.nis).toLowerCase();
    if (deletedSet[key]) return;

    if (studentMap[key]) {
      const target = studentMap[key];
      const existingTime = Date.parse(target.updatedAt || 0) || 0;
      const incomingTime = Date.parse(incSt.updatedAt || 0) || 0;

      if (incomingTime >= existingTime) {
        target.name = incSt.name || target.name;
        target.className = incSt.className || target.className;
        target.gender = incSt.gender || target.gender;
        target.updatedAt = incSt.updatedAt || new Date().toISOString();
      }

      target.scores = target.scores || {};
      target.cpScores = target.cpScores || {};
      target.attitudes = target.attitudes || {};

      const incScores = incSt.scores || {};
      Object.keys(incScores).forEach(function(subj) {
        if (subj === activeSubject || target.scores[subj] === undefined || target.scores[subj] === null) {
          target.scores[subj] = incScores[subj];
        }
      });

      const incCpScores = incSt.cpScores || {};
      Object.keys(incCpScores).forEach(function(subj) {
        if (subj === activeSubject || !target.cpScores[subj]) {
          target.cpScores[subj] = incCpScores[subj];
        }
      });

      const incAttitudes = incSt.attitudes || {};
      Object.keys(incAttitudes).forEach(function(subj) {
        if (subj === activeSubject || !target.attitudes[subj]) {
          target.attitudes[subj] = incAttitudes[subj];
        }
      });
    } else {
      studentMap[key] = JSON.parse(JSON.stringify(incSt));
    }
  });

  const classMap = {};
  (existing.classes || []).forEach(function(c) { if (c && c.name) classMap[String(c.name).toLowerCase()] = c; });
  (incoming.classes || []).forEach(function(c) { if (c && c.name) classMap[String(c.name).toLowerCase()] = c; });

  const mergedConfigs = Object.assign({}, existing.subjectConfigs || {});
  const incConfigs = incoming.subjectConfigs || {};
  Object.keys(incConfigs).forEach(function(subj) {
    if (subj === activeSubject || !mergedConfigs[subj]) {
      mergedConfigs[subj] = incConfigs[subj];
    }
  });

  const mergedCps = Object.assign({}, existing.subjectCps || {});
  const incCps = incoming.subjectCps || {};
  Object.keys(incCps).forEach(function(subj) {
    if (subj === activeSubject || !mergedCps[subj]) {
      mergedCps[subj] = incCps[subj];
    }
  });

  const scenarioMap = {};
  (existing.scenarios || []).forEach(function(sc) { scenarioMap[sc.id] = sc; });
  (incoming.scenarios || []).forEach(function(sc) { scenarioMap[sc.id] = sc; });
  const mergedScenarios = Object.keys(scenarioMap)
    .map(function(id) { return scenarioMap[id]; })
    .sort(function(a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });

  const cleanSettings = Object.assign({}, existing.settings || {}, incoming.settings || {});
  delete cleanSettings.subject;
  delete cleanSettings.teacherName;

  return {
    schemaVersion: incoming.schemaVersion || 7,
    isDemo: false,
    classes: Object.keys(classMap).map(function(k) { return classMap[k]; }),
    teachers: Object.keys(teacherMap).map(function(k) { return teacherMap[k]; }),
    students: Object.keys(studentMap).map(function(k) { return studentMap[k]; }),
    deletedNis: Object.keys(deletedSet),
    scenarios: mergedScenarios,
    subjectConfigs: mergedConfigs,
    subjectCps: mergedCps,
    settings: cleanSettings
  };
}

function writeClassesSheet_(ss, classes, students) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.CLASSES);
  sheet.clear();
  const headers = ['No', 'ID Kelas', 'Nama Kelas / Rombel', 'Tingkat / Fase', 'Wali Kelas', 'Jumlah Siswa'];
  const rows = [headers];
  classes.forEach(function(c, idx) {
    const count = students.filter(function(s) {
      return String(s.className || '').toLowerCase() === String(c.name || '').toLowerCase();
    }).length;
    rows.push([idx + 1, c.id || '-', c.name || '-', c.gradeLevel || '-', c.homeroomTeacher || '-', count]);
  });
  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  formatHeaderRow_(sheet, headers.length, '#0B1228');
  sheet.setFrozenRows(1);
}

function writeCpMasterSheet_(ss, state) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.CP_LIST);
  sheet.clear();

  const subjectCps = state.subjectCps || {};
  const teachers = state.teachers || [];
  const headers = ['No', 'Mata Pelajaran', 'Guru Pengampu', 'Kode CP', 'Elemen / Lingkup Materi', 'Deskripsi Capaian Pembelajaran (CP)'];
  const rows = [headers];

  let idx = 1;
  Object.keys(subjectCps).sort().forEach(function(subj) {
    const matchingTeachers = teachers.filter(function(t) { return (t.subjects || []).indexOf(subj) !== -1; });
    const teacherNames = matchingTeachers.length ? matchingTeachers.map(function(t) { return t.name; }).join(', ') : '-';
    const cpList = subjectCps[subj] || [];
    cpList.forEach(function(cp) {
      rows.push([
        idx++,
        subj,
        teacherNames,
        cp.code || '-',
        cp.element || '-',
        cp.description || '-'
      ]);
    });
  });

  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  formatHeaderRow_(sheet, headers.length, '#0B1228');
  sheet.setFrozenRows(1);
}

function writeMasterLegerSheet_(ss, state) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.MASTER_LEGER);
  sheet.clear();

  const students = state.students || [];
  const teachers = state.teachers || [];
  const configs = state.subjectConfigs || {};

  const subjSet = {};
  teachers.forEach(function(t) { (t.subjects || []).forEach(function(s) { subjSet[s] = true; }); });
  students.forEach(function(st) {
    if (st.scores) Object.keys(st.scores).forEach(function(s) { subjSet[s] = true; });
  });
  const subjects = Object.keys(subjSet).sort();

  const simBySubj = {};
  subjects.forEach(function(subj) {
    const cfg = configs[subj] || { kkm: 75, targetMin: 75, targetMax: 95, lowerBound: 75, rounding: 0, method: 'linear_minmax', constantDelta: 10 };
    simBySubj[subj] = simulateSubjectServer_(students, subj, cfg);
  });

  const headers = ['No', 'NIS', 'Nama Siswa', 'Kelas', 'JK'];
  subjects.forEach(function(subj) {
    headers.push(subj + ' (Asli)');
    headers.push(subj + ' (Katrol)');
  });
  headers.push('Rata-rata Asli', 'Rata-rata Katrol');

  const rows = [headers];
  students.forEach(function(st, idx) {
    const nisKey = String(st.nis).toLowerCase();
    const row = [idx + 1, st.nis, st.name, st.className, st.gender || '-'];
    let sumOrig = 0, countOrig = 0;
    let sumAdj = 0, countAdj = 0;

    subjects.forEach(function(subj) {
      const orig = (st.scores && st.scores[subj] !== undefined && st.scores[subj] !== null) ? Number(st.scores[subj]) : '';
      const adj = simBySubj[subj][nisKey] !== undefined && simBySubj[subj][nisKey] !== null ? simBySubj[subj][nisKey] : '';
      row.push(orig);
      row.push(adj);

      if (orig !== '' && !isNaN(orig)) { sumOrig += orig; countOrig++; }
      if (adj !== '' && !isNaN(adj)) { sumAdj += Number(adj); countAdj++; }
    });

    row.push(countOrig > 0 ? Number((sumOrig / countOrig).toFixed(2)) : '');
    row.push(countAdj > 0 ? Number((sumAdj / countAdj).toFixed(2)) : '');
    rows.push(row);
  });

  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  formatHeaderRow_(sheet, headers.length, '#0B1228');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(3);
}

function writeSubjectDetailSheet_(ss, state, subjectName, activeTeacherName) {
  const teachersForSubj = (state.teachers || []).filter(function(t) { return (t.subjects || []).indexOf(subjectName) !== -1; });
  const teacherDisplay = activeTeacherName || (teachersForSubj[0] ? teachersForSubj[0].name : '-');

  let rawTabName = 'Mapel_' + subjectName;
  if (teachersForSubj.length > 1 && activeTeacherName) {
    const shortTeacher = activeTeacherName.split(',')[0].trim().split(' ')[0];
    rawTabName = 'Mapel_' + subjectName + '_' + shortTeacher;
  }

  const tabName = sanitizeSheetName_(rawTabName);
  const sheet = getOrCreateSheet_(ss, tabName);
  sheet.clear();

  const students = state.students || [];
  const cfg = (state.subjectConfigs && state.subjectConfigs[subjectName]) || {
    kkm: 75, targetMin: 75, targetMax: 95, lowerBound: 75, rounding: 0, method: 'linear_minmax', constantDelta: 10
  };
  const cpList = (state.subjectCps && state.subjectCps[subjectName]) || [];
  const adjMap = simulateSubjectServer_(students, subjectName, cfg);

  sheet.getRange(1, 1, 1, 7).setValues([[
    'MATA PELAJARAN: ' + subjectName,
    'GURU: ' + teacherDisplay,
    'KKM: ' + cfg.kkm,
    'JUMLAH CP: ' + cpList.length + ' CP',
    'METODE KATROL: ' + (cfg.method === 'linear_minmax' ? 'Linear ' + cfg.targetMin + '-' + cfg.targetMax : 'Konstan +' + cfg.constantDelta),
    'BATAS BAWAH: ' + cfg.lowerBound,
    'UPDATE: ' + new Date().toLocaleString('id-ID')
  ]]);
  sheet.getRange(1, 1, 1, 7).setBackground('#EFF6FF').setFontWeight('bold').setFontSize(9);

  const headers = ['No', 'NIS', 'Nama Siswa', 'Kelas'];
  cpList.forEach(function(cp) {
    headers.push((cp.code || 'CP') + (cp.element ? ' (' + cp.element + ')' : ''));
  });
  headers.push('Nilai Asli', 'Nilai Katrol', 'Selisih', 'Sikap Spiritual', 'Sikap Sosial', 'Catatan Sikap', 'Status KKM', 'Deskripsi Capaian Rapor');

  const rows = [headers];

  students.forEach(function(st, idx) {
    const nisKey = String(st.nis).toLowerCase();
    const orig = (st.scores && st.scores[subjectName] !== undefined && st.scores[subjectName] !== null)
      ? Number(st.scores[subjectName]) : null;
    const adj = adjMap[nisKey] !== undefined ? adjMap[nisKey] : null;
    const diff = (orig !== null && adj !== null) ? Number((adj - orig).toFixed(cfg.rounding)) : '';
    const status = orig === null ? 'Belum Dinilai' : (adj >= cfg.kkm ? 'Tuntas' : 'Belum Tuntas');
    const att = (st.attitudes && st.attitudes[subjectName]) ? st.attitudes[subjectName] : { spiritual: 'B', social: 'B', note: '' };

    const row = [idx + 1, st.nis, st.name, st.className];
    const stCpMap = (st.cpScores && st.cpScores[subjectName]) || {};

    let bestCp = null, bestScore = -1;
    let lowCp = null, lowScore = 101;

    cpList.forEach(function(cp) {
      const val = (stCpMap[cp.id] !== undefined && stCpMap[cp.id] !== null && stCpMap[cp.id] !== '')
        ? Number(stCpMap[cp.id]) : null;
      row.push(val !== null ? val : '');
      if (val !== null && !isNaN(val)) {
        if (val > bestScore) { bestScore = val; bestCp = cp; }
        if (val < lowScore) { lowScore = val; lowCp = cp; }
      }
    });

    let narrative = '-';
    if (bestCp && cpList.length > 0) {
      const bestText = String(bestCp.description || bestCp.element || bestCp.code).replace(/\.$/, '');
      if (lowCp && lowCp.id !== bestCp.id && lowScore < cfg.kkm) {
        const lowText = String(lowCp.description || lowCp.element || lowCp.code).replace(/\.$/, '');
        narrative = 'Baik dalam ' + bestText + ', namun perlu bimbingan dalam ' + lowText + '.';
      } else {
        narrative = 'Sangat baik dalam ' + bestText + '.';
      }
    }

    row.push(orig !== null ? orig : '');
    row.push(adj !== null ? adj : '');
    row.push(diff);
    row.push(att.spiritual || 'B');
    row.push(att.social || 'B');
    row.push(att.note || '');
    row.push(status);
    row.push(narrative);
    rows.push(row);
  });

  sheet.getRange(3, 1, rows.length, headers.length).setValues(rows);
  const headerRange = sheet.getRange(3, 1, 1, headers.length);
  headerRange.setBackground('#1E3A8A').setFontColor('#FFFFFF').setFontWeight('bold');
  sheet.setFrozenRows(3);
  return tabName;
}

function writeTeachersSheet_(ss, teachers) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.TEACHERS);
  sheet.clear();
  const headers = ['No', 'ID Akun', 'Username / NIP', 'Nama Lengkap', 'Peran', 'Mata Pelajaran yang Diampu'];
  const rows = [headers];
  teachers.forEach(function(t, idx) {
    const isAdm = (t.role === 'admin');
    rows.push([
      idx + 1,
      t.id,
      t.nip || t.username,
      t.name,
      isAdm ? 'Admin Sekolah' : 'Guru Mapel',
      isAdm ? 'Administrasi Sekolah' : (t.subjects || []).join(', ')
    ]);
  });
  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  formatHeaderRow_(sheet, headers.length, '#0B1228');
  sheet.setFrozenRows(1);
}

function writeScenariosSheet_(ss, scenarios) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.SCENARIOS);
  sheet.clear();
  const headers = ['Tanggal', 'Mata Pelajaran', 'Guru', 'Nama Skenario', 'Metode', 'KKM', 'Rata-rata Asli', 'Rata-rata Katrol', 'Ketuntasan Katrol (%)'];
  const rows = [headers];
  scenarios.forEach(function(sc) {
    rows.push([
      sc.createdAt || '',
      sc.subject || '-',
      sc.teacherName || '-',
      sc.name || '-',
      sc.method === 'linear_minmax' ? 'Linear Min-Max' : 'Tambah Konstan',
      sc.kkm || 75,
      sc.avgBefore !== null ? Number(Number(sc.avgBefore).toFixed(2)) : '',
      sc.avgAfter !== null ? Number(Number(sc.avgAfter).toFixed(2)) : '',
      sc.passRateAfter !== null ? Number(Number(sc.passRateAfter).toFixed(1)) : ''
    ]);
  });
  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  formatHeaderRow_(sheet, headers.length, '#0B1228');
  sheet.setFrozenRows(1);
}

function simulateSubjectServer_(students, subjectName, cfg) {
  const origValues = [];
  students.forEach(function(st) {
    if (st.scores && st.scores[subjectName] !== undefined && st.scores[subjectName] !== null && !isNaN(Number(st.scores[subjectName]))) {
      origValues.push(Number(st.scores[subjectName]));
    }
  });

  const out = {};
  if (origValues.length === 0) return out;

  const minOrig = Math.min.apply(null, origValues);
  const maxOrig = Math.max.apply(null, origValues);
  const allEqual = (maxOrig === minOrig);
  const factor = Math.pow(10, Number(cfg.rounding || 0));

  students.forEach(function(st) {
    const nisKey = String(st.nis).toLowerCase();
    const raw = (st.scores && st.scores[subjectName] !== undefined && st.scores[subjectName] !== null)
      ? Number(st.scores[subjectName]) : null;
    if (raw === null || isNaN(raw)) {
      out[nisKey] = null;
      return;
    }

    let transformed;
    if (cfg.method === 'linear_minmax') {
      transformed = allEqual
        ? Number(cfg.targetMin)
        : Number(cfg.targetMin) + ((raw - minOrig) / (maxOrig - minOrig)) * (Number(cfg.targetMax) - Number(cfg.targetMin));
    } else {
      transformed = Math.min(100, Math.max(0, raw + Number(cfg.constantDelta || 0)));
    }

    if (Number(cfg.lowerBound) > transformed) transformed = Number(cfg.lowerBound);
    if (transformed > 100) transformed = 100;

    out[nisKey] = Math.round((transformed + Number.EPSILON) * factor) / factor;
  });

  return out;
}

function writeSystemDatabase_(ss, stateObj) {
  const sheet = getOrCreateSheet_(ss, CORE_SHEETS.RAW_DB);
  sheet.clear();
  const jsonStr = JSON.stringify(stateObj);
  const chunkSize = 45000;
  const rows = [['CHUNK_INDEX', 'JSON_PAYLOAD']];
  for (let i = 0; i < jsonStr.length; i += chunkSize) {
    rows.push([Math.floor(i / chunkSize), jsonStr.slice(i, i + chunkSize)]);
  }
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  if (!sheet.isSheetHidden()) {
    sheet.hideSheet();
  }
}

function readSystemDatabase_(ss) {
  const sheet = ss.getSheetByName(CORE_SHEETS.RAW_DB);
  if (!sheet) return null;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const values = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  const fullJson = values.map(function(r) { return r[0]; }).join('');
  return fullJson ? JSON.parse(fullJson) : null;
}

function getOrCreateSheet_(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function formatHeaderRow_(sheet, colCount, bgHex) {
  const range = sheet.getRange(1, 1, 1, colCount);
  range.setBackground(bgHex).setFontColor('#FFFFFF').setFontWeight('bold');
}

function sanitizeSheetName_(name) {
  return String(name || 'Sheet')
    .replace(/[\[\]\*\?\/\\:]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 45) || 'Mapel';
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}