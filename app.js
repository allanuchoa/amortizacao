/*
  app.js - Tela. A conta fica em modelo.js; o armazenamento e os índices, em dados.js.
  "rascunho" guarda os campos como texto, do jeito que foram digitados. Só "Salvar" grava.
  "feitas" já foram pagas e mudam o saldo; "planos" são simulação e só aparecem ao lado.
*/
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const N = Modelo.lerNumero, IX = Dados.indices;
  const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = v => real.format(Math.abs(v) < 0.005 ? 0 : v);
  const num = (v, c = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
  const pct = v => num(v, 2) + '%';
  const texto = v => num(v, 2);
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesAno = m => MES[m % 12] + '/' + Math.floor(m / 12);
  const deMes = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? +s.slice(0, 4) * 12 + +s.slice(5) - 1 : null;
  const paraMes = m => Math.floor(m / 12) + '-' + String(m % 12 + 1).padStart(2, '0');
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dataBR = s => s.split('-').reverse().join('/');
  const cria = (tag, classe, conteudo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (conteudo != null) e.textContent = conteudo; return e; };
  const TIPOS = { imovel: 'Imobiliário', veiculo: 'Veículo', cdc: 'CDC ou empréstimo', consorcio: 'Consórcio', consorcioVeiculo: 'Consórcio de veículo', outro: 'Outro' };

  // ---------- estado ----------
  const CAMPOS = ['apelido', 'tipo', 'valor', 'total', 'contratado', 'inicio', 'carencia', 'taxa', 'diaAtual', 'taxaTipo', 'parcela', 'parcelaC', 'adm', 'base', 'fundo', 'segC', 'seguro', 'tarifa', 'seguroMes', 'avaliacao', 'indice', 'indicePct',
    'reajusteEm', 'contemplacao', 'exSaldo', 'exEm', 'exRestam', 'quitacao', 'cet', 'modo'];
  const VAZIO = { situacao: 'andamento', sistema: 'sac', apelido: '', tipo: 'imovel', valor: '', total: '', contratado: '', inicio: '', carencia: 'somada', taxa: '', taxaTipo: 'ano', parcela: '', parcelaC: '',
    adm: '', base: 'ano', fundo: '', segC: '', seguro: '', tarifa: '', seguroMes: '', avaliacao: '', diaAtual: '', indice: 'tr', indicePct: '', reajusteEm: '13', contemplacao: '', exSaldo: '', exEm: '', exRestam: '', quitacao: '', cet: '0,95', modo: 'prazo',
    custos: [], feitas: [], planos: [], seguros: {}, correcoes: {} };
  const COMO = ['somado', 'descontado', 'parte'];
  const FREQ = ['uma', 'mes', 'ano', 'bienal'];
  function limpa(d) { // só chaves conhecidas, com o tipo certo
    const r = {}, modo = x => x.modo === 'parcela' ? 'parcela' : 'prazo', origem = x => x.origem === 'carta' ? 'carta' : 'proprio';
    const lista = (v, f) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object').map(f);
    const mapa = v => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([m, x]) => deMes(m) != null && typeof x === 'string'));
    for (const k in VAZIO) r[k] = d && typeof d[k] === 'string' ? d[k] : VAZIO[k];
    if (!r.apelido && typeof d?.nome === 'string') r.apelido = d.nome; // até a 0.2.0: "nome", e mês e dia separados
    const mes = deMes(r.inicio); if (mes != null) r.inicio += '-' + String(Math.min(N(d.dia) || 10, Modelo.ultimoDia(Math.floor(mes / 12), mes % 12 + 1))).padStart(2, '0');
    r.custos = lista(d?.custos, x => ({ nome: String(x.nome ?? ''), valor: String(x.valor ?? ''), como: COMO.includes(x.como) ? x.como : 'somado' }));
    r.feitas = lista(d?.feitas, x => ({ data: String(x.data ?? ''), valor: String(x.valor ?? ''), modo: modo(x), origem: origem(x) }));
    r.planos = lista(d?.planos, x => ({ valor: String(x.valor ?? ''), freq: FREQ.includes(x.freq) ? x.freq : 'uma', ini: String(x.ini ?? ''), fim: String(x.fim ?? ''), modo: modo(x), origem: origem(x), pula: (Array.isArray(x.pula) ? x.pula : []).filter(m => deMes(m) != null) }));
    r.seguros = mapa(d?.seguros); r.correcoes = mapa(d?.correcoes);
    if (!TIPOS[r.tipo]) r.tipo = 'outro';
    return r;
  }
  let contratos = [], exemplo = false, aberto = null, rascunho = null, original = null, S = null, aba = 'geral';
  const pendentes = new Map(); // rascunhos não salvos, por contrato, enquanto a página estiver aberta
  const rende = { pct: '100', cdi: '', isento: false }; // cdi vazio = o do Banco Central
  try { const r = JSON.parse(localStorage.getItem('amortizacao:rende') || '{}'); for (const k in rende) if (typeof r[k] === typeof rende[k]) rende[k] = r[k]; } catch { /* preferência perdida, usa o padrão */ }
  const premissas = () => ({ cdi: (rende.cdi ? N(rende.cdi, true) : IX.cdi) || 0, pct: N(rende.pct, true) || 0, isento: rende.isento });
  const lembrarRende = () => { try { localStorage.setItem('amortizacao:rende', JSON.stringify(rende)); } catch { /* segue sem lembrar */ } };
  const mudou = () => !!rascunho && JSON.stringify(rascunho) !== original;
  const ehSim = d => d.situacao === 'simulacao', ehCons = d => d.tipo.startsWith('consorcio');
  const data = s => /^(19[89]|2\d\d)\d-/.test(s) ? { mes: deMes(s.slice(0, 7)), dia: +s.slice(8) } : { mes: null, dia: 10 };

  const diaDe = d => { const x = N(d.diaAtual); return x >= 1 && x <= 31 ? x : data(d.inicio).dia; };
  // Mês da parcela -> TR oficial do período que termina nela. Sem o dado, vale a projeção.
  function trOficial(d, de) {
    const r = {}, ini = data(d.inicio), h = deMes(hoje().slice(0, 7));
    for (let m = de; m <= h + 1; m++) {
      const a = m - 1, dia = Math.min(m === ini.mes ? ini.dia : diaDe(d), Modelo.ultimoDia(Math.floor(a / 12), a % 12 + 1)), v = IX.trDe[paraMes(a) + '-' + String(dia).padStart(2, '0')];
      if (v != null) r[m] = v;
    }
    return r;
  }
  const comecoTR = d => d.indice !== 'tr' || ehSim(d) ? null : data(d.contratado).mes ?? data(d.inicio).mes ?? data(d.exEm).mes;
  function buscarTR(l) {
    const m = l.map(comecoTR).filter(x => x != null); if (!m.length) return;
    Dados.buscarTR(Math.floor((Math.min(...m) - 1) / 12)).then(novo => { if (novo) { if (rascunho) pedir(); else desenharLista(); } }).catch(e => console.warn('TR oficial:', e.message));
  }

  function exemplos() {
    const h = hoje(), m = +h.slice(0, 4) * 12 + +h.slice(5, 7) - 1, em = (n, dia) => paraMes(m - n) + '-' + dia;
    return [
      { nome: 'Apartamento', tipo: 'imovel', sistema: 'sac', valor: '320.000,00', total: '360', inicio: paraMes(m - 61), taxa: '9,5', seguro: '115,00', indice: 'tr', indicePct: texto(IX.tr),
        feitas: [{ data: em(38, '20'), valor: '15.000,00' }, { data: em(14, '12'), valor: '22.000,00' }], planos: [{ valor: '1.000,00', freq: 'mes', ini: paraMes(m + 1) }] },
      { nome: 'Carro', tipo: 'veiculo', sistema: 'price', valor: '62.000,00', total: '48', inicio: paraMes(m - 13), taxa: '1,69', taxaTipo: 'mes', indice: 'nenhum', custos: [{ nome: 'IOF', valor: '1.180,00' }, { nome: 'Tarifa de cadastro', valor: '900,00' }], feitas: [{ data: em(5, '15'), valor: '6.000,00' }] },
      { nome: 'CDC do equipamento', tipo: 'cdc', sistema: 'price', valor: '42.000,00', total: '60', contratado: em(27, '10'), carencia: 'paga', inicio: paraMes(m - 23), taxa: '1,6', taxaTipo: 'mes', custos: [{ nome: 'Seguro exigido pelo banco', valor: '1.500,00', como: 'descontado' }], indice: 'nenhum', feitas: [{ data: em(9, '18'), valor: '3.500,00', modo: 'parcela' }] },
      { nome: 'Consórcio', tipo: 'consorcio', valor: '150.000,00', total: '180', inicio: paraMes(m - 30), adm: '1,2', fundo: '0,2', segC: '0,3', indice: 'incc', indicePct: texto(IX.incc), contemplacao: paraMes(m - 8),
        feitas: [{ data: em(8, '15'), valor: '35.000,00' }, { data: em(8, '15'), valor: '20.000,00', origem: 'carta' }] }
    ].map((d, i) => ({ id: 'exemplo-' + i, dados: limpa(d) }));
  }

  // ---------- texto digitado -> contrato para o modelo ----------
  const valorDe = x => { const v = N(x.valor); return v > 0 ? v : null; };
  function erroFeita(d, x) {
    if (!x.data) return 'Informe a data.';
    if (x.data > hoje()) return 'A data ainda não chegou. Use a simulação.';
    const i = data(d.inicio);
    if (i.mes != null && (d.contratado && !ehCons(d) ? x.data < d.contratado : Modelo.mesVencido(x.data, diaDe(d)) < i.mes - 1)) return 'Data anterior ao contrato.';
    return valorDe(x) ? '' : 'Informe o valor.';
  }
  function erroPlano(x) {
    const ini = deMes(x.ini), fim = deMes(x.fim);
    return !valorDe(x) ? 'Informe o valor.' : ini == null ? 'Informe o mês.' : x.freq !== 'uma' && x.fim && (fim == null || fim < ini) ? 'O fim vem antes do início.' : '';
  }
  const paraPlano = x => ({ valor: valorDe(x), freq: x.freq, ini: deMes(x.ini), fim: x.fim && x.freq !== 'uma' ? deMes(x.fim) : null, prazo: x.modo === 'prazo', embutido: x.origem === 'carta', pula: x.pula.map(deMes) });
  function ler(d) {
    const erros = {}, falta = [], sim = ehSim(d), cons = ehCons(d), ini = data(d.inicio);
    const v = (id, min, max) => {
      const x = N(d[id], $(id).dataset.m === 'pct');
      if (x === null) return null;
      if (!(x >= min && x <= max)) { erros[id] = `use de ${num(min, 0)} a ${num(max, 0)}`; return null; }
      return x;
    };
    const mapa = (o, p) => Object.fromEntries(Object.entries(o).map(([m, x]) => [deMes(m), N(x, p)]).filter(([, x]) => x >= (p ? -50 : 0)));
    const c = { tipo: cons ? 'consorcio' : d.tipo, situacao: d.situacao, sistema: d.sistema, taxaTipo: d.taxaTipo, valor: v('valor', 1, 1e9), total: v('total', 1, 600), inicio: ini.mes, dia: v('diaAtual', 1, 31) || ini.dia, diaInicio: ini.dia, contratado: cons || data(d.contratado).mes == null ? null : d.contratado, carencia: d.carencia,
      custos: cons ? [] : d.custos.filter(valorDe).map(x => ({ valor: valorDe(x), como: x.como })),
      taxa: cons ? null : v('taxa', 0, d.taxaTipo === 'mes' ? 30 : 800), parcela: cons ? v('parcelaC', 1, 1e9) : v('parcela', 1, 1e9), seguro: cons ? 0 : v('seguro', 0, 1e6) || 0, tarifa: cons ? 0 : v('tarifa', 0, 1e6) || 0, avaliacao: d.tipo === 'imovel' ? v('avaliacao', 0, 1e10) : null, seguroMes: deMes(d.seguroMes), seguroEm: cons ? {} : mapa(d.seguros),
      indicePct: d.indice === 'nenhum' ? 0 : v('indicePct', -50, 50) || 0, corrEm: { ...(comecoTR(d) == null ? {} : trOficial(d, comecoTR(d))), ...mapa(d.correcoes, true) }, extrato: null,
      feitas: sim ? [] : d.feitas.filter(x => !erroFeita(d, x)).map(x => ({ data: x.data, valor: valorDe(x), prazo: x.modo === 'prazo', embutido: cons && x.origem === 'carta' })),
      planos: d.planos.filter(x => !erroPlano(x)).map(x => ({ ...paraPlano(x), embutido: cons && x.origem === 'carta' })) };
    if (cons) c.consorcio = { adm: v('adm', 0, 100), fundo: v('fundo', 0, 100), seguro: v('segC', 0, 100), base: d.base, reajusteEm: v('reajusteEm', 1, 600) || 13, contemplacao: deMes(d.contemplacao) };
    if (!sim) {
      const saldo = v('exSaldo', 0, 1e10), restam = v('exRestam', 1, 600);
      if (saldo != null || restam != null || d.exEm) {
        if (d.exEm > hoje()) erros.exEm = 'a data ainda não chegou';
        else if (saldo != null && d.exEm) c.extrato = { saldo, restam, em: d.exEm };
        else falta.push(saldo == null ? 'o saldo do extrato' : 'a data do extrato');
      }
    }
    // Sem o valor financiado, a conta pode começar do extrato.
    const peloExtrato = !cons && c.valor == null && c.extrato;
    if (peloExtrato) { if (c.extrato.restam == null && !erros.exRestam) falta.push('as parcelas restantes do extrato'); }
    else {
      if (c.valor == null && !erros.valor) falta.push(cons ? 'o crédito' : 'o valor contratado');
      if (c.total == null && !erros.total) falta.push('a quantidade de parcelas');
      if (c.inicio == null) falta.push('a data da 1ª parcela');
      else if (c.contratado > d.inicio) erros.contratado = 'depois da 1ª parcela';
      if (c.extrato && c.inicio != null && Modelo.mesVencido(c.extrato.em, c.dia) < c.inicio - 1 - Modelo.carencia(c).pagar) erros.exEm = 'data anterior ao contrato';
    }
    if (cons ? c.consorcio.adm == null && c.parcela == null && !erros.adm && !erros.parcelaC : c.taxa == null && c.parcela == null && !erros.taxa && !erros.parcela) falta.push(cons ? 'a taxa de administração ou a parcela' : 'o valor da parcela ou a taxa de juros');
    return { c, erros, falta };
  }
  function analisar(d) {
    const m = ler(d);
    if (m.falta.length || Object.keys(m.erros).length) return { m };
    const s = Modelo.montar(m.c, hoje());
    return !s || s.impossivel ? { m, impossivel: true } : { m, s };
  }

  // ---------- campos com formato ----------
  // Dinheiro ganha os pontos enquanto se digita e os centavos ao sair. Letra não entra.
  const agrupa = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function formata(el, ev) {
    const m = el.dataset.m, tipo = ev.inputType, menos = el.dataset.neg && /^\s*[-−]/.test(el.value) ? '-' : ''; let v = el.value, direita = v.length - el.selectionStart;
    if (tipo?.startsWith('insert') && v[el.selectionStart - 1] === '.' && m !== 'inteiro') v = v.slice(0, el.selectionStart - 1) + ',' + v.slice(el.selectionStart); // ponto do teclado numérico
    else if (tipo === 'insertFromPaste' || (tipo === 'insertText' && ev.data?.length > 1) || (!tipo && /\./.test(v))) { const x = N(v, m === 'pct'); if (x >= 0 || menos && x < 0) v = m === 'dinheiro' ? texto(x) : String(x).replace('.', ','); }
    else if (tipo === 'deleteContentBackward' && m === 'dinheiro' && v.replace(/\D/g, '') === (el.antes || '').replace(/\D/g, '') && !(el.antes || '').includes(',', v.length - direita)) v = v.slice(0, Math.max(0, v.length - direita - 1)) + v.slice(v.length - direita); // apagou só o ponto
    v = v.replace(m === 'inteiro' ? /\D/g : /[^\d,]/g, '');
    let [int, ...dec] = v.split(','); const tem = dec.length > 0; dec = dec.join('');
    int = int.replace(/^0+(?=\d)/, '').slice(0, m === 'dinheiro' ? 10 : 3);
    if (m === 'dinheiro') int = agrupa(int);
    v = menos + int + (tem ? (int ? '' : '0') + ',' + dec.slice(0, m === 'pct' ? 4 : 2) : '');
    if (v !== el.value) { el.value = v; if (document.activeElement === el) { const p = Math.max(0, v.length - direita); el.setSelectionRange(p, p); } }
    el.antes = v;
  }
  document.addEventListener('input', ev => { if (ev.target.dataset?.m) formata(ev.target, ev); }, true);
  document.addEventListener('focusin', ev => { if (ev.target.dataset?.m) { ev.target.antes = ev.target.value; } });
  document.addEventListener('focusout', ev => {
    const e = ev.target; if (e.dataset?.m !== 'dinheiro' || !e.value || e.readOnly) return;
    const v = texto(N(e.value)); if (v !== e.value) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
  });

  // Taxas ao mês: a do contrato, como digitada, e a efetiva, com taxas, seguros e correção.
  function taxas(d, s) {
    if (s.consorcio) return {};
    const x = N(d.taxa, true);
    return { contratada: x >= 0 && x != null ? Modelo.taxaMes(x, d.taxaTipo) : s.i, digitada: x != null, efetiva: Modelo.cet(s, s.original) };
  }

  // ---------- lista ----------
  const item = (rotulo, valor, novo) => { const d = cria('div'); d.append(cria('dt', '', rotulo), cria('dd', '', valor)); if (novo !== undefined) d.append(cria('dd', 'novo', novo || '')); return d; };
  function cartao(r) {
    const d = r.dados, { s } = analisar(d), a = cria('a', 'card contrato'), nome = cria('div', 'nome');
    a.href = '#/c/' + encodeURIComponent(r.id);
    nome.append(cria('b', '', d.apelido || TIPOS[d.tipo]), cria('span', 'dica', TIPOS[d.tipo])); a.append(nome);
    if (!s) a.append(cria('p', 'dica', 'Dados incompletos. Abra para terminar.'));
    else {
      const f = Modelo.restante(s.atual, s.kHoje), t = cria('div', 'trilho'), i = cria('i');
      const tx = taxas(d, s);
      a.append(cria('p', 'numero menor', s.quitado ? 'Quitado' : brl(s.saldo)));
      if (!s.quitado) a.append(cria('p', 'dica', `${plural(f.meses, 'parcela', 'parcelas')}, até ${mesAno(s.base + s.atual.meses)}. Próxima: ${brl(f.proxima)}`));
      if (tx.contratada != null) a.append(cria('p', 'dica', `Taxa ao mês: ${pct(tx.contratada * 100)} contratada` + (tx.efetiva != null ? `, ${pct(tx.efetiva * 100)} efetiva` : '')));
      if (s.atual.extra) a.append(cria('p', 'dica', `Já amortizado: ${brl(s.atual.extra)}`));
      i.style.transform = `scaleX(${s.atual.meses ? s.kHoje / s.atual.meses : 0})`; t.append(i); if (!ehSim(d)) a.append(t);
    }
    if (pendentes.has(r.id)) a.append(cria('p', 'dica alerta', 'Há alterações não salvas'));
    return { el: a, s, d };
  }
  function desenharLista(estado) {
    if (estado) desenharLista.estado = estado;
    const e = desenharLista.estado, cheio = e === 'pronto' && contratos.length > 0;
    $('e-carregando').hidden = e !== 'carregando'; $('e-erro').hidden = e !== 'erro';
    $('e-vazio').hidden = !(e === 'pronto' && !contratos.length); $('e-lista').hidden = $('acoes-lista').hidden = !cheio;
    $('faixa-exemplo').hidden = !(exemplo && cheio);
    if (!cheio) return;
    const sims = contratos.filter(r => ehSim(r.dados)).map(cartao);
    $('simulacoes').replaceChildren(...sims.map(x => x.el)); $('t-simulacoes').hidden = !sims.length;
    desenharInicio();
  }

  // ---------- início ----------
  // Cor segue o contrato, pela ordem de cadastro entre os que têm saldo. Só quatro cores passam no teste de daltonismo; do quinto em diante, cinza e "Outros".
  const CORES = 4, INDICE = { tr: 'TR', ipca: 'IPCA', incc: 'INCC', fipe: 'FIPE' };
  let P = null, verSim = false, tudo = false, desde = 1e4; // desde: meses somados em "abatidos" // P: o que a tela inicial mostra; I: o gráfico dela
  let I = null;
  const marca = n => { const i = cria('i', 'marca'); i.dataset.cor = Math.min(n, CORES); return i; };
  const nomeDe = d => d.apelido || TIPOS[d.tipo];
  const versao = x => verSim && x.s.simulado || x.s.atual;
  const proximo = x => { const m = x.s.base + x.s.kHoje + 1, c = x.s.c; return String(Math.min(c.dia, Modelo.ultimoDia(Math.floor(m / 12), m % 12 + 1))).padStart(2, '0') + '/' + String(m % 12 + 1).padStart(2, '0'); };
  function desenharInicio() {
    const ativos = contratos.filter(r => !ehSim(r.dados)).map(r => ({ r, n: CORES, d: r.dados, nome: nomeDe(r.dados), ...analisar(r.dados) }));
    const vivos = ativos.filter(x => x.s && !x.s.quitado);
    vivos.forEach((x, n) => { x.n = n; }); // quitado e incompleto não gastam cor
    P = { ativos, vivos }; if (!vivos.some(x => x.s.simulado)) verSim = false;
    $('i-topo').hidden = $('i-agora').hidden = !vivos.length; $('i-contratos').hidden = !ativos.length;
    $('i-cenario').hidden = !vivos.some(x => x.s.simulado); document.querySelector(`[name=cenario][value=${verSim ? 'sim' : 'atual'}]`).checked = true;
    if (vivos.length) { topoInicio(); agora(); }
    $('contratos').replaceChildren(...ativos.map(linhaContrato));
    curva();
  }
  function topoInicio() {
    const { vivos } = P, soma = f => vivos.reduce((t, x) => t + f(x), 0), com = vivos.filter(x => x.s.simulado), menos = com.reduce((t, x) => t + x.s.atual.total - x.s.simulado.total, 0);
    const [, antes, inteiro, cent] = brl(soma(x => x.s.saldo)).match(/^(\D+)([\d.]+)(,\d+)$/);
    $('i-saldo').replaceChildren(cria('small', '', antes), inteiro, cria('small', '', cent));
    const q = vivos.map(x => Modelo.queda(x.s, desde)).reduce((a, b) => ({ total: a.total + b.total, lances: a.lances + b.lances, amortizado: a.amortizado + b.amortizado, parcelas: a.parcelas + b.parcelas }));
    const partes = [['Amortizações', q.amortizado], ['Lances', q.lances], [q.parcelas < 0 ? 'Correção acima das parcelas' : 'Parcelas, menos a correção', q.parcelas]].map((p, i) => [...p, 't' + i]).filter(p => Math.abs(p[1]) >= 0.5);
    const barra = $('i-partes');
    barra.replaceChildren(...partes.filter(p => p[1] > 0).map(([, v, c]) => { const b = cria('i', c); b.style.flexGrow = v / 1000; return b; }));
    $('i-origem').replaceChildren(...partes.map(([nome, v, c]) => { const li = cria('li'); li.append(cria('i', c), cria('span', '', nome), cria('span', '', (v < 0 ? '+ ' : '') + reais0(Math.abs(v)))); return li; }));
    $('i-abatido').textContent = q.total < 0 ? `Saldo cresceu ${reais0(-q.total)}` : `${reais0(q.total)} abatidos`;
    const par = (r, v) => { const e = cria('div'); e.append(cria('dt', '', r), cria('dd', '', v)); return e; };
    $('i-contas').replaceChildren(par('Próximas parcelas', brl(soma(x => Modelo.restante(x.s.atual, x.s.kHoje).proxima))),
      par('Falta pagar até o fim', brl(soma(x => Modelo.restante(x.s.atual, x.s.kHoje).total) - (verSim ? menos : 0))), par('Última parcela', mesAno(Math.max(...vivos.map(x => x.s.base + versao(x).meses)))));
    $('i-nota').hidden = !com.length; // guarda o lugar da linha: a tela não pula ao alternar
    $('i-nota').replaceChildren(...(verSim ? [cria('span', 'chave antes', 'Sem a simulação'), cria('span', '', `${reais0(Math.abs(menos))} a ${menos < 0 ? 'mais' : 'menos'} no total`)] : []));
    $('i-rotulo').textContent = 'Saldo devedor em ' + dataBR(hoje());
  }
  function linhaContrato(x) {
    const { d, s, n } = x, tr = cria('tr'), th = cria('th'), nome = cria('div', 'nome'), a = cria('a', '', x.nome);
    const td = (rotulo, valor, sub) => { const c = cria('td'); c.dataset.r = rotulo; const e = cria('div'); e.append(cria('b', '', valor)); if (sub) e.append(cria('span', 'dica', sub)); c.append(e); tr.append(c); return e; };
    th.scope = 'row'; a.href = '#/c/' + encodeURIComponent(x.r.id); nome.append(a, cria('span', 'dica', TIPOS[d.tipo]));
    if (pendentes.has(x.r.id)) nome.append(cria('span', 'dica alerta', 'Há alterações não salvas'));
    const cab = cria('div', 'cab'); cab.append(marca(n), nome); th.append(cab); tr.append(th);
    if (!s || s.quitado) { const c = cria('td', 'so', s ? 'Quitado' : 'Dados incompletos. Abra para terminar.'); c.colSpan = 5; tr.append(c); return tr; }
    const v = versao(x), f = Modelo.restante(s.atual, s.kHoje), tx = taxas(d, s), car = s.carencia.pagar, pagas = Math.max(0, s.kHoje - car), ix = d.indice !== 'nenhum' && N(d.indicePct, true) ? INDICE[d.indice] || 'correção' : '';
    const custo = Modelo.amortizarAgora(s.c, Math.min(10000, s.saldo), hoje(), premissas());
    td('Saldo devedor', brl(s.saldo)); td('Próxima parcela', brl(f.proxima), 'vence em ' + proximo(x));
    td('Custo ao ano', custoDe(custo, s), s.consorcio ? ix && 'reajuste: ' + ix : tx.contratada != null ? pct(tx.contratada * 100) + ' ao mês' + (ix && ' + ' + ix) : '');
    td('Termina em', mesAno(s.base + v.meses), (v.meses - s.kHoje === 1 ? 'falta ' : 'faltam ') + (v.meses - s.kHoje));
    if (!s.doInicio) td('Parcelas pagas', '–');
    else { const t = cria('div', 'trilho'), i = cria('i'); i.style.transform = `scaleX(${pagas / Math.max(1, v.meses - car)})`; t.append(i); td('Parcelas pagas', `${pagas} de ${v.meses - car}`).append(t); }
    return tr;
  }
  const pct1 = v => num(v, 1) + '%', reais0 = v => 'R$\u00a0' + num(v, 0);
  // No consórcio perto do fim não há reajuste a evitar em todo o período, e a taxa anual perde o sentido.
  const custoDe = (q, s) => !q || q.custoAno == null || q.fim < 12 && s.consorcio ? '–' : pct1(q.custoAno);

  // E se eu amortizar agora? Barra: quanto a dívida custa. Risco: quanto a aplicação rende no mesmo prazo.
  // Abaixo de meio ponto a tag diz empate: o CDI futuro é projeção, e taxa e patrimônio final podem discordar por até 0,1 ponto.
  const EMPATE = 0.5;
  function agora() {
    const v = N($('i-valor').value), tx = premissas(), barra = $('i-barra'), poe = (id, t) => { if (document.activeElement !== $(id)) $(id).value = t; };
    barra.max = Math.max(2000, Math.ceil(Math.max(...P.vivos.map(x => x.s.saldo)) / 10000) * 10000); poe('i-barra', v > 0 ? v : 1000); barra.setAttribute('aria-valuetext', brl(v > 0 ? v : 0));
    poe('i-cdi', rende.cdi || texto(IX.cdi)); poe('i-pct', rende.pct); $('i-isento').checked = rende.isento;
    $('i-oficial').hidden = !rende.cdi || N(rende.cdi, true) === IX.cdi; $('i-oficial').textContent = `Usar o oficial: ${pct(IX.cdi)}`;
    $('i-marca').textContent = tx.isento ? 'Rendimento da aplicação' : 'Rendimento da aplicação, já sem IR';
    const l = P.vivos.map(x => ({ ...x, q: v > 0 ? Modelo.amortizarAgora(x.s.c, v, hoje(), tx) : null })), teto = 1.1 * Math.max(1, ...l.flatMap(x => x.q ? [x.q.custoAno || 0, x.q.liquidoAno] : []));
    const explicar = (e, a, b) => { const t = cria('div', 'balao'); t.append(cria('b', '', a), cria('span', '', b)); e.classList.add('explica'); e.tabIndex = 0; e.append(t); return e; };
    $('i-efeito').replaceChildren(...l.map(({ n, nome, s, q }) => {
      const e = cria('div', 'efeito'), quem = cria('div', 'quem'); quem.append(cria('b', '', nome)); e.append(quem);
      if (!q) { e.append(cria('span', 'dica sem', v > 0 ? 'Sem efeito: falta só uma parcela.' : 'Informe um valor.')); return e; }
      const custo = custoDe(q, s), dif = custo === '–' ? null : q.custoAno - q.liquidoAno, rend = pct1(q.liquidoAno), lado = dif == null ? '' : Math.abs(dif) < EMPATE ? 'empate' : dif > 0 ? 'amortizar' : 'rentabilizar';
      if (lado) quem.append(cria('span', 'tag ' + lado, { empate: 'Empate', amortizar: 'Melhor amortizar', rentabilizar: 'Melhor rentabilizar' }[lado]));
      const taxasDe = cria('div', 'custo'), par = (a, b) => { const p = cria('span', '', a); p.append(cria('b', '', b)); return p; }; taxasDe.append(par('Dívida', custo), par('Aplicação', rend));
      const faixa = cria('div', 'medida'), cor = marca(n); cor.style.width = (dif == null ? 0 : Math.max(0, q.custoAno) / teto * 100) + '%'; faixa.style.setProperty('--risco', q.liquidoAno / teto * 100 + '%'); faixa.append(cor, cria('u'));
      explicar(faixa, `Aplicar rende ${rend} ao ano.`, { empate: `Amortizar evita ${custo}: quase igual.`, amortizar: `Amortizar evita ${custo}: vale mais.`, rentabilizar: `Amortizar evita só ${custo}: vale menos.` }[lado] || 'Prazo curto demais para comparar.');
      const sai = cria('div', 'sai'); sai.append(cria('b', '', q.evita < 0 ? reais0(-q.evita) + ' a mais' : 'Economia de ' + reais0(q.evita)), cria('span', 'dica', q.quita ? 'quita com ' + reais0(q.usado) : q.menos ? plural(q.menos, 'parcela a menos', 'parcelas a menos') : 'mesmo prazo'));
      explicar(sai, `Amortizando: ${reais0(q.usado)} agora.`, `Sem amortizar: ${reais0(q.usado + q.evita)} em parcelas.`);
      e.append(taxasDe, faixa, sai); return e;
    }));
  }
  $('i-valor').addEventListener('input', () => { if (P?.vivos.length) agora(); });
  $('i-barra').addEventListener('input', ev => { $('i-valor').value = texto(+ev.target.value); agora(); });
  const supor = (k, v) => { rende[k] = v; lembrarRende(); agora(); };
  $('i-cdi').addEventListener('input', ev => supor('cdi', ev.target.value)); $('i-cdi').addEventListener('blur', () => { if (P?.vivos.length) agora(); });
  $('i-pct').addEventListener('input', ev => supor('pct', ev.target.value)); $('i-isento').addEventListener('change', ev => supor('isento', ev.target.checked));
  $('i-oficial').addEventListener('click', () => { supor('cdi', ''); $('i-cdi').focus(); $('i-cdi').value = texto(IX.cdi); });
  $('i-desde').addEventListener('change', ev => { desde = +ev.target.value; topoInicio(); });
  $('i-periodo').addEventListener('change', ev => { tudo = ev.target.value === 'tudo'; curva(); });
  $('i-cenario').addEventListener('change', ev => { verSim = ev.target.value === 'sim'; desenharInicio(); });

  // Saldo de todos os contratos, empilhado: embaixo, o que termina por último.
  function curva() {
    const palco = $('i-palco'), W = palco.clientWidth, H = 340, E = 52, D = 6, T = 10, B = 24, svg = palco.querySelector('svg'); I = null;
    if (!W || !P?.vivos.length) return;
    const { vivos } = P, m0 = Math.min(...vivos.map(x => x.s.base + x.s.kHoje)), no = (x, r, k) => Modelo.saldoEm(r, Math.max(x.s.kHoje, m0 + k - x.s.base));
    const grupos = new Map(); vivos.forEach(x => { const c = Math.min(x.n, CORES), g = grupos.get(c) || { cor: c, nome: x.nome, l: [] }; if (g.l.length) g.nome = 'Outros'; g.l.push(x); grupos.set(c, g); });
    const series = [...grupos.values()].map(g => ({ ...g, fim: Math.max(...g.l.map(x => x.s.base + versao(x).meses)) - m0, ordem: Math.max(...g.l.map(x => x.s.base + x.s.atual.meses)) })).sort((a, b) => b.ordem - a.ordem);
    // Um contrato muito mais longo achata os outros: a vista "perto" vai até o maior salto entre os términos.
    const fimDe = vivos.map(x => x.s.base + x.s.atual.meses - m0).sort((a, b) => a - b), saltos = fimDe.slice(1).map((f, i) => f / Math.max(1, fimDe[i])), maior = Math.max(0, ...saltos), corte = maior >= 1.6 ? fimDe[saltos.indexOf(maior)] : 0;
    const longe = Math.max(1, ...vivos.map(x => x.s.base + Math.max(versao(x).meses, x.s.atual.meses) - m0)), n = corte && !tudo ? Math.min(longe, Math.ceil(corte * 1.08) + 1) : longe;
    $('i-periodo').hidden = !corte; if (corte) { const ano = k => Math.floor((m0 + k) / 12), a = ano(corte), b = ano(longe); $('i-perto').textContent = a === b ? 'Até ' + mesAno(m0 + corte) : 'Até ' + a; $('i-tudo').textContent = a === b ? 'Até ' + mesAno(m0 + longe) : 'Até ' + b; }
    const meses = Array.from({ length: n + 1 }, (_, k) => k);
    let piso = meses.map(() => 0);
    series.forEach(s => { s.v = meses.map(k => s.l.reduce((t, x) => t + no(x, versao(x), k), 0)); s.de = piso; piso = s.ate = s.v.map((v, k) => v + piso[k]); });
    const total = piso, antes = verSim ? meses.map(k => vivos.reduce((t, x) => t + no(x, x.s.atual, k), 0)) : null, teto = meses.map(k => Math.max(total[k], antes ? antes[k] : 0));
    const { passo, rotulo } = escala(Math.max(...teto)), alto = Math.max(...teto) * 1.03, x = k => E + (W - E - D) * k / n, y = v => T + (H - T - B) * (1 - v / alto), f = document.createDocumentFragment();
    for (let g = 0; g * passo <= alto; g++) { f.append(forma('line', { x1: E, x2: W - D, y1: y(g * passo), y2: y(g * passo), class: 'grade-y' })); const t = forma('text', { x: E - 8, y: y(g * passo) + 4, 'text-anchor': 'end' }); t.textContent = rotulo(g * passo); f.append(t); }
    const salto = Math.ceil(n / Math.max(2, Math.floor((W - E) / 110))), datas = meses.filter(k => k % salto === 0 && x(n) - x(k) > 100).concat(n);
    datas.forEach(k => { const t = forma('text', { x: x(k), y: H - 4, 'text-anchor': k === 0 ? 'start' : k === n ? 'end' : 'middle' }); t.textContent = k ? mesAno(m0 + k) : 'Hoje'; f.append(t); });
    const traco = l => l.map(([k, v]) => x(k).toFixed(1) + ' ' + y(v).toFixed(1)).join('L');
    [...series].reverse().forEach(s => { const ks = meses.slice(0, s.fim + 1), cima = traco(ks.map(k => [k, s.ate[k]])); // a de baixo por último, para a linha dela não sumir
      f.append(forma('path', { class: 'area', 'data-cor': s.cor, d: 'M' + cima + 'L' + traco(ks.map(k => [k, s.de[k]]).reverse()) + 'Z' }), forma('path', { class: 'borda', 'data-cor': s.cor, d: 'M' + cima })); });
    if (antes) f.append(forma('path', { class: 'antes', d: 'M' + traco(meses.map(k => [k, antes[k]])) }));
    fins(series, { f, x, y, W, D, T, total, teto, n, m0 });
    const mira = forma('line', { y1: T, y2: H - B, class: 'mira', visibility: 'hidden' }); f.append(mira);
    palco.classList.remove('mirando');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.replaceChildren(f);
    palco.setAttribute('aria-label', 'Saldo devedor de todos os contratos. ' + series.map(s => `${s.nome}: termina em ${mesAno(m0 + s.fim)}.`).join(' ') + ' Use as setas para ler mês a mês.');
    I = { palco, balao: $('i-balao'), x, n, W, E, D, mira, k: 0, ler: k => [cria('b', '', (k ? mesAno(m0 + k) : 'Hoje') + ': ' + reais0(total[k])),
      ...[...series].reverse().map(s => { const p = cria('span', 'valor'); p.append(marca(s.cor), cria('span', '', s.nome), cria('b', '', s.v[k] > 0.005 ? reais0(s.v[k]) : 'quitado')); return p; }), ...(antes ? [cria('span', 'chave antes', 'Sem a simulação: ' + reais0(antes[k]))] : [])] };
    $('i-balao').hidden = true;
  }
  // Nome e data no fim de cada contrato, da direita para a esquerda, no lugar livre mais perto do ponto. Sem lugar, fica só o ponto: a tabela tem a data.
  function fins(series, { f, x, y, W, D, T, total, teto, n, m0 }) {
    const caixas = [], bate = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    [...series].sort((a, b) => b.fim - a.fim).forEach(s => {
      const nome = s.nome.length > 24 ? s.nome.slice(0, 23) + '…' : s.nome;
      if (s.fim > n) { // segue além da vista: nome dentro da faixa, na borda
        const meio = y((s.de[n] + s.ate[n]) / 2) + 4, w = (nome.length + 11) * 6.9, r = [x(n) - w, meio - 13, x(n), meio + 3];
        if (y(s.de[n]) - y(s.ate[n]) < 18 || caixas.some(c => bate(c, r))) return;
        caixas.push(r); const t = forma('text', { x: x(n) - 6, y: meio, 'text-anchor': 'end', class: 'fim' }), quando = forma('tspan', {}); quando.textContent = ' ' + mesAno(m0 + s.fim) + ' →'; t.append(nome, quando); f.append(t); return;
      }
      const px = x(s.fim), py = y(total[s.fim]), w = (nome.length + 9) * 6.9, lado = px + 8 + w <= W - D ? 1 : -1, x1 = lado > 0 ? px + 6 : px - 6 - w;
      if (x1 > x(0)) {
        const perto = teto.filter((_, k) => x(k + 1) >= x1 - 4 && x(k - 1) <= x1 + w), curva = y(Math.max(teto[s.fim], ...perto));
        for (let b = Math.min(py - 12, curva - 6); b >= T + 12; b -= 6) {
          const r = [x1, b - 13, x1 + w, b + 3], haste = [px - 1, b - 11, px + 1, py];
          if (caixas.some(c => bate(c, r) || bate(c, haste))) continue;
          caixas.push(r, haste); const t = forma('text', { x: lado > 0 ? px + 6 : px - 6, y: b, 'text-anchor': lado > 0 ? 'start' : 'end', class: 'fim' }), quando = forma('tspan', {});
          quando.textContent = ' ' + mesAno(m0 + s.fim); t.append(nome, quando); f.append(forma('line', { x1: px, x2: px, y1: b - 11, y2: py, class: 'haste' }), t); break;
        }
      }
      f.append(forma('circle', { cx: px, cy: py, r: 5, class: 'ponto', 'data-cor': s.cor }));
    });
  }

  // ---------- contrato ----------
  function preencher() {
    CAMPOS.forEach(k => { $(k).value = rascunho[k]; });
    document.querySelector(`[name=sistema][value=${rascunho.sistema === 'sac' ? 'sac' : 'price'}]`).checked = true;
    listas();
    $('mais').open = ehCons(rascunho) || rascunho.tipo === 'imovel' || rascunho.indice !== 'nenhum';
    $('k-extrato').open = !!(rascunho.exSaldo || rascunho.exEm || rascunho.exRestam);
  }
  function listas() { $('custos').replaceChildren(...rascunho.custos.map(x => linhaLanc('custo', x))); $('feitas').replaceChildren(...rascunho.feitas.map(x => linhaLanc('feita', x))); $('planos').replaceChildren(...rascunho.planos.map(x => linhaLanc('plano', x))); }
  let nLanc = 0;
  function ligar(e, x) {
    e.querySelectorAll('.campo').forEach(f => { const i = f.querySelector('[data-c]'), k = i.dataset.c; i.id = 'x' + (++nLanc); f.querySelector('label').htmlFor = i.id; i.value = x[k]; if (k === 'data') i.max = hoje(); });
  }
  // Formulário sempre aberto: "Adicionar" manda para a lista e deixa pronto para o próximo.
  let novos = {};
  const zerado = { feita: () => ({ data: '', valor: '', modo: 'prazo', origem: 'proprio' }), plano: () => ({ valor: '', freq: 'uma', ini: '', fim: '', modo: 'prazo', origem: 'proprio', pula: [] }) };
  function formulario(tipo, x) {
    novos[tipo] = x; const e = $('m-' + tipo).content.querySelector('[data-r=campos]').cloneNode(true); e.hidden = false; ligar(e, x); $('e-' + tipo).textContent = '';
    e.addEventListener('input', ev => { const k = ev.target.dataset.c; if (k in x) x[k] = ev.target.value; $('e-' + tipo).textContent = ''; if (tipo === 'plano') periodo(e, x); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); incluir(tipo); } });
    if (tipo === 'plano') periodo(e, x); $('f-' + tipo).replaceChildren(e);
  }
  function periodo(e, x) { const uma = x.freq === 'uma'; e.querySelector('[data-r=fim]').hidden = uma; e.querySelector('[data-r=ini]').textContent = uma ? 'Em' : 'A partir de'; }
  function incluir(tipo) {
    const x = novos[tipo], passou = tipo === 'plano' && x.freq === 'uma' && S && !ehSim(rascunho) && deMes(x.ini) <= S.base + S.kHoje;
    const erro = tipo === 'feita' ? erroFeita(rascunho, x) : erroPlano(x) || (passou ? 'Esse mês já passou. Se pagou, registre em já feitas.' : ''), foco = k => $('f-' + tipo).querySelector(`[data-c=${k}]`).focus();
    if (erro) { $('e-' + tipo).textContent = erro; foco(!valorDe(x) && (tipo === 'plano' || x.data) ? 'valor' : tipo === 'feita' ? 'data' : 'ini'); return; }
    rascunho[tipo + 's'].push(x); if (tipo === 'feita') rascunho.feitas.sort((a, b) => a.data < b.data ? -1 : 1);
    formulario(tipo, { ...structuredClone(x), valor: '', ...(tipo === 'feita' ? { data: '' } : { pula: [] }) }); listas(); pedir(); foco(tipo === 'feita' ? 'data' : 'valor');
  }
  const FREQ_NOME = { uma: 'Uma vez', mes: 'Todo mês', ano: 'Todo ano', bienal: 'A cada 2 anos' };
  const reduz = x => (x.modo === 'prazo' ? 'o prazo' : 'a parcela') + (x.origem === 'carta' ? ', pago com a carta' : '');
  const quando = (tipo, x) => tipo === 'feita' ? `${x.data ? dataBR(x.data) : 'sem data'}, reduziu ${reduz(x)}`
    : `${FREQ_NOME[x.freq].toLowerCase()}, ${x.freq === 'uma' ? 'em ' + (x.ini ? mesAno(deMes(x.ini)) : '–') : `de ${x.ini ? mesAno(deMes(x.ini)) : '–'} até ${x.fim ? mesAno(deMes(x.fim)) : 'quitar'}`}, reduz ${reduz(x)}`;
  function linhaLanc(tipo, x) {
    const e = $('m-' + tipo).content.firstElementChild.cloneNode(true), c = k => e.querySelector(`[data-c=${k}]`), lista = () => rascunho[tipo + 's'], caixa = $(tipo + 's');
    ligar(e, x);
    e.addEventListener('input', ev => { const k = ev.target.dataset.c; if (k in x) { x[k] = ev.target.value; pedir(); } });
    e.addEventListener('change', ev => { if (['ini', 'freq'].includes(ev.target.dataset.c)) x.pula = []; });
    c('tirar').addEventListener('click', () => {
      const i = lista().indexOf(x); lista().splice(i, 1); e.remove(); pedir();
      recado(tipo === 'custo' ? 'Item removido.' : 'Amortização removida.', () => { lista().splice(i, 0, x); caixa.insertBefore(linhaLanc(tipo, x), caixa.children[i] || null); pedir(); }, 'sair');
    });
    c('editar')?.addEventListener('click', () => { const f = e.querySelector('[data-r=campos]'); f.hidden = !f.hidden; c('editar').textContent = f.hidden ? 'Editar' : 'Fechar'; c('editar').setAttribute('aria-expanded', !f.hidden); if (!f.hidden) f.querySelector('input').focus(); });
    c('restaurar')?.addEventListener('click', () => { x.pula = []; pedir(); });
    c('fiz')?.addEventListener('click', () => { // o que venceu deixa de ser simulação e passa a contar no saldo
      const ate = S.base + S.kHoje, p = paraPlano(x), feitos = Modelo.ocorrencias(p, ate), i = lista().indexOf(x), copia = structuredClone(rascunho);
      const datas = feitos.length ? feitos.map(noDia) : [hoje()];
      datas.forEach(data => rascunho.feitas.push({ data, valor: x.valor, modo: x.modo, origem: x.origem }));
      rascunho.feitas.sort((a, b) => a.data < b.data ? -1 : 1);
      if (x.freq === 'uma') lista().splice(i, 1);
      else x.ini = paraMes(Modelo.ocorrencias({ ...p, pula: [] }, ate + 60).find(m => m > ate && (feitos.length || m > p.ini)) ?? ate + 1);
      listas(); pedir(); recado(plural(datas.length, 'amortização registrada', 'amortizações registradas') + ' em Já feitas.', () => { rascunho = copia; preencher(); pedir(); }, 'edicao');
    });
    e.x = x; return e;
  }
  // Data do vencimento em um mês; nunca depois de hoje.
  const noDia = m => { const a = Math.floor(m / 12), me = m % 12 + 1, s = paraMes(m) + '-' + String(Math.min(diaDe(rascunho), Modelo.ultimoDia(a, me))).padStart(2, '0'); return s > hoje() ? hoje() : s; };
  function notas() {
    const d = rascunho, sim = ehSim(d), ate = S && S.base + S.kHoje;
    ['feita', 'plano'].forEach(t => [...$(t + 's').children].forEach(e => {
      const x = e.x, c = k => e.querySelector(`[data-c=${k}]`); c('t-valor').textContent = brl(valorDe(x) || 0); c('t-quando').textContent = quando(t, x);
      if (t === 'feita' ? erroFeita(d, x) : erroPlano(x)) { e.querySelector('[data-r=campos]').hidden = false; c('editar').textContent = 'Fechar'; c('editar').setAttribute('aria-expanded', true); }
    }));
    if (S && novos.plano && !novos.plano.ini) { novos.plano.ini = paraMes(ate + 1); $('f-plano').querySelector('[data-c=ini]').value = novos.plano.ini; }
    $('limpar-planos').hidden = rascunho.planos.length < 2;
    [...$('feitas').children].forEach(e => {
      const x = e.x, erro = erroFeita(d, x), k = S && !erro ? Modelo.mesVencido(x.data, diaDe(d)) - S.base : 0, n = e.querySelector('[data-c=nota]');
      n.textContent = erro || (!S ? '' : !S.doInicio && x.data <= S.c.extrato.em ? 'Já incluída no saldo do extrato.' : k > S.carencia.pagar ? `Depois da parcela ${k - S.carencia.pagar}` : S.carencia.meses >= 1 && x.data < d.inicio ? 'Durante a carência' : 'Antes da 1ª parcela');
      n.classList.toggle('alerta', !!erro);
    });
    [...$('planos').children].forEach(e => {
      const x = e.x, erro = erroPlano(x), uma = x.freq === 'uma', c = k => e.querySelector(`[data-c=${k}]`), ini = deMes(x.ini);
      periodo(e, x);
      const venceu = !erro && S && !sim && Modelo.ocorrencias(paraPlano(x), ate).some(m => m < ate || uma && m === ate);
      c('fiz').hidden = sim || !!erro || !S || ini > ate + 1; c('restaurar').hidden = !x.pula.length;
      c('nota').textContent = erro || (venceu ? 'O mês já passou e não entra na simulação. Se pagou, marque “Já fiz”.' : x.pula.length ? plural(x.pula.length, 'mês alterado', 'meses alterados') + ' na aba Parcelas.' : '');
      c('nota').classList.toggle('alerta', !!erro || !!venceu);
    });
    const nome = ehCons(d) ? 'Lances e amortizações' : 'Amortizações';
    $('h-feitas').textContent = nome + (ehCons(d) ? ' já feitos' : ' já feitas'); $('h-planos').textContent = 'Simular ' + nome.toLowerCase();
    $('t-feitas').textContent = S && S.atual.extra ? `Total: ${brl(S.atual.extra)}. Já descontado do saldo.` : 'O que você já pagou além das parcelas. Desconta do saldo.';
    $('t-planos').textContent = S && S.simulado ? `Total: ${brl(S.simulado.extra - S.atual.extra)}. Não altera o saldo, só a coluna “Com a simulação”.` : 'Adicione quantas quiser. O saldo não muda: o resultado aparece ao lado do contrato atual.';
  }

  let quadroPedido = 0;
  const pedir = () => { if (!quadroPedido) quadroPedido = requestAnimationFrame(() => { quadroPedido = 0; if (rascunho) desenhar(); }); };
  const NOMES_ABA = { geral: 'p-geral', parcelas: 'p-parcelas', quitacao: 'p-quitacao', contrato: 'p-contrato' };
  function mostrarAba(nova) {
    aba = nova;
    document.querySelectorAll('#abas button').forEach(b => { const sim = b.dataset.aba === aba; b.setAttribute('aria-selected', sim); b.tabIndex = sim ? 0 : -1; });
    for (const k in NOMES_ABA) $(NOMES_ABA[k]).hidden = k !== aba;
    const vaga = $(aba === 'contrato' ? 'vaga-contrato' : 'vaga-geral'); if ($('k-feitas').parentNode !== vaga) vaga.append($('k-feitas'));
    if (rascunho) { listas(); desenhar(); }
  }
  $('abas').addEventListener('click', ev => {
    const b = ev.target.closest('[data-aba]'); if (!b || b.dataset.aba === aba) return;
    mostrarAba(b.dataset.aba);
  });
  $('abas').addEventListener('keydown', ev => {
    const p = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!p) return;
    const l = [...$('abas').children], b = l[(l.findIndex(x => x.dataset.aba === aba) + p + l.length) % l.length]; mostrarAba(b.dataset.aba); b.focus();
  });

  function desenhar() {
    const d = rascunho, sim = ehSim(d), cons = ehCons(d), { m, s, impossivel } = analisar(d);
    S = s || null;
    $('c-nome').textContent = d.apelido || (aberto === 'simular' ? 'Nova simulação' : aberto === 'novo' ? 'Novo contrato' : TIPOS[d.tipo]);
    const cl = $('v-contrato').classList; cl.toggle('simulacao', sim); cl.toggle('consorcio', cons); cl.toggle('imovel', d.tipo === 'imovel'); buscarTR([d]);
    $('l-valor').textContent = cons ? 'Crédito (carta)' : 'Valor contratado';
    $('l-indicePct').textContent = d.indice === 'fipe' ? 'Variação em 12 meses' : cons ? 'Reajuste ao ano' : 'Correção ao ano'; $('t-mais').textContent = cons ? 'Reajuste da carta' : 'Correção';
    $('indicePct').inputMode = 'text'; // o teclado decimal do iPhone não tem o sinal de menos
    if (m.erros.indicePct || m.erros.reajusteEm) $('mais').open = true;
    if (m.erros.exSaldo || m.erros.exEm || m.erros.exRestam) $('k-extrato').open = true;
    $('l-indice').textContent = cons ? 'Reajuste anual' : 'Correção'; $('b-indicePct').hidden = d.indice === 'nenhum';
    document.querySelector('[data-aba=geral]').textContent = cons ? 'Lances' : 'Amortizações';
    $('d-indice').textContent = d.indice === 'nenhum' ? '' : d.indice === 'fipe' ? 'A FIPE muda por modelo: informe a variação do seu carro, negativa se caiu. O reajuste já ocorrido em cada aniversário pode ser acertado na aba Parcelas.' : (d.indice === 'tr' && !sim ? 'Nos meses já divulgados vale a TR oficial do Banco Central; daí em diante, esta. ' : d.indice === 'outro' ? '' : d.indice === 'ipca' || d.indice === 'incc' ? 'Sugestão: últimos 12 meses do índice. ' : 'Sugestão: taxa atual repetida por um ano. ') + 'Para usar a correção real de um mês, edite na aba Parcelas.';
    const exc = Object.keys(d.seguros).length + Object.keys(d.correcoes).length;
    $('d-excecoes').hidden = !exc; $('d-excecoes').firstElementChild.textContent = plural(exc, 'valor alterado', 'valores alterados') + ' na aba Parcelas.';
    CAMPOS.forEach(k => { const i = $(k), caixa = i.closest('.caixa'), e = m.erros[k]; caixa.classList.toggle('erro', !!e); i.setAttribute('aria-invalid', !!e); });
    const x = N(d.taxa, true);
    $('d-seguro').textContent = !m.c.avaliacao || !m.c.seguro ? 'Com os quatro campos, o seguro varia mês a mês: parte segue o saldo devedor, parte o valor do imóvel. Sem eles, fica constante.' : m.c.seguroMes == null ? 'Falta o mês do boleto. Até lá, o seguro fica constante.' : 'O seguro varia mês a mês: parte segue o saldo devedor, parte o valor do imóvel corrigido.';
    $('d-taxa').textContent = cons ? '' : x > 0 ? 'Equivale a ' + [d.taxaTipo !== 'mes' && num(Modelo.taxaMes(x, d.taxaTipo) * 100, 4) + '% ao mês', d.taxaTipo !== 'ano' && num(Modelo.anual(Modelo.taxaMes(x, d.taxaTipo)), 2) + '% ao ano, efetiva'].filter(Boolean).join(', ') + '.' : S && d.parcela ? `Calculada: ${num(S.i * 100, 4)}% ao mês, ${num(Modelo.anual(S.i))}% ao ano.` : '';
    contratacao(d, m.c, cons, x);
    const conta = (r, v, f) => { const e = cria('div', f ? 'forte' : ''); e.append(cria('dt', '', r), cria('dd', '', v)); return e; };
    $('d-carta').replaceChildren(...(S && cons ? [conta('Carta contratada', brl(m.c.valor)), ...S.reajustes.map(x => conta(`${mesAno(x.mes)}: ${pct(x.pct)}`, brl(x.carta))), conta(m.c.consorcio.contemplacao != null && m.c.consorcio.contemplacao <= S.base + S.kHoje ? 'Carta na contemplação' : 'Carta hoje', brl(S.carta), true)] : []));
    const t = S && S.taxas;
    $('d-adm').textContent = !t ? '' : `${brl(t.adm)}, ${pct(t.adm / m.c.valor * 100)} do crédito` + (d.adm ? '.' : ', calculada pela parcela.');
    $('d-extrato').textContent = S && S.atual.ajuste ? `Diferença para o calculado: ${brl(S.atual.ajuste)}.` : '';

    const nomeCampo = k => document.querySelector(`label[for=${k}]`).textContent, erros = Object.keys(m.erros), p = $('pendencia');
    p.hidden = !!s;
    if (!s) p.textContent = impossivel ? 'Com essa parcela, o valor não seria pago no prazo. Confira o valor, a parcela e a quantidade de parcelas.'
      : erros.length ? erros.map(k => `${nomeCampo(k)}: ${m.erros[k]}.`).join(' ')
        : 'Para calcular, falta ' + (m.falta.length > 1 ? m.falta.slice(0, -1).join(', ') + ' e ' : '') + m.falta[m.falta.length - 1] + '.';
    $('excel').hidden = $('imprimir').hidden = !s;
    faixa(sim); notas();
    ['novo-plano'].forEach(k => { $(k).disabled = !S || S.quitado; });
    [['p-geral', aba === 'geral'], ['p-parcelas', aba === 'parcelas'], ['p-quitacao', aba === 'quitacao']].forEach(([k, v]) => { $(k).hidden = !v || !S; });
    if (S) { if (aba === 'geral') { quadro(); sistemas(); grafico(); } else if (aba === 'parcelas') tabela(); else if (aba === 'quitacao') quitacao(); }
    barra();
  }

  // O que a contratação fez com a dívida: datas, carência e taxas.
  function contratacao(d, c, cons, taxa) {
    const car = Modelo.carencia(c), temCar = !cons && Math.round(car.meses) >= 1, soma = como => c.custos.filter(x => x.como === como).reduce((t, x) => t + x.valor, 0);
    const dias = c.contratado && c.inicio != null ? Math.round((Date.parse(d.inicio) - Date.parse(d.contratado)) / 864e5) : -1;
    $('b-carencia').hidden = !temCar;
    $('d-contratado').textContent = dias >= 0 ? `${plural(dias, 'dia', 'dias')} até a 1ª parcela.` : c.contratado ? '' : 'Preencha se houve carência.';
    $('d-total').textContent = car.pagar ? `Sem contar ${plural(car.pagar, 'mês', 'meses')} de carência.` : '';
    const usaParcela = S && !cons && S.doInicio && c.sistema !== 'sac' && c.parcela != null;
    if (usaParcela && taxa != null) $('d-taxa').textContent = `Pela parcela: ${num(S.i * 100, 4)}% ao mês, ${num(Modelo.anual(S.i))}% ao ano. É a que vale na conta.`;
    $('d-parcela').textContent = cons ? '' : S && !usaParcela && taxa != null ? `Pela taxa: ${brl(S.calculada)}.` : c.parcela == null && taxa == null ? 'Parcela ou taxa: basta uma.' : '';
    const l = [], poe = (r, v, f) => l.push([r, v, f]), som = soma('somado'), des = soma('descontado'), par = soma('parte');
    if (c.valor != null && c.custos.length) {
      if (som) poe('Somado à dívida', som); if (des) poe('Descontado do valor', des); if (par) poe('Pago à parte', par);
      poe('Dívida na contratação', c.valor + som, true); poe('Sobrou para você', c.valor - des - par, true);
    }
    $('d-custos').replaceChildren(...l.map(([r, v, f]) => { const e = cria('div', f ? 'forte' : ''); e.append(cria('dt', '', r), cria('dd', '', brl(v))); return e; }));
  }

  function faixa(sim) {
    if (!S) { $('faixa').replaceChildren(...['Saldo devedor', 'Próxima parcela', 'Restam', 'Última parcela', 'Falta pagar', ...(ehCons(rascunho) ? ['Reajustes a pagar', 'Taxas sobre a carta', 'Carta hoje'] : ['Juros e encargos a pagar', 'Taxa contratada', 'Taxa efetiva, com tudo'])].map(r => item(r, '–', ''))); return; }
    const a = Modelo.restante(S.atual, S.kHoje), b = S.simulado && Modelo.restante(S.simulado, S.kHoje), fim = r => r.meses ? mesAno(S.base + r.meses) : '–';
    const sf = b && Modelo.saldoEm(S.simulado, S.kHoje), par = (r, f, x, y) => item(r, f(x), b && f(x) !== f(y) ? '→ ' + f(y) : '');
    const proxima = par('Próxima parcela', brl, a.proxima, b?.proxima), l = S.atual.linhas[S.kHoje];
    if (l && !S.consorcio && (l.seguro > 0 || S.c.tipo === 'imovel')) proxima.append(cria('dd', 'sub', l.seguro > 0 ? `inclui ${brl(l.seguro)} de seguro e taxa` : 'sem seguro e taxa do boleto'));
    $('faixa').replaceChildren(par(sim ? (ehCons(rascunho) ? 'Crédito + taxas' : 'Valor financiado') : 'Saldo devedor', brl, S.saldo, sf), proxima, par('Restam', v => plural(v, 'parcela', 'parcelas'), a.meses, b?.meses),
      par('Última parcela', fim, S.atual, S.simulado), par('Falta pagar', brl, a.total, b?.total), par(S.consorcio ? 'Reajustes a pagar' : 'Juros e encargos a pagar', brl, a.encargos, b?.encargos), ...topoTaxas());
  }
  function topoTaxas() {
    const com = (r, v, sub) => { const e = item(r, v); e.append(cria('dd', 'sub', sub)); return e; };
    if (S.consorcio) { const t = S.taxas.adm + S.taxas.fundo + S.taxas.seguro; return [com('Taxas sobre a carta', pct(t / S.c.valor * 100), brl(t)), com('Carta hoje', brl(S.carta), S.reajustes.length ? plural(S.reajustes.length, 'reajuste', 'reajustes') : 'sem reajuste ainda')]; }
    const t = taxas(rascunho, S), par = (r, i, extra = '') => com(r, i == null ? '–' : pct(i * 100) + ' ao mês', i == null ? extra : pct(Modelo.anual(i)) + ' ao ano' + extra);
    return [par('Taxa contratada', t.contratada, t.digitada ? '' : ', pela parcela'), par('Taxa efetiva, com tudo', t.efetiva, t.efetiva == null ? 'informe o valor contratado' : '')];
  }

  // ---------- quadro resumo ----------
  function versoes() {
    const v = [], mexeu = S.atual.extra > 0 || S.c.extrato && S.doInicio;
    if (mexeu && S.doInicio) v.push(['Sem amortizar', S.original]);
    v.push([S.simulado || mexeu ? 'Atual' : 'Contrato', S.atual]);
    if (S.simulado) v.push(['Com a simulação', S.simulado]);
    return v;
  }
  function linhasQuadro() { // [rótulo, formato, valores..., destaque]
    const vs = versoes(), c = S.c, l = [], enc = r => r.juros + r.correcao + r.seguros;
    const poe = (nome, f, forte, so = true) => { const v = vs.map(([, r]) => f(r)); if (so || v.some(x => typeof x !== 'number' || Math.abs(x) > 0.004)) l.push({ nome, v, forte }); };
    const ult = r => r.linhas[r.meses - 1], t = S.taxas, pagar = S.carencia.pagar, cu = S.custos;
    if (S.consorcio) {
      poe('Crédito contratado', () => c.valor); if (S.reajustes.length && !(c.consorcio.contemplacao <= S.base + S.kHoje && c.consorcio.contemplacao != null)) poe('Carta hoje, com os reajustes', () => S.carta);
      poe('Administração', () => t.adm, false, false); poe('Fundo de reserva', () => t.fundo, false, false); poe('Seguro', () => t.seguro, false, false);
      poe('Reajustes', r => r.correcao);
    } else {
      poe(S.doInicio ? 'Valor contratado' : 'Saldo do extrato', () => S.doInicio ? c.valor : S.valor);
      poe('Taxas e seguros somados à dívida', () => cu.somado, false, false); poe('Juros da carência somados à dívida', () => S.jurosCarencia, false, false);
      poe('Juros', r => r.juros); if (pagar) poe('Juros pagos na carência, incluídos acima', r => r.linhas.slice(0, pagar).reduce((x, y) => x + y.juros, 0)); poe('Correção', r => r.correcao, false, false); poe('Seguros e tarifas', r => r.seguros, false, false);
    }
    poe('Ajuste pelo extrato', r => r.ajuste, false, false);
    poe('Lance embutido (pago pela carta)', r => -r.embutido, false, false);
    poe('Total pago', r => r.total, true);
    if (S.liquido != null && !S.consorcio) {
      poe('Taxas e seguros descontados ou pagos à parte', () => cu.descontado + cu.parte, false, false);
      poe('Valor que sobrou para você', () => S.liquido); poe('Custo total: pago menos o que sobrou', r => r.total - S.liquido, true);
      const cet = r => Modelo.cet(S, r); if (vs.every(([, r]) => cet(r) != null)) { poe('Custo efetivo ao mês', r => pct(cet(r) * 100)); poe('Custo efetivo ao ano', r => pct(Modelo.anual(cet(r)))); }
    }
    poe(S.consorcio ? 'Lances e amortizações do bolso, incluídos no total' : 'Amortizações, incluídas no total', r => r.extra - r.embutido, false, false);
    if (S.kHoje) { poe('Já pago', r => r.fluxo.slice(0, S.kHoje + 1).reduce((x, y) => x + y, 0)); poe('Falta pagar', r => Modelo.restante(r, S.kHoje).total); }
    if (S.consorcio && c.consorcio.contemplacao != null) { poe('Crédito na contemplação', () => S.credito); poe('Crédito líquido do lance embutido', r => S.credito - r.embutido, false, true); }
    poe('Primeira parcela', r => r.linhas[pagar]?.parcela ?? 0); poe('Última parcela', r => ult(r)?.parcela ?? 0);
    poe('Parcelas', r => String(Math.max(0, r.meses - pagar))); if (pagar) poe('Meses de carência', r => String(Math.min(pagar, r.meses))); poe('Fim', r => mesAno(S.base + r.meses));
    if (vs.length > 1) { const b = vs[0][1]; poe('Economia', r => r === b ? '–' : enc(b) - enc(r), true); poe('Parcelas a menos', r => r === b ? '–' : String(b.meses - r.meses)); }
    return { vs, l };
  }
  function encher(t, cab, linhas) {
    const h = cria('thead'), b = cria('tbody'), tr = (cs, tag, forte) => { const r = cria('tr', forte ? 'forte' : ''); cs.forEach((v, i) => { const e = cria(i && tag !== 'th' ? 'td' : 'th', cab[i] === 'Com a simulação' ? 'sim' : '', typeof v === 'number' ? brl(v) : v); if (e.tagName === 'TH') e.scope = tag === 'th' ? 'col' : 'row'; r.append(e); }); return r; };
    h.append(tr(cab, 'th')); linhas.forEach(l => b.append(tr([l.nome, ...l.v], 'td', l.forte))); t.replaceChildren(h, b);
  }
  function quadro() {
    const { vs, l } = linhasQuadro(); encher($('quadro'), ['', ...vs.map(v => v[0])], l);
    $('n-quadro').textContent = S.doInicio ? (S.consorcio ? 'Do início ao fim do grupo.' : 'Contrato inteiro, da 1ª à última parcela.') : `A partir do extrato de ${dataBR(S.c.extrato.em)}. Informe o valor financiado para ver o contrato inteiro.`;
  }
  function sistemas() {
    const cons = S.consorcio; $('k-sistemas').hidden = !(cons || ehSim(rascunho)) || !S.doInicio; if ($('k-sistemas').hidden) return;
    const c = S.c, cet = N(rascunho.cet, true), i = cons ? (cet || 0) / 100 : S.i, base = S.original;
    const fin = sac => cons ? Modelo.simular({ saldo: c.valor, i, n: c.total, sac }) : Modelo.montar({ ...c, sistema: sac ? 'sac' : 'price', taxa: i * 100, taxaTipo: 'mes', parcela: null, planos: [], feitas: [], extrato: null }, hoje()).original;
    const rs = [...(cons ? [base] : []), fin(false), fin(true)], v = f => rs.map(f), custo = r => r.total - c.valor;
    $('t-sistemas').textContent = cons ? 'Consórcio e financiamento' : 'Price e SAC';
    encher($('s-tabela'), ['', ...(cons ? ['Consórcio'] : []), 'Price', 'SAC'], [
      { nome: 'Primeira parcela', v: v(r => r.linhas[S.carencia.pagar]?.parcela ?? 0) }, { nome: 'Última parcela', v: v(r => r.linhas[r.meses - 1].parcela) },
      { nome: cons ? 'Custo: taxas e reajustes, ou juros' : 'Juros e encargos', v: v(custo) }, { nome: 'Total pago', v: v(r => r.total), forte: true },
      { nome: 'Custo sobre o crédito', v: v(r => pct(custo(r) / c.valor * 100)) }, { nome: 'Por ano, simples', v: v(r => pct(custo(r) / c.valor * 100 / (c.total / 12))) }]);
    $('s-nota').textContent = cons ? `Mesmo crédito e prazo, sem lances. CET de ${num(cet || 0, 2)}% ao mês = ${pct(Modelo.anual(i))} ao ano. No financiamento o dinheiro sai na hora; no consórcio, na contemplação.` : '';
  }

  // ---------- quitação ----------
  function quitacao() {
    const tx = premissas(), banco = N(rascunho.quitacao), valor = banco > 0 ? banco : S.saldo;
    if (document.activeElement !== $('cdi')) $('cdi').value = rende.cdi || texto(IX.cdi);
    if (document.activeElement !== $('pct')) $('pct').value = rende.pct;
    $('isento').checked = rende.isento;
    $('cdi-dica').textContent = rende.cdi ? `Banco Central hoje: ${pct(IX.cdi)}. Apague para voltar a ele.` : IX.aoVivo ? 'CDI do Banco Central.' : `CDI de ${IX.data}; o Banco Central não respondeu.`;
    $('q-dica').textContent = banco > 0 ? `Saldo calculado: ${brl(S.saldo)}.` : `Vazio: usa o saldo calculado, ${brl(S.saldo)}.`;
    if (S.quitado) { $('q-tabela').replaceChildren(); $('q-notas').replaceChildren(cria('li', '', 'Contrato quitado.')); return; }
    const cols = [['Quitar hoje', Modelo.quitar(S, valor, tx)]]; if (S.simulado) cols.push(['Com a simulação', Modelo.adiantar(S, tx)]);
    const v = f => cols.map(c => f(c[1])), fim = mesAno(S.base + S.atual.meses);
    encher($('q-tabela'), ['', ...cols.map(c => c[0])], [
      { nome: 'Dinheiro usado', v: v(q => q.usado) }, { nome: 'Deixa de pagar', v: v(q => q.evita), forte: true },
      { nome: 'Custo da dívida ao ano', v: v(q => q.custoAno == null || q.fim < 12 && S.consorcio ? '–' : pct(q.custoAno)) }, { nome: 'Aplicação ao ano, líquida', v: v(q => pct(q.liquidoAno)) },
      { nome: `Diferença em ${fim}: pagar antes menos aplicar`, v: v(q => q.diferenca), forte: true }, { nome: 'Rendimento em que os dois empatam', v: v(q => q.empate == null ? '–' : num(q.empate, 0) + '% do CDI') }]);
    const notas = ['Pagar antes: as parcelas que deixam de existir são aplicadas. Aplicar: o dinheiro rende e as parcelas seguem.', 'O CDI informado vale até o fim do contrato.'];
    if (S.consorcio) notas.push('Cota não contemplada: quitar não libera o crédito.');
    $('q-notas').replaceChildren(...notas.map(t => cria('li', '', t)));
  }

  // ---------- gráfico ----------
  const SVG = 'http://www.w3.org/2000/svg';
  const forma = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  function escala(topo) { // três linhas de grade em números redondos
    const bruto = Math.max(1, topo) / 3, p10 = Math.pow(10, Math.floor(Math.log10(bruto))), passo = [1, 1.5, 2, 2.5, 5, 10].map(x => x * p10).find(x => x >= bruto);
    return { passo, alto: passo * 3, rotulo: v => v >= 1e6 ? num(v / 1e6, v % 1e6 ? 1 : 0) + ' mi' : v >= 1000 ? num(v / 1000, v % 1000 ? 1 : 0) + ' mil' : num(v, 0) };
  }
  let G = null;
  function grafico(palco = $('palco'), W = palco.clientWidth, H = 240) {
    const papel = palco.id !== 'palco'; if (!W) return;
    const cor = { 'Sem amortizar': 'sem', 'Com a simulação': 'sim' }, E = 58, D = 8, T = 10, B = 24, svg = palco.querySelector('svg');
    const series = versoes().map(([nome, r]) => ({ nome, classe: cor[nome] || 'atual', v: [r.aberto, ...r.linhas.map(l => l.saldo)] })), n = Math.max(...series.map(x => x.v.length)) - 1;
    const { passo, alto, rotulo } = escala(Math.max(...series.flatMap(x => x.v)));
    const x = k => E + (W - E - D) * k / n, y = v => T + (H - T - B) * (1 - v / alto), f = document.createDocumentFragment();
    for (let g = 0; g <= 3; g++) {
      f.append(forma('line', { x1: E, x2: W - D, y1: y(g * passo), y2: y(g * passo), class: 'grade-y' }));
      const t = forma('text', { x: E - 8, y: y(g * passo) + 4, 'text-anchor': 'end' }); t.textContent = rotulo(g * passo); f.append(t);
    }
    const marcas = Math.min(n, Math.max(2, Math.floor((W - E) / 90)));
    for (let g = 0; g <= marcas; g++) {
      const k = Math.round(n * g / marcas), t = forma('text', { x: x(k), y: H - 4, 'text-anchor': g === 0 ? 'start' : g === marcas ? 'end' : 'middle' });
      t.textContent = mesAno(S.base + k); f.append(t);
    }
    if (S.kHoje) f.append(forma('line', { x1: x(S.kHoje), x2: x(S.kHoje), y1: T, y2: H - B, class: 'agora' }));
    series.forEach(s => f.append(forma('path', { class: s.classe, d: s.v.map((q, k) => (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(q).toFixed(1)).join('') })));
    const mira = forma('line', { y1: T, y2: H - B, class: 'mira', visibility: 'hidden' }); f.append(mira);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.replaceChildren(f);
    const chaves = series.map(s => cria('span', 'chave ' + s.classe, s.nome)); if (papel) return chaves;
    $('chaves').replaceChildren(...chaves);
    palco.setAttribute('aria-label', 'Saldo devedor. ' + series.map(s => `${s.nome}: zera em ${mesAno(S.base + s.v.length - 1)}.`).join(' ') + ' Use as setas para ler mês a mês.');
    const base = S.base, car = S.carencia.pagar;
    G = { palco, balao: $('balao'), x, n, mira, W, E, D, k: S.kHoje, ler: k => [cria('span', 'dica', `${mesAno(base + k)}, ${k && k <= car ? 'carência' : 'parcela ' + Math.max(0, k - car)}`), ...series.map(s => { const p = cria('span', 'chave ' + s.classe); p.append(cria('b', '', brl(s.v[k] || 0)), ' ' + s.nome.toLowerCase()); return p; })] };
    $('balao').hidden = true;
  }
  // Mira e balão, no mouse, no toque e no teclado. qual() devolve o gráfico desenhado: G ou I.
  function mirar(G, k) {
    if (!G) return; k = Math.max(0, Math.min(G.n, k)); G.k = k;
    G.mira.setAttribute('x1', G.x(k)); G.mira.setAttribute('x2', G.x(k)); G.mira.setAttribute('visibility', 'visible');
    const b = G.balao; b.replaceChildren(...G.ler(k)); b.hidden = false; G.palco.classList.add('mirando');
    const w = b.offsetWidth; b.style.transform = `translateX(${Math.max(0, Math.min(G.W - w, G.x(k) + (G.x(k) + w + 12 > G.W ? -w - 12 : 12)))}px)`;
  }
  function interagir(palco, qual) {
    const largar = () => { const G = qual(); if (G) { G.mira.setAttribute('visibility', 'hidden'); G.balao.hidden = true; palco.classList.remove('mirando'); } };
    const apontar = ev => { const G = qual(); if (!G) return; const r = palco.getBoundingClientRect(); mirar(G, Math.round((ev.clientX - r.left - G.E) / (G.W - G.E - G.D) * G.n)); };
    palco.addEventListener('pointermove', apontar); palco.addEventListener('pointerdown', apontar);
    palco.addEventListener('pointerleave', largar); palco.addEventListener('blur', largar);
    palco.addEventListener('focus', () => { if (palco.matches(':focus-visible')) mirar(qual(), qual()?.k || 0); });
    palco.addEventListener('keydown', ev => { const G = qual(), p = { ArrowRight: 1, ArrowLeft: -1, PageDown: 12, PageUp: -12, Home: -1e4, End: 1e4 }[ev.key]; if (p && G) { ev.preventDefault(); mirar(G, G.k + p); } });
  }
  const palco = $('palco'); interagir(palco, () => G); interagir($('i-palco'), () => I);
  let larguraI = 0; new ResizeObserver(() => { const w = $('i-palco').clientWidth; if (w && w !== larguraI) { larguraI = w; curva(); } }).observe($('i-palco'));
  new ResizeObserver(() => { if (rascunho && S && aba === 'geral') pedir(); }).observe(palco);

  // ---------- parcelas ----------
  // [chave, título, classe, tipo do campo editável]
  const COLUNAS = [['mes', 'Mês'], ['n', 'Nº'], ['anterior', 'Saldo atual', 'ant'], ['corrPct', 'Correção %', 'corr edita pct', 'pct'], ['correcao', 'Correção', 'corr'], ['juros', 'Juros', 'fin'], ['amort', 'Amortização', 'fin'],
    ['seguro', 'Seguros e tarifas', 'fin seg edita', 'dinheiro'], ['parcela', 'Parcela'], ['extra', 'Amortização extra', 'edita', 'dinheiro'], ['saldo', 'Saldo devedor']];
  const EDITA = { corrPct: 'correcoes', seguro: 'seguros' };
  const titulo = (k, t) => !S.consorcio ? t : { corrPct: 'Reajuste %', correcao: 'Reajuste', extra: 'Lance ou amortização', saldo: 'Novo saldo' }[k] || t;
  function dadosParcelas() {
    const r = S.simulado || S.atual; let antes = r.aberto;
    const l = r.linhas.map(x => { const o = { ...x, n: x.k > S.carencia.pagar ? x.k - S.carencia.pagar : 'Carência', mes: S.base + x.k, anterior: antes, corrPct: antes > 0.005 ? x.correcao / antes * 100 : 0 }; antes = x.saldo; return o; });
    if (r.extraInicial) l.unshift({ k: 0, n: 0, mes: S.base, anterior: r.aberto + r.extraInicial, corrPct: 0, correcao: 0, juros: 0, amort: 0, seguro: 0, parcela: 0, extra: r.extraInicial, saldo: r.aberto });
    return l;
  }
  function porAno(l) {
    const g = new Map();
    l.forEach(x => { const a = Math.floor(x.mes / 12), o = g.get(a); if (!o) g.set(a, { ...x, ano: a, n: x.k ? 1 : 0 }); else { ['correcao', 'juros', 'amort', 'seguro', 'parcela', 'extra'].forEach(k => { o[k] += x[k]; }); o.n += 1; o.saldo = x.saldo; } });
    return [...g.values()];
  }
  const doMes = mes => ({ feitas: rascunho.feitas.filter(x => x.data && Modelo.mesVencido(x.data, diaDe(rascunho)) === mes), unicos: rascunho.planos.filter(x => x.freq === 'uma' && deMes(x.ini) === mes),
    repetem: rascunho.planos.filter(x => x.freq !== 'uma' && !erroPlano(x) && Modelo.ocorrencias({ ...paraPlano(x), pula: [] }, mes).includes(mes)) });
  function tabela() {
    const t = $('tabela'), anual = document.querySelector('[name=visao]:checked').value === 'ano', todas = dadosParcelas(), pagas = todas.filter(x => x.k <= S.kHoje).length;
    const verPagas = $('ver-pagas').checked, l = anual ? porAno(todas) : verPagas ? todas : todas.filter(x => x.k > S.kHoje);
    document.querySelectorAll('.so-mensal').forEach(e => { e.hidden = anual; });
    $('l-pagas').hidden = anual || !pagas; $('l-pagas').lastElementChild.textContent = `Mostrar as ${pagas} já pagas`;
    $('n-tabela').textContent = 'Os campos com fundo são editáveis: ' + (S.consorcio ? 'reajuste e lance ou amortização.' : 'correção, seguros e amortização extra.') + ' Mês já pago entra em “já feitas”; mês futuro, em “simuladas”.';
    t.classList.toggle('cons', S.consorcio); t.classList.toggle('sem-corr', rascunho.indice === 'nenhum' && !Object.keys(rascunho.correcoes).length);
    t.tHead.replaceChildren((() => { const r = cria('tr'); COLUNAS.forEach(([k, nome, cl]) => { const h = cria('th', (cl || '').replace('edita', ''), k === 'mes' && anual ? 'Ano' : k === 'n' && anual ? 'Parcelas' : titulo(k, nome)); h.scope = 'col'; r.append(h); }); return r; })());
    // Reaproveita as linhas: quem está digitando não perde o campo.
    const b = t.tBodies[0], modo = anual ? 'ano' : 'mes'; if (b.dataset.modo !== modo) { b.replaceChildren(); b.dataset.modo = modo; }
    while (b.rows.length > l.length) b.lastElementChild.remove();
    while (b.rows.length < l.length) {
      const r = cria('tr'); r.celulas = COLUNAS.map(([k, , cl, m], i) => { const c = cria(i ? 'td' : 'th', anual ? (cl || '').replace('edita', '') : cl); if (!i) c.scope = 'row'; if (m && !anual) { const e = cria('input'); e.dataset.col = k; e.dataset.m = m; e.inputMode = m === 'pct' ? 'text' : 'decimal'; if (m === 'pct') e.dataset.neg = 1; e.autocomplete = 'transaction-amount'; c.append(e); } r.append(c); return c; }); b.append(r);
    }
    const planosEm = S.simulado;
    l.forEach((x, i) => {
      const r = b.rows[i], paga = x.k <= S.kHoje;
      r.className = anual ? '' : (paga ? 'paga' : 'plano') + (x.k === S.kHoje && x.k ? ' hoje' : '');
      COLUNAS.forEach(([k, nome, , m], j) => {
        const c = r.celulas[j], v = x[k], vazio = !v || Math.abs(v) < 0.005;
        if (m && !anual) {
          const e = c.firstChild; e.dataset.mes = x.mes; if (e === document.activeElement) return;
          e.value = k === 'extra' && vazio ? '' : k === 'corrPct' ? num(v, Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? 2 : 4) : texto(v);
          const g = k === 'extra' && !vazio ? doMes(x.mes) : null, varios = g && g.feitas.length + g.unicos.length > 1;
          e.readOnly = x.k === 0 || !!varios; e.title = varios ? 'Mais de um lançamento no mês. Edite na aba Amortizações.' : ''; e.setAttribute('aria-label', `${titulo(k, nome)}, ${mesAno(x.mes)}`);
        } else c.textContent = k === 'mes' ? (anual ? String(x.ano) : mesAno(v)) : k === 'n' ? String(v) : k === 'corrPct' ? '' : k === 'anterior' || k === 'saldo' ? brl(v) : vazio ? '–' : brl(v);
      });
    });
    const f = cria('tr'); COLUNAS.forEach(([k, , cl], i) => { f.append(cria(i ? 'td' : 'th', (cl || '').replace('edita', ''), !i ? 'Total' : ['correcao', 'juros', 'amort', 'seguro', 'parcela', 'extra'].includes(k) ? brl(l.reduce((s, x) => s + x[k], 0)) : '')); });
    t.tFoot.replaceChildren(f);
  }
  $('tabela').addEventListener('input', ev => {
    const e = ev.target, k = e.dataset.col; if (!k) return; const mes = +e.dataset.mes, chave = paraMes(mes), v = e.value;
    if (EDITA[k]) { if (v === '') delete rascunho[EDITA[k]][chave]; else rascunho[EDITA[k]][chave] = v; pedir(); return; }
    const g = doMes(mes);
    if (!ehSim(rascunho) && mes <= S.base + S.kHoje) { if (g.feitas[0]) g.feitas[0].valor = v; else if (v) rascunho.feitas.push({ data: noDia(mes), valor: v, modo: rascunho.modo, origem: 'proprio' }); }
    else {
      g.repetem.forEach(x => { if (!x.pula.includes(chave)) x.pula.push(chave); }); // o valor digitado substitui o recorrente neste mês
      if (g.unicos[0]) g.unicos[0].valor = v; else if (v) rascunho.planos.push({ valor: v, freq: 'uma', ini: chave, fim: '', modo: rascunho.modo, origem: 'proprio', pula: [] });
    }
    pedir();
  });
  $('tabela').addEventListener('change', ev => { // campo apagado: some o lançamento daquele mês
    if (ev.target.dataset.col !== 'extra' || N(ev.target.value) > 0) return;
    const g = doMes(+ev.target.dataset.mes), fora = new Set([...g.feitas, ...g.unicos].filter(x => !(N(x.valor) > 0)));
    rascunho.feitas = rascunho.feitas.filter(x => !fora.has(x)); rascunho.planos = rascunho.planos.filter(x => !fora.has(x)); pedir();
  });
  $('tabela').addEventListener('keydown', ev => { // Enter e setas andam na coluna, como em planilha
    const p = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[ev.key], e = ev.target; if (!p || !e.dataset.col) return; ev.preventDefault();
    const r = p > 0 ? e.closest('tr').nextElementSibling : e.closest('tr').previousElementSibling; r?.querySelector(`[data-col=${e.dataset.col}]`)?.select();
  });
  $('tabela').addEventListener('focusin', ev => { if (ev.target.dataset.col && !ev.target.readOnly) ev.target.select(); });
  document.querySelectorAll('[name=visao], #ver-pagas').forEach(r => r.addEventListener('change', () => { if (S) tabela(); }));

  // ---------- saída ----------
  const SOMAM = ['correcao', 'juros', 'amort', 'seguro', 'parcela', 'extra'];
  function colunas() {
    const temCorr = rascunho.indice !== 'nenhum' || Object.keys(rascunho.correcoes).length > 0;
    return COLUNAS.filter(([k, , c = '']) => S.consorcio ? !c.includes('fin') : k !== 'anterior').filter(([, , c = '']) => temCorr || !c.includes('corr'));
  }
  $('excel').addEventListener('click', () => {
    if (!S) return; const T = v => ({ v, t: 'titulo' }), { vs, l } = linhasQuadro(), cols = colunas(), ps = dadosParcelas();
    const lanc = [...(ehSim(rascunho) ? [] : rascunho.feitas.filter(x => !erroFeita(rascunho, x)).map(x => ['Feita', { v: x.data, t: 'data' }, 'Uma vez', x])), ...rascunho.planos.filter(x => !erroPlano(x)).map(x => ['Simulada', { v: deMes(x.ini), t: 'mes' }, FREQ_NOME[x.freq], x])];
    const blob = planilha([
      { nome: 'Resumo', larguras: [46, 20, 20, 20], linhas: [[T($('c-nome').textContent), ...vs.map(v => T(v[0]))], ...l.map(x => [x.forte ? T(x.nome) : x.nome, ...x.v.map(v => typeof v === 'number' ? { v, t: x.forte ? 'total' : 'dinheiro' } : /^\d+$/.test(v) ? { v: +v, t: 'int' } : v)])] },
      { nome: 'Parcelas', larguras: cols.map(c => c[0] === 'n' ? 6 : 18), linhas: [cols.map(([k, t]) => T(titulo(k, t))), ...ps.map(x => cols.map(([k]) => typeof x[k] === 'string' ? x[k] : ({ v: x[k], t: k === 'mes' ? 'mes' : k === 'n' ? 'int' : k === 'corrPct' ? 'pct' : 'dinheiro' }))), cols.map(([k], i) => !i ? T('Total') : SOMAM.includes(k) ? { v: ps.reduce((s, x) => s + x[k], 0), t: 'total' } : null)] },
      { nome: 'Amortizações', larguras: [14, 14, 16, 18, 20, 22], linhas: [['Situação', 'Data', 'Frequência', 'Valor', 'Reduz', ...(S.consorcio ? ['Pago com'] : [])].map(T), ...lanc.map(([a, b, c, x]) => [a, b, c, N(x.valor), x.modo === 'prazo' ? 'o prazo' : 'a parcela', ...(S.consorcio ? [x.origem === 'carta' ? 'a carta' : 'recurso próprio'] : [])])] }
    ]);
    const a = cria('a'); a.href = URL.createObjectURL(blob);
    a.download = ($('c-nome').textContent.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'amortizacao') + '.xlsx';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  // Relatório da impressão: documento próprio, montado na hora. A tela não é impressa.
  const COMPOSICAO = ['c1', 'c2', 'c3', 'c4', 'c5'];
  function relatorio() {
    const c = S.c, d = rascunho, cons = S.consorcio, sim = ehSim(d), t = taxas(d, S), partes = [], mes = i => pct(i * 100) + ' ao mês', ano = i => pct(Modelo.anual(i)) + ' ao ano';
    const secao = (titulo, ...filhos) => { const s = cria('section'); s.append(cria('h2', '', titulo), ...filhos); partes.push(s); return s; };
    const ficha = l => { const g = cria('dl', 'r-ficha'); l.filter(x => x && x[1]).forEach(([r, v]) => g.append(item(r, v))); return g; };
    const tab = (cab, linhas, classe = '') => { const t = cria('table', classe); encher(t, cab, linhas); return t; };
    const topo = cria('header'); topo.append(cria('p', 'r-marca', 'Allan Workbench · Amortização'), cria('h1', '', $('c-nome').textContent), cria('p', '', `${TIPOS[d.tipo]}${sim ? ', simulação' : ''}. Posição em ${dataBR(hoje())}.`)); partes.push(topo);

    const destaque = cria('dl', 'r-destaque'); destaque.append(...[...$('faixa').children].map(e => e.cloneNode(true))); partes.push(destaque);
    const indice = d.indice === 'nenhum' ? '' : `${$('indice').selectedOptions[0].textContent}, ${pct(c.indicePct)} ao ano`, car = S.carencia;
    secao('Contrato', ficha(cons ? [['Crédito contratado', brl(c.valor)], ['Parcelas', String(c.total)], ['1ª parcela', dataBR(d.inicio)], ['Reajuste anual', indice], ['1º reajuste', 'parcela ' + c.consorcio.reajusteEm], ['Contemplação', c.consorcio.contemplacao != null && mesAno(c.consorcio.contemplacao)],
      ['Administração', brl(S.taxas.adm)], ['Fundo de reserva', S.taxas.fundo && brl(S.taxas.fundo)], ['Seguro', S.taxas.seguro && brl(S.taxas.seguro)]]
      : [S.doInicio ? ['Valor contratado', brl(c.valor)] : ['Saldo do extrato', brl(c.extrato.saldo)], ['Parcelas', String(S.doInicio ? c.total : c.extrato.restam)], ['Sistema', c.sistema === 'sac' ? 'SAC' : 'Price'], ['Contratação', c.contratado && dataBR(c.contratado)], ['1ª parcela', d.inicio && dataBR(d.inicio)],
        ['Carência', Math.round(car.meses) >= 1 && S.doInicio && `${plural(Math.round(car.meses), 'mês', 'meses')}, juros ${car.pagar ? 'pagos todo mês' : 'somados à dívida'}`], ['Taxa contratada', `${mes(t.contratada)}, ${ano(t.contratada)}`], ['Taxa efetiva, com tudo', t.efetiva != null && `${mes(t.efetiva)}, ${ano(t.efetiva)}`], ['Correção', indice], ['Seguro' + (c.avaliacao && c.seguroMes != null ? ' em ' + mesAno(c.seguroMes) : ' por mês'), c.seguro && brl(c.seguro)], ['Taxa fixa por mês', c.tarifa && brl(c.tarifa)]]));
    const custos = cons || !S.doInicio ? [] : d.custos.filter(valorDe);
    if (custos.length) secao('Taxas e seguros da contratação', tab(['', 'Como foi cobrado', 'Valor'], [...custos.map(x => ({ nome: x.nome || 'Sem nome', v: [{ somado: 'somado à dívida', descontado: 'saiu do valor contratado', parte: 'pago à parte' }[x.como], valorDe(x)] })), { nome: 'Total', v: ['', custos.reduce((s, x) => s + valorDe(x), 0)], forte: true }]));

    const { vs, l } = linhasQuadro(); secao(vs.length > 1 ? 'Comparação' : 'Resumo', tab(['', ...vs.map(v => v[0])], l));
    // Do que é feito o total pago: barras na mesma escala, com os valores na legenda.
    const pecas = r => cons ? [['Carta', c.valor - r.embutido], ['Administração', S.taxas.adm], ['Fundo de reserva', S.taxas.fundo], ['Seguro', S.taxas.seguro], ['Reajustes', r.correcao]]
      : [S.doInicio ? ['Valor que sobrou para você', S.liquido] : ['Saldo do extrato', S.valor], ['Taxas e seguros da contratação', S.custos.somado + S.custos.descontado + S.custos.parte], ['Juros', r.juros + S.jurosCarencia], ['Correção', r.correcao], ['Seguros e tarifas mensais', r.seguros]];
    const barras = cria('div', 'r-barras'), maior = Math.max(...vs.map(([, r]) => pecas(r).reduce((s, x) => s + Math.max(0, x[1]), 0))), usadas = pecas(vs[0][1]).map((_, i) => vs.some(([, r]) => pecas(r)[i][1] > 0.004));
    vs.forEach(([nome, r]) => { const b = cria('div', 'r-barra'); pecas(r).forEach(([, v], i) => { if (v > 0.004) { const p = cria('i', COMPOSICAO[i]); p.style.width = v / maior * 100 + '%'; b.append(p); } }); barras.append(cria('p', '', nome), b); });
    const legenda = tab(['', ...vs.map(v => v[0])], pecas(vs[0][1]).map(([nome], i) => ({ nome, v: vs.map(([, r]) => pecas(r)[i][1]) })).filter((_, i) => usadas[i]));
    [...legenda.tBodies[0].rows].forEach((r, i) => r.cells[0].prepend(cria('i', 'r-cor ' + COMPOSICAO.filter((_, j) => usadas[j])[i])));
    secao('Do que é feito o total pago', barras, legenda);

    const palco = cria('div', 'palco'); palco.append(forma('svg', {})); const chaves = cria('p', 'chaves'); chaves.append(...grafico(palco, 700, 210)); secao('Saldo devedor', chaves, palco);
    const lanc = [...(sim ? [] : d.feitas.filter(x => !erroFeita(d, x)).map(x => ({ nome: 'Já feita', v: [quando('feita', x), valorDe(x)] }))), ...d.planos.filter(x => !erroPlano(x)).map(x => ({ nome: 'Simulada', v: [quando('plano', x), valorDe(x)] }))];
    if (lanc.length) secao(cons ? 'Lances e amortizações' : 'Amortizações', tab(['', 'Quando', 'Valor'], lanc));

    const cols = colunas(), todas = dadosParcelas(), somaDe = (l, k) => l.reduce((s, x) => s + x[k], 0);
    const grade = (l, anual) => { const cs = cols.filter(([k]) => !(anual && k === 'corrPct')); const t = tab(cs.map(([k, nome]) => anual && k === 'mes' ? 'Ano' : anual && k === 'n' ? 'Parcelas' : titulo(k, nome)), [
      ...l.map(x => { const [m, ...v] = cs.map(([k]) => k === 'mes' ? (anual ? String(x.ano) : mesAno(x.mes)) : k === 'n' ? String(x.n) : k === 'corrPct' ? num(x[k], 2) : x[k]); return { nome: m, v }; }), { nome: 'Total', v: cs.slice(1).map(([k]) => SOMAM.includes(k) ? somaDe(l, k) : ''), forte: true }], 'r-parcelas');
      if (!anual) l.forEach((x, i) => { if (x.k <= S.kHoje) t.tBodies[0].rows[i].classList.add('paga'); }); return t; };
    const qual = S.simulado ? ', com a simulação' : '';
    secao('Ano a ano' + qual, grade(porAno(todas), true));
    partes.push(cria('footer', '', 'Cálculo próprio, a partir dos dados informados. Correção e reajustes futuros são projeções. O saldo oficial é o do extrato do credor.'));
    secao('Mês a mês' + qual, ...(S.kHoje ? [cria('p', '', 'Em cinza, as parcelas já vencidas.')] : []), grade(todas, false)).className = 'r-pagina';
    $('relatorio').replaceChildren(...partes);
  }
  let tituloDaPagina = '';
  addEventListener('beforeprint', () => { if (!S) return; relatorio(); document.body.classList.add('imprimindo'); tituloDaPagina = document.title; document.title = 'Amortização - ' + $('c-nome').textContent; }); // o título vira o nome do arquivo
  addEventListener('afterprint', () => { if (!tituloDaPagina) return; document.title = tituloDaPagina; tituloDaPagina = ''; document.body.classList.remove('imprimindo'); $('relatorio').replaceChildren(); });
  $('imprimir').addEventListener('click', () => print());

  // ---------- salvar ----------
  let salvando = false, some = 0, valeAte = ''; // valeAte: 'sair' da tela ou a próxima 'edicao'; vazio, só o tempo encerra
  function barra() {
    const b = $('barra'), ver = mudou() && !exemplo;
    b.classList.toggle('visivel', ver); b.inert = !ver; document.body.classList.toggle('com-barra', ver);
    if (ver && valeAte === 'edicao') calar(); // desfazer agora apagaria o que acabou de ser digitado
    if (!salvando) $('barra-texto').textContent = 'Alterações não salvas';
    $('salvar').disabled = salvando; $('descartar').disabled = salvando;
  }
  function recado(t, desfazer, ate = '') {
    valeAte = ate;
    const r = $('recado'), b = r.querySelector('button'); r.querySelector('span').textContent = t; b.hidden = !desfazer;
    b.onclick = () => { calar(); desfazer(); }; r.inert = false; r.classList.add('visivel'); clearTimeout(some); some = setTimeout(calar, desfazer ? 8000 : 4000);
  }
  function calar() { clearTimeout(some); valeAte = ''; $('recado').classList.remove('visivel'); $('recado').inert = true; }
  $('salvar').addEventListener('click', async () => {
    if (salvando) return;
    const novo = aberto === 'novo' || aberto === 'simular', chave = aberto, id = novo ? crypto.randomUUID() : aberto, d = structuredClone(rascunho), foto = JSON.stringify(d);
    if (!d.apelido.trim()) d.apelido = TIPOS[d.tipo];
    salvando = true; $('barra-texto').textContent = 'Salvando…'; barra();
    try {
      await Dados.gravar({ id, dados: d });
      const i = contratos.findIndex(r => r.id === id); if (i < 0) contratos.push({ id, dados: d }); else contratos[i] = { id, dados: d };
      salvando = false; pendentes.delete(chave);
      if (aberto === chave) { // o usuário pode ter saído ou digitado mais enquanto salvava
        const mexeu = JSON.stringify(rascunho) !== foto;
        original = JSON.stringify(d);
        if (!mexeu) { rascunho.apelido = d.apelido; $('apelido').value = d.apelido; }
        if (novo) { aberto = id; history.replaceState(null, '', '#/c/' + id); acoes(); abrirDocs(); }
        desenhar();
      } else desenharLista();
      recado(Object.values(novos).some(valorDe) ? 'Salvo. A amortização digitada só entra depois de clicar em Adicionar.' : 'Salvo.');
    } catch (e) {
      console.error('Falha ao salvar:', e.message); salvando = false; barra();
      if (mudou()) $('barra-texto').textContent = 'Não foi possível salvar. Tente de novo.'; else recado('Não foi possível salvar.');
    }
  });
  $('descartar').addEventListener('click', () => {
    const d = rascunho; pendentes.delete(aberto); rascunho = JSON.parse(original); preencher(); desenhar();
    recado('Alterações descartadas.', () => { rascunho = d; preencher(); desenhar(); }, 'edicao');
  });
  $('excluir').addEventListener('click', async ev => {
    const i = contratos.findIndex(r => r.id === aberto), r = contratos[i]; if (!r) return;
    ev.target.disabled = true; let docs = [];
    try {
      if (!exemplo) {
        docs = await Dados.documentos(r.id);
        if (docs.length && !confirm(`Excluir também apaga ${plural(docs.length, 'documento', 'documentos')} deste contrato, sem volta. Excluir mesmo assim?`)) return;
        if (docs.length) await Dados.apagarDocumentos(r.id, docs);
        await Dados.apagar(r.id);
      }
    } catch (e) { console.error('Falha ao excluir:', e.message); recado('Não foi possível excluir. O contrato continua salvo.'); if (aberto === r.id) abrirDocs(); return; } finally { ev.target.disabled = false; }
    contratos.splice(i, 1); pendentes.delete(r.id); rascunho = null; location.hash = '#/';
    recado(`“${r.dados.apelido}” excluído.`, docs.length ? null : async () => {
      try { if (!exemplo) await Dados.gravar(r); contratos.splice(i, 0, r); desenharLista(); } catch (e) { console.error('Falha ao desfazer:', e.message); recado('Não foi possível desfazer.'); }
    });
  });
  $('duplicar').addEventListener('click', () => {
    const d = structuredClone(rascunho), chave = d.situacao === 'simulacao' ? 'simular' : 'novo';
    d.apelido = (d.apelido || TIPOS[d.tipo]).slice(0, 52) + ' (cópia)'; pendentes.set(chave, d); location.hash = '#/' + (chave === 'novo' ? 'novo' : 'simular');
  });

  // ---------- campos ----------
  $('form').addEventListener('submit', ev => ev.preventDefault());
  $('v-contrato').addEventListener('input', ev => {
    const t = ev.target, k = t.id;
    if (t.name === 'sistema') rascunho.sistema = t.value; else if (CAMPOS.includes(k)) rascunho[k] = t.value; else return;
    if (k === 'tipo') { // cada tipo tem um padrão de mercado; dá para mudar depois
      rascunho.sistema = t.value === 'imovel' ? 'sac' : 'price';
      rascunho.indice = { imovel: 'tr', consorcio: 'incc', consorcioVeiculo: 'fipe' }[t.value] || 'nenhum';
      document.querySelector(`[name=sistema][value=${rascunho.sistema}]`).checked = true; $('indice').value = rascunho.indice; $('mais').open = rascunho.indice !== 'nenhum';
    }
    if (k === 'tipo' || k === 'indice') { rascunho.indicePct = IX[rascunho.indice] == null ? '' : texto(IX[rascunho.indice]); $('indicePct').value = rascunho.indicePct; }
    if (k === 'seguro' && rascunho.tipo === 'imovel' && !rascunho.seguroMes && S) $('seguroMes').value = rascunho.seguroMes = paraMes(S.base + S.kHoje + 1); // o boleto em mãos costuma ser o próximo
    pedir();
  });
  const guardarRende = () => { lembrarRende(); pedir(); };
  $('pct').addEventListener('input', ev => { rende.pct = ev.target.value; guardarRende(); });
  $('cdi').addEventListener('input', ev => { rende.cdi = ev.target.value; guardarRende(); });
  $('isento').addEventListener('change', ev => { rende.isento = ev.target.checked; guardarRende(); });
  $('limpar-excecoes').addEventListener('click', () => { const a = rascunho.seguros, b = rascunho.correcoes; rascunho.seguros = {}; rascunho.correcoes = {}; pedir(); recado('Valores voltaram ao padrão.', () => { rascunho.seguros = a; rascunho.correcoes = b; pedir(); }, 'sair'); });
  const adiciona = (tipo, x) => { rascunho[tipo + 's'].push(x); const e = linhaLanc(tipo, x); $(tipo + 's').append(e); pedir(); e.querySelector('[data-c=nome]').focus(); };
  $('novo-custo').addEventListener('click', () => adiciona('custo', { nome: '', valor: '', como: 'somado' }));
  $('nova-feita').addEventListener('click', () => incluir('feita')); $('novo-plano').addEventListener('click', () => incluir('plano'));
  $('limpar-planos').addEventListener('click', () => { const l = rascunho.planos; rascunho.planos = []; listas(); pedir(); recado('Simulação limpa.', () => { rascunho.planos = l; listas(); pedir(); }, 'edicao'); });

  // ---------- documentos ----------
  const TAMANHO = 20 * 1024 * 1024;
  let docsDe = null, enviando = false;
  const tamanho = b => b >= 1048576 ? num(b / 1048576, 1) + ' MB' : num(Math.max(1, b / 1024), 0) + ' KB';
  const salvo = () => !exemplo && aberto !== 'novo' && aberto !== 'simular';
  async function abrirDocs(aviso) {
    const id = docsDe = aberto; $('anexar').disabled = !salvo() || enviando;
    if (!aviso) $('docs').replaceChildren();
    if (!salvo()) { $('d-docs').textContent = exemplo ? 'Disponível nos seus contratos.' : 'Salve o contrato para anexar.'; return; }
    if (!aviso) $('d-docs').textContent = 'Carregando…';
    try {
      const l = await Dados.documentos(id); if (docsDe !== id) return; // já abriu outro contrato
      $('docs').replaceChildren(...l.map(x => linhaDoc(id, x)));
      $('d-docs').textContent = aviso || (l.length ? '' : 'Contrato, carta de crédito, apólice, extratos. PDF, imagem, Word ou Excel, até 20 MB. Só você tem acesso.');
    } catch (e) { console.error('Falha ao listar documentos:', e.message); if (docsDe === id) $('d-docs').textContent = 'Não foi possível carregar os documentos.'; }
  }
  function linhaDoc(id, x) {
    const li = cria('li'), abre = cria('button', 'btn-texto doc', x.nome), tira = cria('button', 'btn-texto', 'Excluir'); abre.type = tira.type = 'button';
    abre.addEventListener('click', async () => {
      const w = open('', '_blank'); if (w) w.opener = null; // aberta no clique, senão o navegador bloqueia
      try { const url = await Dados.abrirDocumento(id, x); if (w) w.location = url; else location.href = url; } catch (e) { w?.close(); console.error('Falha ao abrir documento:', e.message); recado('Não foi possível abrir o documento.'); }
    });
    tira.setAttribute('aria-label', 'Excluir ' + x.nome);
    tira.addEventListener('click', async () => {
      if (!confirm(`Excluir “${x.nome}”? Não dá para desfazer.`)) return; tira.disabled = true;
      try { await Dados.apagarDocumentos(id, [x]); li.remove(); if (docsDe === id) abrirDocs('Documento excluído.'); } catch (e) { tira.disabled = false; console.error('Falha ao excluir documento:', e.message); recado('Não foi possível excluir o documento.'); }
    });
    li.append(abre, cria('span', 'dica', tamanho(x.tamanho)), tira); return li;
  }
  $('anexar').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async ev => {
    const id = aberto, fs = [...ev.target.files], falhas = []; ev.target.value = ''; if (!fs.length || enviando || !salvo()) return;
    enviando = true; $('anexar').disabled = true;
    for (const [i, f] of fs.entries()) {
      if (docsDe === id) $('d-docs').textContent = `Enviando ${i + 1} de ${fs.length}…`;
      if (f.size > TAMANHO) { falhas.push(`${f.name}: passa de 20 MB`); continue; }
      if (!Dados.TIPOS_ARQUIVO[f.name.split('.').pop().toLowerCase()]) { falhas.push(`${f.name}: formato não aceito`); continue; }
      try { await Dados.anexar(id, f); } catch (e) { console.error('Falha ao anexar:', e.message); falhas.push(`${f.name}: o envio falhou`); }
    }
    enviando = false; const texto = falhas.length ? 'Não anexado. ' + falhas.join('; ') + '.' : plural(fs.length, 'documento anexado', 'documentos anexados') + '.';
    if (aberto === id) abrirDocs(texto); else { if (rascunho) $('anexar').disabled = !salvo(); recado(texto); }
  });

  // ---------- navegação ----------
  function acoes() { $('duplicar').hidden = $('excluir').hidden = aberto === 'novo' || aberto === 'simular'; }
  function abrir(chave) {
    const novo = chave === 'novo' || chave === 'simular'; let base;
    if (novo) base = limpa({ situacao: chave === 'novo' ? 'andamento' : 'simulacao', inicio: chave === 'novo' ? '' : hoje(), indicePct: texto(IX.tr) });
    else { const r = contratos.find(x => x.id === chave); if (!r) { location.replace('#/'); return; } base = r.dados; }
    aberto = chave; original = JSON.stringify(base); rascunho = pendentes.get(chave) || structuredClone(base); // nunca o mesmo objeto da lista
    $('f-titulo').textContent = ehSim(base) ? 'Dados da simulação' : 'Dados do contrato'; $('ver-pagas').checked = false;
    acoes(); for (const t in zerado) formulario(t, zerado[t]()); preencher(); abrirDocs(); $('v-lista').hidden = true; $('v-contrato').hidden = false;
    mostrarAba(novo || !analisar(rascunho).s ? 'contrato' : 'geral'); scrollTo(0, 0);
    if (novo && !pendentes.has(chave) && matchMedia('(pointer: fine)').matches) $('apelido').focus();
  }
  function rota() {
    if (desenharLista.estado !== 'pronto') return;
    if (rascunho && aberto) { if (mudou() && !exemplo) pendentes.set(aberto, rascunho); else pendentes.delete(aberto); }
    rascunho = null; S = null;
    if (valeAte) calar();
    const h = location.hash, c = h.match(/^#\/c\/(.+)$/);
    if (h === '#/novo' || h === '#/simular') { if (exemplo) sairExemplo(); return abrir(h.slice(2)); }
    if (c) return abrir(decodeURIComponent(c[1]));
    aberto = null; barra(); $('v-contrato').hidden = true; $('v-lista').hidden = false; desenharLista(); scrollTo(0, 0);
  }
  addEventListener('hashchange', rota);
  addEventListener('beforeunload', ev => { if (!exemplo && (mudou() || pendentes.size)) ev.preventDefault(); });
  let reais = [];
  function sairExemplo() { calar(); exemplo = false; contratos = reais; desenharLista(); }
  $('sair-exemplo').addEventListener('click', sairExemplo);
  $('ver-exemplo').addEventListener('click', () => { reais = contratos; exemplo = true; contratos = exemplos(); desenharLista(); });

  async function carregar() {
    desenharLista('carregando');
    try { contratos = (await Dados.listar()).map(r => ({ id: r.id, dados: limpa(r.dados) })); desenharLista('pronto'); rota(); buscarTR(contratos.map(r => r.dados)); }
    catch (e) { console.error('Falha ao carregar:', e.message); desenharLista('erro'); }
  }
  $('tentar').addEventListener('click', carregar);
  if (!CONFIG.MOCK_BRIDGE) getSupabaseClient()?.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { contratos = []; rascunho = null; pendentes.clear(); location.href = CONFIG.PORTAL_URL; } });
  carregar();
  Dados.buscarIndices().then(() => { if (rascunho) pedir(); else desenharLista(); });
})();
