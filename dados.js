/*
  dados.js - Guarda os contratos e busca os índices do Banco Central.
  Em local (mock bridge) usa o localStorage. Em produção, só o Supabase: todas as
  ferramentas do GitHub Pages dividem a mesma origem, e valores não podem ficar lá.
*/
const Dados = (function () {
  'use strict';
  const TABELA = 'amortizacao_contratos', LOCAL = 'amortizacao:local';
  let usuario = null;

  const comPrazo = p => Promise.race([p, new Promise((_, nao) => setTimeout(() => nao(new Error('tempo esgotado')), 12000))]);
  const confere = r => { if (r.error) throw r.error; return r.data; };
  const lerLocal = () => JSON.parse(localStorage.getItem(LOCAL) || '[]');

  async function listar() {
    if (CONFIG.MOCK_BRIDGE) return lerLocal();
    const c = getSupabaseClient();
    if (!c) throw new Error('SDK do Supabase indisponível');
    const { session } = confere(await comPrazo(c.auth.getSession()));
    if (!session) { location.href = CONFIG.PORTAL_URL; return new Promise(() => {}); }
    usuario = session.user.id;
    return confere(await comPrazo(c.from(TABELA).select('id,dados').eq('user_id', usuario).order('criado_em')));
  }
  async function gravar(r) {
    if (CONFIG.MOCK_BRIDGE) {
      const l = lerLocal(), i = l.findIndex(x => x.id === r.id);
      if (i < 0) l.push(r); else l[i] = r;
      localStorage.setItem(LOCAL, JSON.stringify(l));
      return;
    }
    confere(await comPrazo(getSupabaseClient().from(TABELA)
      .upsert({ id: r.id, user_id: usuario, dados: r.dados, atualizado_em: new Date().toISOString() })));
  }
  async function apagar(id) {
    if (CONFIG.MOCK_BRIDGE) { localStorage.setItem(LOCAL, JSON.stringify(lerLocal().filter(x => x.id !== id))); return; }
    confere(await comPrazo(getSupabaseClient().from(TABELA).delete().eq('id', id).eq('user_id', usuario)));
  }

  // ---------- documentos ----------
  // Bucket privado, em usuario/contrato/momento.nome. O nome vai em base64url porque o Storage recusa acentos.
  const BUCKET = 'amortizacao', memoria = new Map(); // memoria: só no teste local, some ao recarregar
  const DOCX = 'application/vnd.openxmlformats-officedocument.';
  const TIPOS_ARQUIVO = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', docx: DOCX + 'wordprocessingml.document', xlsx: DOCX + 'spreadsheetml.sheet' };
  const cifra = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decifra = s => { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); } catch { return s; } };
  const pasta = id => usuario + '/' + id, balde = () => getSupabaseClient().storage.from(BUCKET);
  async function documentos(id) {
    if (CONFIG.MOCK_BRIDGE) return (memoria.get(id) || []).map(x => ({ chave: x.chave, nome: x.arquivo.name, tamanho: x.arquivo.size }));
    const l = confere(await comPrazo(balde().list(pasta(id), { limit: 1000, sortBy: { column: 'name', order: 'asc' } })));
    return l.filter(x => x.id).map(x => ({ chave: x.name, nome: decifra(x.name.slice(x.name.indexOf('.') + 1)), tamanho: x.metadata?.size || 0 }));
  }
  async function anexar(id, arquivo) {
    const p = arquivo.name.lastIndexOf('.'), ext = arquivo.name.slice(p), nome = [...arquivo.name.slice(0, p)].slice(0, 100).join('') + ext, chave = Date.now() + '.' + cifra(nome);
    if (CONFIG.MOCK_BRIDGE) { memoria.set(id, [...(memoria.get(id) || []), { chave, arquivo }]); return; }
    confere(await balde().upload(pasta(id) + '/' + chave, arquivo, { upsert: false, contentType: TIPOS_ARQUIVO[ext.slice(1).toLowerCase()] }));
  }
  async function abrirDocumento(id, x) {
    if (CONFIG.MOCK_BRIDGE) return URL.createObjectURL(memoria.get(id).find(y => y.chave === x.chave).arquivo);
    const baixa = /\.(docx|xlsx)$/i.test(x.nome) ? { download: x.nome } : undefined;
    return confere(await comPrazo(balde().createSignedUrl(pasta(id) + '/' + x.chave, 60, baixa))).signedUrl;
  }
  async function apagarDocumentos(id, l) {
    if (CONFIG.MOCK_BRIDGE) { memoria.set(id, (memoria.get(id) || []).filter(y => !l.some(x => x.chave === y.chave))); return; }
    const r = confere(await comPrazo(balde().remove(l.map(x => pasta(id) + '/' + x.chave))));
    if (r.length !== l.length) throw new Error('nem todos os documentos foram apagados'); // sem permissão, o Storage responde vazio, e não erro
  }

  // Último valor conhecido, usado se o Banco Central não responder.
  const indices = { cdi: 13.65, tr: 2.07, ipca: 4.82, incc: 6.65, poupanca: 8.36, data: '30/12/2026', aoVivo: false };
  async function buscarIndices() {
    const serie = async (n, quantos) => {
      const r = await comPrazo(fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/${quantos}?formato=json`));
      if (!r.ok) throw new Error('Banco Central: ' + r.status);
      const v = (await r.json()).map(x => Number(x.valor));
      if (!v.length || !v.every(Number.isFinite)) throw new Error('Banco Central: resposta inesperada');
      return v;
    };
    const ano = v => (v.reduce((a, x) => a * (1 + x / 100), 1) - 1) * 100;
    const repete = v => ano(Array(12).fill(v[v.length - 1]));
    const pede = [['cdi', 4389, 1, v => v[0]], ['tr', 226, 1, repete], ['poupanca', 195, 1, repete], ['ipca', 433, 12, ano], ['incc', 192, 12, ano]];
    const r = await Promise.allSettled(pede.map(async ([nome, n, q, f]) => { indices[nome] = f(await serie(n, q)); }));
    indices.aoVivo = r[0].status === 'fulfilled';
    return indices;
  }

  // TR oficial por data de início, para corrigir cada mês já divulgado. Só datas vão ao Banco Central.
  indices.trDe = {}; let trDesde = Infinity;
  async function buscarTR(ano) {
    ano = Math.max(1991, ano); if (ano >= trDesde) return false;
    const fim = Math.min(trDesde - 1, new Date().getFullYear()), blocos = []; trDesde = ano;
    for (let a = ano; a <= fim; a += 9) blocos.push([a, Math.min(a + 8, fim)]); // a consulta aceita até 10 anos
    await Promise.all(blocos.map(async ([a, b]) => {
      const r = await comPrazo(fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.226/dados?formato=json&dataInicial=01/01/${a}&dataFinal=31/12/${b}`));
      if (!r.ok) throw new Error('Banco Central: ' + r.status);
      (await r.json()).forEach(x => { const v = Number(x.valor); if (Number.isFinite(v)) indices.trDe[x.data.split('/').reverse().join('-')] = v; });
    }));
    return true;
  }

  return { buscarTR, listar, gravar, apagar, documentos, anexar, abrirDocumento, apagarDocumentos, TIPOS_ARQUIVO, indices, buscarIndices };
})();
