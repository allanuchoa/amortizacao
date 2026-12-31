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

  return { listar, gravar, apagar, indices, buscarIndices };
})();
