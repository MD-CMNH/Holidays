/**
 * หลังบ้านของระบบงานบุคคล (HR) — วางไฟล์นี้ใน Apps Script ที่ผูกกับ Google Sheet
 *
 * ตั้งค่าครั้งแรก
 * 1. เปิด Google Sheet ที่ใช้เก็บข้อมูล > ส่วนขยาย > Apps Script แล้ววางโค้ดนี้แทนโค้ดเดิม
 * 2. ไม่ต้องตั้งรหัสที่นี่ เปิดแอปครั้งแรกจะมีหน้าให้ตั้งรหัสเข้าใช้งาน (เปลี่ยนรหัสภายหลังได้ในหน้าตั้งค่าของแอป)
 *    ระบบเก็บรหัสแบบเข้ารหัสทางเดียว (hash) ไว้ใน Script properties
 *    ถ้าลืมรหัส: ตั้งค่าโปรเจกต์ (รูปเฟือง) > Script properties > ลบ API_KEY_HASH แล้วเปิดแอปเพื่อตั้งรหัสใหม่
 *    (ไม่บังคับ) FOLDER_ID = ID ของโฟลเดอร์ Google Drive ที่จะเก็บไฟล์แนบ
 *                ถ้าไม่ใส่ ระบบจะสร้างโฟลเดอร์ "HR - ไฟล์แนบพนักงาน" ให้เอง
 * 3. Deploy > Manage deployments > แก้ไข deployment เดิม > Version: New version > Deploy
 *    (แก้ deployment เดิม ลิงก์ /exec จะเหมือนเดิม ไม่ต้องแก้ในแอป)
 *    Execute as: Me · Who has access: Anyone
 *
 * แต่ละตาราง (employees, leaves, docs, health, evals, trainings, attendance ฯลฯ)
 * จะถูกเก็บเป็นชีตชื่อเดียวกัน แถวแรกเป็นหัวคอลัมน์ ระบบเพิ่มชีตและคอลัมน์ใหม่ให้อัตโนมัติ
 * ไฟล์แนบเก็บใน Google Drive ของเจ้าของสคริปต์ และไม่ได้เปิดให้คนทั่วไปดู
 * แชร์โฟลเดอร์ให้ทีม HR เพื่อให้เปิดไฟล์จากแอปได้
 */

const TABLES = ['employees', 'leaves', 'sales', 'swaps', 'warnings', 'docs', 'health', 'evals', 'trainings', 'attendance', 'audit', 'settings'];

function doGet(e) {
  return respond(function () {
    if (e.parameter.action === 'status') return { ok: true, setup: !hasKey() };
    checkKey(e.parameter.key);
    const ss = SpreadsheetApp.getActive();
    const data = {};
    TABLES.forEach(function (t) {
      const sh = ss.getSheetByName(t);
      data[t] = sh ? readSheet(sh) : [];
    });
    return { ok: true, data: data };
  });
}

function doPost(e) {
  return respond(function () {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'setup') return setupKey(body.newKey);
    checkKey(body.key);
    if (body.action === 'setkey') return { ok: true, changed: storeKey(body.newKey) };
    if (body.action === 'bulk') return bulk(body.ops || []);
    if (body.action === 'upload') return upload(body);
    throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
  });
}

function respond(fn) {
  let out;
  try { out = fn(); } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function hashKey(key, salt) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + String(key), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(raw);
}

function hasKey() {
  const p = PropertiesService.getScriptProperties();
  return !!(p.getProperty('API_KEY_HASH') || p.getProperty('API_KEY'));
}

function storeKey(newKey) {
  newKey = String(newKey || '');
  if (newKey.length < 6) throw new Error('รหัสต้องยาวอย่างน้อย 6 ตัวอักษร');
  const p = PropertiesService.getScriptProperties();
  const salt = Utilities.getUuid();
  p.setProperties({ API_KEY_SALT: salt, API_KEY_HASH: hashKey(newKey, salt) });
  p.deleteProperty('API_KEY');
  return true;
}

// ตั้งรหัสครั้งแรกจากแอป ทำได้เฉพาะตอนที่ยังไม่มีรหัสเท่านั้น
function setupKey(newKey) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (hasKey()) throw new Error('ตั้งรหัสไปแล้ว ให้ล็อกอินด้วยรหัสเดิม');
    storeKey(newKey);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function checkKey(key) {
  const p = PropertiesService.getScriptProperties();
  const hash = p.getProperty('API_KEY_HASH'), plain = p.getProperty('API_KEY');
  if (!hash && !plain) throw new Error('SETUP: ยังไม่ได้ตั้งรหัสเข้าใช้งาน');
  const ok = hash ? hashKey(key, p.getProperty('API_KEY_SALT') || '') === hash : String(key || '') === plain;
  if (!ok) throw new Error('รหัสลับไม่ถูกต้อง');
}

/* ---------- sheets ---------- */
function readSheet(sh) {
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const head = values[0].map(String);
  const tz = Session.getScriptTimeZone();
  return values.slice(1).filter(function (r) { return r.some(function (v) { return v !== ''; }); }).map(function (r) {
    const o = {};
    head.forEach(function (h, i) {
      if (!h) return;
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      if (v !== '' && v !== null) o[h] = v;
    });
    return o;
  });
}

function sheetFor(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1).setValue('id');
    sh.setFrozenRows(1);
  }
  return sh;
}

function bulk(ops) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActive();
    const cache = {};
    function state(table) {
      if (TABLES.indexOf(table) < 0) throw new Error('ไม่รู้จักตาราง ' + table);
      if (!cache[table]) {
        const sh = sheetFor(ss, table);
        const lastCol = Math.max(sh.getLastColumn(), 1);
        const head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
        if (head.indexOf('id') < 0) { head.unshift('id'); sh.insertColumnBefore(1); sh.getRange(1, 1).setValue('id'); }
        const idCol = head.indexOf('id') + 1;
        const last = sh.getLastRow();
        const ids = last > 1 ? sh.getRange(2, idCol, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
        cache[table] = { sh: sh, head: head, ids: ids };
      }
      return cache[table];
    }
    ops.forEach(function (op) {
      const s = state(op.table);
      if (op.action === 'delete') {
        const i = s.ids.indexOf(String(op.id));
        if (i >= 0) { s.sh.deleteRow(i + 2); s.ids.splice(i, 1); }
        return;
      }
      const row = op.row || {};
      Object.keys(row).forEach(function (k) {
        if (s.head.indexOf(k) < 0) { s.head.push(k); s.sh.getRange(1, s.head.length).setValue(k); }
      });
      const vals = s.head.map(function (h) {
        const v = row[h];
        if (v === undefined || v === null) return '';
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      });
      let i = s.ids.indexOf(String(row.id));
      if (i < 0) { s.ids.push(String(row.id)); i = s.ids.length - 1; }
      const range = s.sh.getRange(i + 2, 1, 1, vals.length);
      range.setNumberFormat('@'); // keep dates and codes as plain text
      range.setValues([vals]);
    });
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- file upload ---------- */
function folder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder('HR - ไฟล์แนบพนักงาน');
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function upload(body) {
  const allowed = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
  if (!allowed.test(body.mime || '')) throw new Error('รับเฉพาะไฟล์รูปภาพหรือ PDF');
  const bytes = Utilities.base64Decode(body.data || '');
  if (bytes.length > 15 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 15 MB');
  const name = String(body.name || 'ไฟล์แนบ').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 150);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm');
  const file = folder().createFile(Utilities.newBlob(bytes, body.mime, stamp + ' ' + name));
  return { ok: true, url: file.getUrl(), id: file.getId() };
}
