// node teste/modelo.test.js
const assert = require('node:assert');
const M = require('../modelo.js');
const perto = (a, b, folga, nome) => assert(Math.abs(a - b) <= folga, `${nome}: ${a} deveria ser ${b}`);
const todos = (a, b, v) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, x) => [a + x, v]));
const i12 = M.mensal(12);

// 1. Resultados lidos em simuladoramortizacao.com.br (30/12/2026): R$ 300 mil, 12% a.a.
const e = (valor, prazo) => [{ valor, prazo }];
const um = () => 1;
[ // nome, parâmetros, parcelas, juros, total
  ['SAC', { sac: true }, 12, 18503.15, 318503.15],
  ['Price', {}, 12, 18823.44, 318823.44],
  ['SAC 30 mil prazo', { sac: true, extras: { 3: e(30000, true) } }, 11, 16154.67, 316154.67],
  ['SAC 45 mil prazo', { sac: true, extras: { 3: e(45000, true) } }, 10, 14660.19, 314660.19],
  ['SAC 30 mil parcela', { sac: true, extras: { 3: e(30000, false) } }, 12, 17079.83, 317079.83],
  ['Price 30 mil prazo', { extras: { 3: e(30000, true) } }, 11, 16416.92, 316416.92],
  ['Price 30 mil parcela', { extras: { 3: e(30000, false) } }, 12, 17382.20, 317382.20],
  ['SAC 360 400/mês', { sac: true, n: 360, extras: todos(1, 360, e(400, true)) }, 200, 292984.09, 592984.09],
  ['SAC 360 500/mês', { sac: true, n: 360, extras: todos(1, 360, e(500, true)) }, 179, 268198.16, 568198.16],
  ['Price 360 400/mês', { n: 360, extras: todos(1, 360, e(400, true)) }, 227, 391895.39, 691895.39],
  ['Price 360 500/mês', { n: 360, extras: todos(1, 360, e(500, true)) }, 207, 350785.92, 650785.92],
  ['SAC correção', { sac: true, corr: um }, 12, 19390.85, 339624.06],
  ['Price correção, taxa e extra', { corr: um, seguro: 50, extras: { 3: e(30000, true) } }, 11, 17171.07, 335638.07],
  ['Price correção só na 2', { corr: k => k === 2 ? 1 : 0 }, 12, 18983.21, 321745.99],
  ['Extra maior que o saldo', { sac: true, extras: { 3: e(400000, true) } }, 3, 7828.25, 307828.25],
  ['Prazo e parcela', { sac: true, extras: { 2: e(30000, true), 5: e(30000, false) } }, 11, 14897.40, 314897.40],
].forEach(([nome, p, meses, juros, total]) => {
  const r = M.simular({ saldo: 300000, i: i12, n: 12, ...p });
  assert.equal(r.meses, meses, nome);
  perto(r.juros, juros, 0.02, nome + ' juros'); perto(r.total, total, 0.02, nome + ' total');
});
perto(M.simular({ saldo: 300000, i: 0, n: 3 }).total, 300000, 0.01, 'juro zero');

// 2. Contrato em andamento, da primeira parcela até hoje.
const jan26 = 2026 * 12, hoje = '2026-12-30';
const base = { tipo: 'veiculo', situacao: 'andamento', sistema: 'price', valor: 60000, taxa: 1.8, taxaTipo: 'mes', parcela: null, total: 48, inicio: jan26, dia: 10, seguro: 0, indicePct: 0 };
const s = M.montar(base, hoje);
assert.equal(s.kHoje, 12); perto(s.saldo, s.original.linhas[11].saldo, 0.001, 'saldo após 12 parcelas');
assert.equal(s.simulado, null); assert.equal(M.montar(base, '2027-03-15').kHoje, 15);
assert(M.montar(base, '2040-01-01').quitado, 'termina quitado');
assert.equal(M.montar({ ...base, taxa: null }, hoje), null, 'sem taxa nem parcela, não inventa');
perto(M.resolver({ ...base, taxa: null, seguro: 50, parcela: s.calculada + 50 }).i, 0.018, 1e-9, 'descobre a taxa');
assert(M.resolver({ ...base, taxa: null, parcela: 100 }).impossivel);
assert.equal(M.mesVencido('2027-02-28', 31), 2027 * 12 + 1, 'dia 31 vence em 28/02');

// 3. Amortização feita muda o atual; a simulada só muda o simulado.
const feita = { data: '2026-06-15', valor: 8000, prazo: true };
const f = M.montar({ ...base, feitas: [feita] }, hoje);
const direto = M.simular({ saldo: 60000, i: 0.018, n: 48, extras: { 6: e(8000, true) } });
perto(f.atual.total, direto.total, 0.001, 'feita entra depois da 6ª parcela');
assert(f.saldo < s.saldo && f.original.total === s.original.total);
assert.equal(M.montar({ ...base, feitas: [{ ...feita, data: '2026-06-09' }] }, hoje).atual.linhas[4].extra, 8000, 'antes do vencimento, conta no mês anterior');
const plano = { valor: 500, freq: 'mes', ini: jan26 + 12, fim: null, prazo: true };
const pl = M.montar({ ...base, feitas: [feita], planos: [plano] }, hoje);
perto(pl.atual.total, f.atual.total, 0.001, 'plano não mexe no atual');
assert(pl.simulado.total < pl.atual.total && pl.simulado.meses < pl.atual.meses);
assert.equal(M.montar({ ...base, planos: [{ ...plano, freq: 'uma', ini: jan26 + 5 }] }, hoje).simulado, null, 'plano vencido e não confirmado não conta');
assert.deepEqual(M.ocorrencias({ freq: 'ano', ini: 12, fim: null, pula: [24] }, 40), [12, 36]);

// 4. Extrato do banco: substitui o saldo e só desconta o que veio depois dele.
const ex = { saldo: 40000, restam: 30, em: '2026-10-20' };
const x = M.montar({ ...base, extrato: ex, feitas: [feita, { ...feita, data: '2026-10-25', valor: 1000 }] }, hoje);
perto(x.atual.linhas[9].saldo, 39000, 0.001, 'extrato menos a amortização posterior');
const so = M.montar({ ...base, valor: null, extrato: ex, feitas: [feita, { ...feita, data: '2026-10-25', valor: 1000 }] }, hoje);
perto(so.saldo, x.saldo, 0.001, 'só com o extrato, o saldo é o mesmo');
assert.equal(so.kHoje, 2);

// 5. Todo real pago tem um destino, com tudo ligado ao mesmo tempo.
const cheio = M.montar({ ...base, seguro: 30, seguroEm: { [jan26 + 14]: 0 }, indicePct: 4, corrEm: { [jan26 + 3]: 0.9 }, extrato: ex, feitas: [feita], planos: [plano] }, hoje);
[cheio.original, cheio.atual, cheio.simulado].forEach(r => perto(r.total, 60000 + r.juros + r.correcao + r.seguros + r.ajuste, 0.01, 'soma do quadro'));
assert.equal(cheio.simulado.linhas[14].seguro, 0); perto(cheio.original.linhas[3].correcao, cheio.original.linhas[2].saldo * 0.009, 0.001, 'correção do mês');

// 6. Consórcio: sem juros, reajuste só no mês do aniversário.
const regras = { adm: 1.5, fundo: 0.3, seguro: 0.2, base: 'ano', reajusteEm: 13, contemplacao: null };
const carta = { tipo: 'consorcio', situacao: 'andamento', valor: 100000, parcela: null, total: 120, inicio: jan26, dia: 10, indicePct: 6, consorcio: regras };
const cons = M.montar(carta, hoje), par = r => r.linhas.map(l => l.parcela);
perto(cons.taxas.adm, 15000, 0.001, '1,5% ao ano por 10 anos'); perto(par(cons.atual)[0], 1000, 0.001, '(crédito + taxas) / prazo');
perto(par(cons.atual)[11], 1000, 0.001); perto(par(cons.atual)[12], 1060, 0.001, 'reajuste na 13ª'); perto(par(cons.atual)[24], 1123.6, 0.001, 'e na 25ª');
perto(cons.atual.linhas[12].correcao, 108000 * 0.06, 0.001, 'reajuste sobre o saldo');
perto(M.montar({ ...carta, consorcio: { ...regras, adm: 15, fundo: 3, seguro: 2, base: 'total' } }, hoje).atual.total, cons.atual.total, 0.001, 'taxas no total ou ao ano');
perto(M.montar({ ...carta, parcela: 1000, consorcio: { ...regras, adm: null, fundo: null, seguro: null } }, hoje).taxas.adm, 20000, 0.001, 'taxa pela parcela');
const lance = { data: '2026-06-10', valor: 30000, prazo: true, embutido: false };
const comLance = M.montar({ ...carta, feitas: [lance], consorcio: { ...regras, contemplacao: jan26 + 13 } }, hoje);
perto(par(comLance.atual)[7], 1000, 0.001, 'lance no prazo mantém a parcela'); perto(comLance.credito, 106000, 0.001, 'carta reajustada na contemplação');
const duas = M.montar({ ...carta, corrEm: { [jan26 + 24]: -5 } }, '2028-01-15');
perto(duas.carta, 100000 * 1.06 * 0.95, 0.001, 'carta hoje, com o reajuste real de um ano'); assert.deepEqual(duas.reajustes.map(x => x.mes), [jan26 + 12, jan26 + 24]);
assert.equal(M.montar(carta, '2026-12-30').carta, 100000, 'antes do 1º aniversário não muda');
assert.equal(comLance.atual.meses, 90, '30 mil cortam 30 parcelas de mil');
perto(comLance.atual.total, 120000 + comLance.atual.correcao, 0.01);
const emb = M.montar({ ...carta, feitas: [{ ...lance, embutido: true }] }, hoje);
perto(emb.atual.total, comLance.atual.total - 30000, 0.01, 'lance embutido não sai do bolso');

// 7. Quitar ou aplicar.
const tx = { cdi: 13.65, pct: 100 }, q = M.quitar(s, s.saldo, tx);
perto(q.custoAno, M.anual(0.018), 0.001, 'custo = taxa do contrato'); assert(q.diferenca > 0);
const b = M.montar({ ...base, taxaTipo: 'ano', taxa: 6 }, hoje), qb = M.quitar(b, b.saldo, tx);
assert(qb.diferenca < 0); perto(M.quitar(b, b.saldo, { cdi: 13.65, pct: qb.empate }).diferenca, 0, 0.01, 'no empate, zero');
const livre = { cdi: 13.65, pct: 100, isento: true }, rende = M.fator(livre, 1);
let quita = 0, aplica = b.saldo;
b.atual.fluxo.slice(13).forEach(v => { quita = quita * rende + v; aplica *= rende; });
perto(M.quitar(b, b.saldo, livre).diferenca, quita - aplica, 0.01, 'confere mês a mês');
const tudo = M.montar({ ...base, planos: [{ valor: 1e6, freq: 'uma', ini: jan26 + 11, prazo: true }] }, hoje);
perto(M.adiantar(tudo, tx).diferenca, q.diferenca, 0.01, 'adiantar tudo hoje = quitar');

// 8. Taxas na contratação e carência (números fictícios).
const ini = { ...base, valor: 100000, taxa: 2, total: 24, inicio: jan26 + 3, contratado: '2026-01-10' }; // 1ª parcela 3 meses depois
const custos = [{ valor: 3000, como: 'somado' }, { valor: 1000, como: 'descontado' }, { valor: 500, como: 'parte' }];
const cap = M.montar({ ...ini, carencia: 'somada', custos }, hoje);
perto(cap.valor, 103000 * 1.02 ** 2, 0.001, 'taxa somada e dois meses de juros na dívida'); assert.equal(cap.liquido, 98500);
perto(cap.original.total, 103000 + cap.jurosCarencia + cap.original.juros, 0.01); assert.equal(cap.original.meses, 24);
const paga = M.montar({ ...ini, carencia: 'paga', custos: [custos[1]] }, hoje), lp = paga.original.linhas;
assert.equal(paga.original.meses, 26); assert.equal(paga.base, jan26);
perto(lp[0].parcela, 2000, 0.001, 'na carência paga só os juros'); perto(lp[1].saldo, 100000, 0.001); perto(lp[2].parcela, lp[25].parcela, 0.001);
perto(M.cet(M.montar({ ...ini, carencia: 'paga' }, hoje), paga.original), 0.02, 1e-9, 'sem taxas, o custo efetivo é o juro');
assert(M.cet(paga, paga.original) > 0.02 && M.cet(cap, cap.original) > 0.02, 'taxas encarecem');
perto(M.resolver({ ...ini, carencia: 'somada', taxa: 9, parcela: cap.calculada, custos }).i, 0.02, 1e-9, 'na Price, a parcela informada manda');
const naCar = M.montar({ ...ini, carencia: 'paga', feitas: [{ data: '2026-02-15', valor: 10000, prazo: false }] }, hoje).atual.linhas;
perto(naCar[1].parcela, 1800, 0.001, 'amortizar na carência reduz os juros'); assert.equal(naCar.length, 26);
assert(M.montar({ ...ini, carencia: 'somada', feitas: [{ data: '2026-01-20', valor: 10000, prazo: false }] }, hoje).saldo < cap.saldo, 'amortização na carência não se perde');
assert.equal(M.carencia({ ...ini, contratado: '2026-03-10' }).meses, 0); assert.equal(M.lerNumero('-3,5', true), -3.5);
assert(M.montar({ ...carta, indicePct: -4 }, hoje).atual.linhas[12].parcela < 1000, 'FIPE em queda reduz a parcela');

// 9. Boleto de financiamento imobiliário: taxa nominal, taxa fixa e seguro que varia (números fictícios).
perto(M.taxaMes(12, 'nominal'), 0.01, 1e-12); perto(M.taxaMes(1, 'mes'), 0.01, 1e-12); perto(M.anual(M.taxaMes(9, 'ano')), 9, 1e-9);
const casa = { ...base, tipo: 'imovel', sistema: 'sac', taxa: 12, taxaTipo: 'nominal', parcela: null, valor: 200000, total: 200, seguro: 50, tarifa: 25, indicePct: 1.2 };
const fixo = M.montar(casa, hoje), ref = fixo.kHoje + 1, muda = M.montar({ ...casa, avaliacao: 300000, seguroMes: fixo.base + ref }, hoje), segs = muda.atual.linhas.map(l => l.seguro - 25);
perto(fixo.atual.linhas[0].seguro, 75, 1e-9, 'sem avaliação, seguro constante mais a taxa'); perto(segs[ref - 1], 50, 1e-9, 'no mês do boleto, o valor do boleto');
assert(segs[ref] < 50 && segs[ref - 2] > 50, 'cai com o saldo'); assert(segs[segs.length - 1] > 300000 * 0.000066, 'a parte do imóvel fica até o fim');
const abate = M.montar({ ...casa, avaliacao: 300000, seguroMes: fixo.base + ref, planos: [{ valor: 50000, freq: 'uma', ini: fixo.base + ref, prazo: true }] }, hoje);
assert(abate.simulado.linhas[ref].seguro < abate.atual.linhas[ref].seguro, 'amortizar reduz o seguro');
perto(M.montar({ ...casa, avaliacao: 300000, seguroMes: fixo.base + ref, seguroEm: { [fixo.base + 3]: 80 } }, hoje).atual.linhas[2].seguro, 80, 1e-9, 'valor digitado no mês manda');
assert.equal(M.carencia({ ...casa, contratado: '2025-12-10', diaInicio: 10, dia: 25 }).meses, M.carencia({ ...casa, contratado: '2025-12-10', dia: 10 }).meses, 'mudar o vencimento não cria carência');

// 10. Painel: amortizar agora e de onde veio a queda do saldo.
{
  const cdi = { cdi: 12, pct: 100, isento: false }, seco = { ...base, tipo: 'cdc', sistema: 'price', taxa: 2, taxaTipo: 'mes', parcela: null, valor: 50000, total: 48, seguro: 0, tarifa: 0, indicePct: 0 };
  const sSeco = M.montar(seco, hoje), ag = M.amortizarAgora(seco, 5000, hoje, cdi);
  perto(ag.custoAno, M.anual(0.02), 0.5, 'sem taxas nem correção, evita o juro do contrato'); assert(ag.menos > 0 && ag.evita > 0 && !ag.quita);
  const tudo = M.amortizarAgora(seco, 1e6, hoje, cdi); assert(tudo.quita, 'valor acima da dívida quita'); perto(tudo.usado, sSeco.atual.linhas[sSeco.kHoje].saldo, 0.01, 'e usa só o que falta');
  assert.equal(M.amortizarAgora(seco, 0, hoje, cdi), null);
  assert.equal(M.amortizarAgora({ ...seco, planos: [{ valor: 900, freq: 'mes', ini: sSeco.base + sSeco.kHoje + 1, fim: null, prazo: true }] }, 5000, hoje, cdi).evita, ag.evita, 'planos salvos não entram');
  const paga1 = [{ data: '2026-02-20', valor: 4000, prazo: true }], sQ = M.montar({ ...seco, feitas: paga1 }, hoje), q = M.queda(sQ, 1200);
  perto(q.amortizado, 4000, 1e-9); perto(q.lances, 0, 1e-9); perto(q.total, 50000 - sQ.saldo, 0.01, 'contrato novo conta desde o começo'); perto(q.amortizado + q.lances + q.parcelas, q.total, 1e-9);
  const cota = (contemplacao, embutido) => M.queda(M.montar({ ...carta, consorcio: { ...regras, contemplacao }, feitas: [{ data: '2026-06-20', valor: 3000, prazo: true, embutido }] }, hoje), 1200);
  perto(cota(null, true).lances, 3000, 1e-9); perto(cota(jan26 + 5, false).lances, 3000, 1e-9, 'lance com dinheiro próprio também é lance');
  perto(cota(jan26 + 4, false).amortizado, 3000, 1e-9, 'depois da contemplação é amortização'); perto(cota(jan26 + 4, true).lances, 3000, 1e-9);
  perto(M.queda(M.montar({ ...carta, feitas: [{ data: '2026-06-20', valor: 3000, prazo: true }] }, hoje), 3).lances, 0, 1e-9, 'fora do período não conta');
}

// 11. Leitura de números.
[['11.999', 11999], ['11.999,50', 11999.5], ['1500', 1500], ['', null]].forEach(([t, v]) => assert.equal(M.lerNumero(t), v));
assert.equal(M.lerNumero('1.8', true), 1.8); assert(Number.isNaN(M.lerNumero('abc')));
console.log('Conta conferida.');
