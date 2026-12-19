/**
 * CASA CHURCH · Controle de Lugares
 * Backend gratuito usando Google Planilhas + Apps Script.
 *
 * COMO INSTALAR (resumo, detalhes no README):
 * 1. Crie uma Planilha Google na conta da igreja.
 * 2. Menu Extensões > Apps Script. Apague tudo e cole este arquivo.
 * 3. Selecione a função "setup" e clique em Executar (autorize a conta).
 * 4. Implantar > Nova implantação > tipo "App da Web"
 *      Executar como: Eu | Quem pode acessar: Qualquer pessoa
 * 5. Copie a URL que termina em /exec e cole no app.
 *
 * Os PINs ficam na aba "Config" da planilha. Troque antes de usar de verdade.
 *
 * PERMISSÕES
 *   Obreiro: só visualiza o mapa e o relatório.
 *   Líder:   abre o culto, marca lugares, edita o layout e encerra o culto.
 *
 * ATUALIZANDO UM SCRIPT JÁ PUBLICADO (mantém a mesma URL):
 *   Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar
 */

const ABA_CONFIG = 'Config';
const ABA_CULTOS = 'Cultos';
const ABA_LOG = 'Log';
const CAB_CULTOS = ['ID', 'Data', 'Hora', 'Título', 'Status', 'Presentes', 'Livres', 'Total', 'Lotação',
  'Ocupados (não editar)', 'Versão', 'Atualizado em', 'Atualizado por'];

/* ===================== INSTALAÇÃO ===================== */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());

  let cfg = ss.getSheetByName(ABA_CONFIG) || ss.insertSheet(ABA_CONFIG);
  if (cfg.getLastRow() === 0) {
    cfg.getRange('A:C').setNumberFormat('@');
    cfg.getRange(1, 1, 9, 3).setValues([
      ['Chave', 'Valor', 'Descrição'],
      ['igreja', 'Casa Church', 'Nome exibido no app'],
      ['fileiras', '14', 'Quantidade de fileiras (o líder também muda pelo app)'],
      ['lugares', '11', 'Lugares por fileira em CADA ala'],
      ['pinObreiro', '1234', 'PIN dos obreiros (marcam lugares). TROQUE!'],
      ['pinLider', '4321', 'PIN do líder (edita layout e encerra culto). TROQUE!'],
      ['layoutVersao', '1', 'Controle interno, não editar'],
      ['atualizacaoSeg', '3', 'De quantos em quantos segundos o app atualiza (2 a 30)'],
      ['layout', '', 'Lugares de cada fileira no Lado A e no Lado B. O líder edita pelo app']
    ]);
    cfg.getRange('A1:C1').setFontWeight('bold');
    cfg.setFrozenRows(1);
    cfg.autoResizeColumns(1, 3);
  }

  let cul = ss.getSheetByName(ABA_CULTOS) || ss.insertSheet(ABA_CULTOS);
  if (cul.getLastRow() === 0) {
    cul.getRange('A:C').setNumberFormat('@');
    cul.getRange('I:I').setNumberFormat('0.0%');
    cul.getRange('L:L').setNumberFormat('dd/MM/yyyy HH:mm:ss');
    cul.getRange(1, 1, 1, CAB_CULTOS.length).setValues([CAB_CULTOS]).setFontWeight('bold');
    cul.setFrozenRows(1);
  }

  let log = ss.getSheetByName(ABA_LOG) || ss.insertSheet(ABA_LOG);
  if (log.getLastRow() === 0) {
    log.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
    log.getRange(1, 1, 1, 5).setValues([['Quando', 'Culto', 'Lugar', 'Ação', 'Obreiro']]).setFontWeight('bold');
    log.setFrozenRows(1);
  }

  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 3) ss.deleteSheet(padrao);

  CacheService.getScriptCache().remove('cfg');
  Logger.log('Pronto! Agora vá em Implantar > Nova implantação > App da Web.');
}

/* ===================== ENTRADA HTTP ===================== */

function doGet(e) { return handle((e && e.parameter) || {}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (_) {}
  return handle(p);
}

function handle(p) {
  try {
    switch (p.action) {
      case 'ping':       return out({ ok: true, igreja: getLayout().igreja });
      case 'login':      return out(login(p));
      case 'layout':     return out({ ok: true, layout: getLayout() });
      case 'cultos':     return out(listCultos());
      case 'state':      return out(getState(String(p.culto || '')));
      case 'criarCulto': checarPin(p, true);  return out(criarCulto(p));
      case 'mark':       checarPin(p, true);  return out(mark(p));
      case 'saveLayout': checarPin(p, true);  return out(saveLayout(p));
      case 'encerrar':   checarPin(p, true);  return out(encerrar(p));
      default:           return out({ ok: false, error: 'Ação desconhecida.' });
    }
  } catch (err) {
    return out({ ok: false, error: err.message || String(err) });
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== CONFIG ===================== */

function planilha() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function aba(nome) {
  const sh = planilha().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Rode a função setup() uma vez.');
  return sh;
}

function getConfig() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('cfg');
  if (c) return JSON.parse(c);
  const sh = aba(ABA_CONFIG);
  const n = Math.max(sh.getLastRow() - 1, 1);
  const cfg = {};
  sh.getRange(2, 1, n, 2).getValues().forEach(function (r) {
    if (r[0] !== '') cfg[String(r[0]).trim()] = String(r[1]).trim();
  });
  cache.put('cfg', JSON.stringify(cfg), 60);
  return cfg;
}

function setConfig(chave, valor) {
  const sh = aba(ABA_CONFIG);
  const f = sh.getRange('A:A').createTextFinder(chave).matchEntireCell(true).findNext();
  if (f) sh.getRange(f.getRow(), 2).setValue(String(valor));
  else sh.appendRow([chave, String(valor), '']);
  CacheService.getScriptCache().remove('cfg');
}

function inteiro(v, min, max, padrao) {
  const n = parseInt(v, 10);
  return isNaN(n) ? padrao : Math.min(max, Math.max(min, n));
}

function limpaLado(arr) {
  arr = (Array.isArray(arr) ? arr : []).slice(0, 60).map(function (v) { return inteiro(v, 0, 30, 0); });
  while (arr.length && arr[arr.length - 1] === 0) arr.pop();
  return arr;
}

function repete(n, v) { const a = []; for (let i = 0; i < n; i++) a.push(v); return a; }

/*
 * Layout: A e B são listas com a quantidade de lugares de cada fileira.
 * Ex.: A = [11, 11, 0, 11] -> F3 não existe no Lado A.
 */
function getLayout() {
  const c = getConfig();
  let A = null, B = null;
  try { const j = JSON.parse(c.layout || ''); A = j.A; B = j.B; } catch (_) {}
  const f = inteiro(c.fileiras, 1, 60, 14), l = inteiro(c.lugares, 0, 30, 11);
  if (!Array.isArray(A)) A = repete(f, l);
  if (!Array.isArray(B)) B = repete(f, l);
  return {
    igreja: c.igreja || 'Casa Church',
    A: limpaLado(A),
    B: limpaLado(B),
    versao: inteiro(c.layoutVersao, 0, 1e9, 1),
    intervalo: inteiro(c.atualizacaoSeg, 2, 30, 3)
  };
}

/* ===================== LOGIN ===================== */

function papelDoPin(pin) {
  const c = getConfig();
  pin = String(pin || '');
  if (pin && pin === c.pinLider) return 'lider';
  if (pin && pin === c.pinObreiro) return 'obreiro';
  return null;
}

function login(p) {
  const papel = papelDoPin(p.pin);
  if (!papel) throw new Error('PIN incorreto.');
  return { ok: true, role: papel, layout: getLayout() };
}

function checarPin(p, precisaLider) {
  const papel = papelDoPin(p.pin);
  if (!papel) throw new Error('PIN inválido. Saia e entre de novo.');
  if (precisaLider && papel !== 'lider') throw new Error('Só o líder pode fazer isso.');
}

/* ===================== CULTOS ===================== */

function linhaDoCulto(sh, id) {
  if (!id || sh.getLastRow() < 2) return 0;
  const f = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function fmtData(v) {
  return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(v);
}
function fmtHora(v) {
  return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm') : String(v);
}

function lerCulto(sh, linha) {
  const v = sh.getRange(linha, 1, 1, CAB_CULTOS.length).getValues()[0];
  let occ = [];
  try { occ = JSON.parse(v[9] || '[]').map(normaliza); } catch (_) {}
  return {
    id: String(v[0]), data: fmtData(v[1]), hora: fmtHora(v[2]), titulo: String(v[3]),
    status: String(v[4] || 'Ao vivo'), occ: occ, versao: Number(v[10]) || 0
  };
}

// Converte marcações da versão antiga (Ala Oeste/Leste) para Lado A/B
function normaliza(id) { return String(id).replace(/^O-/, 'A-').replace(/^L-/, 'B-'); }

function dentro(id, L) {
  const p = String(id).split('-');
  const lado = L[p[0]];
  const r = Number(p[1]), s = Number(p[2]);
  return !!lado && r >= 1 && r <= lado.length && s >= 1 && s <= lado[r - 1];
}

function soma(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

function numeros(occ, L) {
  const presentes = occ.filter(function (s) { return dentro(s, L); }).length;
  const total = soma(L.A) + soma(L.B);
  return { presentes: presentes, total: total, pct: total ? presentes / total : 0 };
}

function gravarCulto(sh, linha, c, quem, quando) {
  const n = numeros(c.occ, getLayout());
  sh.getRange(linha, 5, 1, 9).setValues([[
    c.status, n.presentes, n.total - n.presentes, n.total, n.pct,
    JSON.stringify(c.occ), c.versao, quando, quem
  ]]);
  CacheService.getScriptCache().put('st_' + c.id, JSON.stringify(c), 21600);
}

function estado(c) {
  return {
    ok: true,
    culto: { id: c.id, data: c.data, hora: c.hora, titulo: c.titulo, status: c.status },
    occ: c.occ, versao: c.versao, layout: getLayout()
  };
}

function getState(id) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('st_' + id);
  if (hit) return estado(JSON.parse(hit));
  const sh = aba(ABA_CULTOS);
  const linha = linhaDoCulto(sh, id);
  if (!linha) throw new Error('Culto não encontrado.');
  const c = lerCulto(sh, linha);
  cache.put('st_' + id, JSON.stringify(c), 21600);
  return estado(c);
}

function listCultos() {
  const sh = aba(ABA_CULTOS);
  if (sh.getLastRow() < 2) return { ok: true, cultos: [] };
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues();
  const lista = vals.filter(function (v) { return v[0] !== ''; }).map(function (v) {
    return {
      id: String(v[0]), data: fmtData(v[1]), hora: fmtHora(v[2]), titulo: String(v[3]),
      status: String(v[4]), presentes: Number(v[5]) || 0, total: Number(v[7]) || 0
    };
  });
  lista.sort(function (a, b) { return a.id < b.id ? 1 : -1; });
  return { ok: true, cultos: lista.slice(0, 20) };
}

function criarCulto(p) {
  const data = String(p.data || ''), hora = String(p.hora || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) throw new Error('Data ou horário inválido.');
  const titulo = String(p.titulo || 'Culto').slice(0, 60);
  const id = data + '_' + hora.replace(':', '');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = aba(ABA_CULTOS);
    const linha = linhaDoCulto(sh, id);
    if (linha) return estado(lerCulto(sh, linha)); // já existe: entra no mesmo culto
    const L = getLayout();
    const total = soma(L.A) + soma(L.B);
    sh.appendRow([id, data, hora, titulo, 'Ao vivo', 0, total, total, 0, '[]', 1, new Date(), String(p.nome || '')]);
    const c = { id: id, data: data, hora: hora, titulo: titulo, status: 'Ao vivo', occ: [], versao: 1 };
    CacheService.getScriptCache().put('st_' + id, JSON.stringify(c), 21600);
    return estado(c);
  } finally {
    lock.releaseLock();
  }
}

function nomeDoLugar(s) {
  const p = s.split('-');
  return 'Lado ' + p[0] + ' F' + p[1] + ' lugar ' + p[2];
}

function mark(p) {
  const ops = Array.isArray(p.ops) ? p.ops.slice(0, 800) : [];
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = aba(ABA_CULTOS);
    const linha = linhaDoCulto(sh, String(p.culto || ''));
    if (!linha) throw new Error('Culto não encontrado.');
    const c = lerCulto(sh, linha);
    if (c.status === 'Encerrado') throw new Error('Este culto já foi encerrado.');
    const set = {};
    c.occ.forEach(function (s) { set[s] = true; });
    const agora = new Date();
    const quem = String(p.nome || '').slice(0, 40);
    const log = [];
    ops.forEach(function (o) {
      const s = normaliza(o.s || '');
      if (!/^[AB]-\d{1,2}-\d{1,2}$/.test(s)) return;
      if (o.v && !set[s]) { set[s] = true; log.push([agora, c.id, nomeDoLugar(s), 'Ocupou', quem]); }
      else if (!o.v && set[s]) { delete set[s]; log.push([agora, c.id, nomeDoLugar(s), 'Liberou', quem]); }
    });
    if (log.length) {
      c.occ = Object.keys(set);
      c.versao++;
      gravarCulto(sh, linha, c, quem, agora);
      const lg = aba(ABA_LOG);
      lg.getRange(lg.getLastRow() + 1, 1, log.length, 5).setValues(log);
    }
    return estado(c);
  } finally {
    lock.releaseLock();
  }
}

function encerrar(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = aba(ABA_CULTOS);
    const linha = linhaDoCulto(sh, String(p.culto || ''));
    if (!linha) throw new Error('Culto não encontrado.');
    const c = lerCulto(sh, linha);
    c.status = p.reabrir ? 'Ao vivo' : 'Encerrado';
    c.versao++;
    gravarCulto(sh, linha, c, String(p.nome || ''), new Date());
    return estado(c);
  } finally {
    lock.releaseLock();
  }
}

/* ===================== LAYOUT ===================== */

function saveLayout(p) {
  const A = limpaLado(p.A), B = limpaLado(p.B);
  if (!A.length && !B.length) throw new Error('O layout precisa ter pelo menos uma fileira.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const atual = getLayout();
    setConfig('layout', JSON.stringify({ A: A, B: B }));
    setConfig('fileiras', Math.max(A.length, B.length));
    setConfig('layoutVersao', atual.versao + 1);
    return { ok: true, layout: getLayout() };
  } finally {
    lock.releaseLock();
  }
}
