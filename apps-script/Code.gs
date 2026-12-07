/**
 * Memo ⇄ Google Sheets — ponte entre a folha "Revisão Espaçada" e a app Memo.
 *
 * O que faz
 *  - pull: devolve as linhas da folha (pergunta, resposta, estado FSRS) ao Memo.
 *          Dá um ID a cada linha nova (coluna L) para o Memo as reconhecer sempre.
 *  - push: o Memo grava de volta as revisões: Última Revisão (E), Avaliação (F),
 *          Estabilidade (G), Dificuldade (H) e Histórico (K).
 *
 * kv: guarda numa folha à parte ("Memo (dados)") as definições, baralhos, cartões criados no Memo
 *     e estatísticas, para sincronizar entre dispositivos.
 *
 * Nunca escreve nas colunas I (Próxima Revisão) e J (Estado): são fórmulas da folha.
 * Se a folha tiver uma revisão MAIS RECENTE do que a do Memo, a folha ganha (não é sobrescrita).
 *
 * Instalação: ver README.md ("Sincronizar com o Google Sheets").
 */

const SHEET_NAME = 'Revisão Espaçada';
const C = { deck: 1, note: 2, q: 3, a: 4, last: 5, rating: 6, s: 7, d: 8, next: 9, state: 10, hist: 11, id: 12 };
const RATING = { 1: '1 - Errei', 2: '2 - Difícil', 3: '3 - Bom', 4: '4 - Fácil' };

/** Corre UMA vez no editor (▶ Executar): cria o token e mostra-o no registo de execução. */
function configurar() {
  const props = PropertiesService.getScriptProperties();
  let tok = props.getProperty('TOKEN');
  if (!tok) {
    tok = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('TOKEN', tok);
  }
  Logger.log('O teu token (cola-o no Memo, em Definições → Google Sheets):\n' + tok);
  ensureIdHeader_();
}

function doGet() { return out_({ ok: true, msg: 'Memo ⇄ Sheets ativo' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const req = JSON.parse(e.postData.contents);
    const tok = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!tok || req.token !== tok) return out_({ ok: false, error: 'Token inválido' });
    if (req.action === 'ping') return out_({ ok: true });
    if (req.action === 'pull') return out_(pull_());
    if (req.action === 'push') return out_(push_(req.items || []));
    if (req.action === 'kv') return out_(kv_(req));
    return out_({ ok: false, error: 'Ação desconhecida' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('Não encontro a folha "' + SHEET_NAME + '"');
  return sh;
}
function ensureIdHeader_() {
  const sh = sheet_();
  if (!sh.getRange(1, C.id).getValue()) sh.getRange(1, C.id).setValue('ID');
}
function tz_() { return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(); }
function iso_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  const s = String(v || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  const m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m2 ? m2[3] + '-' + ('0' + m2[2]).slice(-2) + '-' + ('0' + m2[1]).slice(-2) : '';
}
function num_(v) {
  if (typeof v === 'number') return v;
  const n = parseFloat(String(v || '').replace(',', '.'));
  return isNaN(n) ? null : n;
}

function pull_() {
  const sh = sheet_();
  ensureIdHeader_();
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, rows: [] };
  const rng = sh.getRange(2, 1, last - 1, C.id);
  const vals = rng.getValues();
  const rows = [];
  const newIds = [];
  vals.forEach((r, i) => {
    const q = String(r[C.q - 1] || '').trim(), a = String(r[C.a - 1] || '').trim();
    let id = String(r[C.id - 1] || '').trim();
    if (!id && (q || a)) { id = 'r' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); newIds.push([i, id]); }
    if (!id || !q || !a) return;
    rows.push({
      id: id, row: i + 2,
      deck: String(r[C.deck - 1] || '').trim(),
      note: String(r[C.note - 1] || '').trim(),
      q: q, a: a,
      last: iso_(r[C.last - 1]),
      rating: parseInt(String(r[C.rating - 1] || ''), 10) || 0,
      s: num_(r[C.s - 1]), d: num_(r[C.d - 1])
    });
  });
  newIds.forEach(p => sh.getRange(p[0] + 2, C.id).setValue(p[1]));
  return { ok: true, rows: rows };
}

function push_(items) {
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, written: 0, skipped: 0, missing: items.length };
  const ids = sh.getRange(2, C.id, last - 1, 1).getValues().map(r => String(r[0] || '').trim());
  const rowOf = {};
  ids.forEach((id, i) => { if (id) rowOf[id] = i + 2; });
  let written = 0, skipped = 0, missing = 0;
  const zone = tz_();
  items.forEach(it => {
    const r = rowOf[it.id];
    if (!r) { missing++; return; }
    const cur = iso_(sh.getRange(r, C.last).getValue());
    if (cur && it.last && cur > it.last) { skipped++; return; } // a folha tem uma revisão mais recente
    sh.getRange(r, C.last).setValue(Utilities.parseDate(it.last, zone, 'yyyy-MM-dd'));
    if (it.rating >= 1 && it.rating <= 4) sh.getRange(r, C.rating).setValue(RATING[it.rating]);
    sh.getRange(r, C.s).setValue(it.s);
    sh.getRange(r, C.d).setValue(it.d);
    if (it.hist && it.hist.length) {
      const old = String(sh.getRange(r, C.hist).getValue() || '').trim();
      const all = (old ? old.split(/,\s*/) : []).concat(it.hist);
      sh.getRange(r, C.hist).setValue(all.slice(-12).join(', '));
    }
    written++;
  });
  return { ok: true, written: written, skipped: skipped, missing: missing };
}

/* ---------- armazenamento chave→JSON para o resto dos dados do Memo ---------- */
const KV_SHEET = 'Memo (dados)';
const KV_PART = 40000; // limite de uma célula: 50 000 caracteres

function kvSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(KV_SHEET);
  if (!sh) {
    sh = ss.insertSheet(KV_SHEET);
    sh.getRange(1, 1, 1, 4).setValues([['chave', 'parte', 'ts', 'dados (não editar)']]);
    sh.getRange('A:D').setNumberFormat('@'); // texto simples: nada é convertido em número
    sh.setFrozenRows(1);
  }
  return sh;
}

/** req: { list?: true, get?: [chaves], set?: [{key, ts, data}], del?: [chaves] } */
function kv_(req) {
  const sh = kvSheet_();
  const last = sh.getLastRow();
  let rows = last > 1 ? sh.getRange(2, 1, last - 1, 4).getValues() : [];
  const touched = {};
  (req.set || []).forEach(it => { touched[it.key] = true; });
  (req.del || []).forEach(k => { touched[k] = true; });
  if (Object.keys(touched).length) {
    rows = rows.filter(r => !touched[r[0]]);
    (req.set || []).forEach(it => {
      const str = String(it.data || '');
      const n = Math.max(1, Math.ceil(str.length / KV_PART));
      for (let i = 0; i < n; i++) rows.push([it.key, String(i), String(it.ts), 'J' + str.slice(i * KV_PART, (i + 1) * KV_PART)]);
    });
    if (last > 1) sh.getRange(2, 1, last - 1, 4).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, 4).setNumberFormat('@').setValues(rows);
  }
  const out = { ok: true };
  if (req.list) {
    const seen = {};
    rows.forEach(r => { seen[r[0]] = Number(r[2]); });
    out.list = Object.keys(seen).map(k => ({ key: k, ts: seen[k] }));
  }
  if (req.get && req.get.length) {
    const want = {}; req.get.forEach(k => { want[k] = []; });
    rows.forEach(r => { if (want[r[0]]) want[r[0]].push(r); });
    out.got = {};
    Object.keys(want).forEach(k => {
      const parts = want[k].sort((a, b) => Number(a[1]) - Number(b[1]));
      if (parts.length) out.got[k] = { ts: Number(parts[0][2]), data: parts.map(r => String(r[3]).slice(1)).join('') };
    });
  }
  return out;
}
