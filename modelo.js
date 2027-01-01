/*
  modelo.js - A conta, sem tela e sem rede.

  Meses são inteiros (ano * 12 + mês - 1). Percentuais entram como o usuário lê: 12 = 12%.
  Contrato (c):
    tipo       'imovel' | 'veiculo' | 'cdc' | 'consorcio' | 'outro'
    situacao   'andamento' | 'simulacao'     a simulação não anda com o calendário
    sistema    'price' | 'sac'               consórcio é sempre SAC com juro zero
    valor, total, inicio, dia                valor financiado (ou carta), parcelas, mês da 1ª parcela, vencimento
    diaInicio                                dia da 1ª parcela, se o vencimento mudou depois
    taxa, taxaTipo 'ano'|'nominal'|'mes', parcela   nominal = doze vezes a mensal; sem taxa, a parcela descobre a taxa; na Price com as duas, vale a parcela
    custos     [{ valor, como }]             cobrados na contratação: 'somado' à dívida, 'descontado' do valor recebido ou pago à 'parte'
    contratado, carencia                     data 'AAAA-MM-DD' e juros até a 1ª parcela: 'somada' à dívida ou 'paga' todo mês
    consorcio  { adm, fundo, seguro, base, reajusteEm, contemplacao }  taxas em % do crédito, base 'ano' | 'total';
                                             sem adm, a parcela descobre o total das taxas
    seguro, tarifa, seguroEm {mês: R$}       seguro e taxa fixa por mês; a exceção vale pelos dois
    avaliacao, seguroMes                     valor do imóvel e mês do boleto de onde veio o seguro: com eles, o seguro varia mês a mês
    indicePct, corrEm {mês: %}               correção ao ano e exceções mensais; no consórcio, a cada 12 parcelas
    extrato    { saldo, restam, em } | null  número do banco, que substitui o calculado naquela data
    feitas     [{ data, valor, prazo, embutido }]  amortizações já pagas; embutido = lance pago com a própria carta
    planos     [{ valor, freq, ini, fim, prazo, embutido, pula }]  amortizações simuladas, só de hoje em diante
*/
(function (raiz) {
  'use strict';

  var FIM = 0.005;      // saldo abaixo de meio centavo é zero

  // Lê número em pt-BR. Em porcentagem o ponto é decimal; em dinheiro, "11.999" são milhares.
  // Vazio = null, inválido = NaN.
  function lerNumero(texto, porcentagem) {
    var s = String(texto == null ? '' : texto).replace(/R\$|%|\s/g, '');
    if (!s) return null;
    if (porcentagem && s[0] === '-') { var p = lerNumero(s.slice(1), true); return p === null ? NaN : -p; }
    if (!/^\d[\d.,]*$/.test(s)) return NaN;
    var virgula = s.lastIndexOf(','), ponto = s.lastIndexOf('.');
    if (virgula >= 0 && ponto >= 0) {
      s = virgula > ponto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (virgula >= 0) {
      s = s.replace(',', '.');
    } else if (!porcentagem && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    }
    return Number(s);
  }

  var mensal = function (ano) { return Math.pow(1 + ano / 100, 1 / 12) - 1; };
  var taxaMes = function (taxa, tipo) { return tipo === 'mes' ? taxa / 100 : tipo === 'nominal' ? taxa / 1200 : mensal(taxa); };
  var anual = function (mes) { return (Math.pow(1 + mes, 12) - 1) * 100; };

  // ---------- financiamento ----------
  function prestacao(divida, i, n) {
    return i === 0 ? divida / n : divida * i / (1 - Math.pow(1 + i, -n));
  }
  function primeira(saldo, i, n, sac) {
    return sac ? saldo / n + saldo * i : prestacao(saldo, i, n);
  }

  // p: { saldo, i, n, sac, seguro, seguroEm {k}, corr(k) em %, extras: { k: [{ valor, prazo, embutido, depois }] }, ajuste: { k, saldo, resta } }
  // O extra entra depois da parcela k; k = 0 é antes da primeira. Por prazo: mantém a próxima parcela e
  // arredonda o número de meses. Regra conferida com simuladoramortizacao.com.br.
  // exato: mantém a parcela até o fim e deixa a última menor, como no consórcio.
  // carencia: nos primeiros meses só se pagam os juros; n conta as parcelas depois dela.
  // O ajuste troca o saldo pelo do banco; só os extras marcados "depois" descontam dele.
  function simular(p) {
    var saldo = p.saldo, resta = p.n, linhas = [], k = 0, aj = p.ajuste, ajustado = 0, embutido = 0;
    var abater = function (mes, depois) {
      var soma = 0;
      ((p.extras || {})[mes] || []).forEach(function (e) {
        if (saldo <= FIM || !!e.depois !== depois) return;
        var valor = Math.min(e.valor, saldo), alvo = primeira(saldo, p.i, resta, p.sac);
        saldo -= valor; soma += valor; if (e.embutido) embutido += valor;
        if (e.prazo && saldo > FIM) {
          var novo = p.sac ? saldo / (alvo - saldo * p.i)
            : p.i === 0 ? saldo / alvo : -Math.log(1 - saldo * p.i / alvo) / Math.log(1 + p.i);
          resta = p.exato ? novo : Math.max(1, Math.round(novo));
        }
      });
      if (saldo <= FIM) saldo = 0;
      return soma;
    };
    var fecharMes = function (mes) {
      embutido = 0;
      var soma = abater(mes, false);
      if (aj && aj.k === mes) { ajustado = aj.saldo - saldo; saldo = aj.saldo; if (aj.resta != null) resta = aj.resta; }
      return soma + abater(mes, true);
    };
    var inicio = fecharMes(0), aberto = saldo, embInicial = embutido;
    while ((saldo > FIM || (aj && k < aj.k)) && k < 1200) {
      k++;
      var correcao = saldo * (p.corr ? p.corr(k) : 0) / 100, divida = saldo + correcao, juros = divida * p.i;
      var amort = k <= (p.carencia || 0) ? 0 : resta <= 1 ? divida : p.sac ? divida / resta : prestacao(divida, p.i, resta) - juros;
      var seguro = divida <= FIM ? 0 : p.seguroEm && p.seguroEm[k] != null ? p.seguroEm[k] : (typeof p.seguro === 'function' ? p.seguro(k, divida) : p.seguro || 0) + (p.tarifa || 0);
      saldo = divida - amort; if (k > (p.carencia || 0)) resta--;
      if (saldo <= FIM) saldo = 0;
      var extra = fecharMes(k);
      linhas.push({ k: k, correcao: correcao, juros: juros, amort: amort, seguro: seguro,
        parcela: juros + amort + seguro, extra: extra, embutido: embutido, saldo: saldo });
    }
    var soma = function (c) { return linhas.reduce(function (s, l) { return s + l[c]; }, 0); }, emb = soma('embutido') + embInicial;
    return {
      linhas: linhas, meses: linhas.length, juros: soma('juros'), seguros: soma('seguro'), correcao: soma('correcao'),
      extra: soma('extra') + inicio, extraInicial: inicio, aberto: aberto, ajuste: ajustado,
      embutido: emb, total: soma('parcela') + soma('extra') + inicio - emb,
      fluxo: [inicio - embInicial].concat(linhas.map(function (l) { return l.parcela + l.extra - l.embutido; }))
    };
  }

  // ---------- aplicação ----------
  function aliquotaIR(mes) {
    var dias = mes * 365 / 12;
    return dias <= 180 ? 0.225 : dias <= 360 ? 0.20 : dias <= 720 ? 0.175 : 0.15;
  }
  // Quanto R$ 1 aplicado vira em m meses. tx: { cdi, pct, isento }
  // ponytail: CDI constante e 21 dias úteis por mês; curva de juros futura se isso passar a decidir.
  function brutoMes(tx) { return Math.pow(1 + (Math.pow(1 + tx.cdi / 100, 1 / 252) - 1) * tx.pct / 100, 21); }
  function semIR(tx, bruto, m) { return 1 + (bruto - 1) * (tx.isento ? 1 : 1 - aliquotaIR(m)); }
  function fator(tx, m) { return m <= 0 ? 1 : semIR(tx, Math.pow(brutoMes(tx), m), m); }
  // Rendimento líquido em % ao ano, mantido por m meses.
  function liquidoAno(tx, m) { return (Math.pow(fator(tx, m), 12 / m) - 1) * 100; }

  // Patrimônio a mais, no fim do contrato original, de quem segue o fluxo "com" e aplica
  // cada diferença, contra quem segue o "sem".
  function ganho(sem, com, tx) {
    var fim = Math.max(sem.length, com.length) - 1, total = 0, mes = brutoMes(tx), bruto = 1;
    for (var m = fim; m >= 0; m--, bruto *= mes) total += ((sem[m] || 0) - (com[m] || 0)) * semIR(tx, bruto, fim - m);
    return total;
  }

  // Taxa mensal que iguala os pagamentos futuros ao valor pago hoje.
  // Taxa mensal em que pagar por um caminho ou pelo outro custa o mesmo.
  function custoMensal(sem, com) {
    var n = Math.max(sem.length, com.length);
    return raizDe(function (i) {
      for (var s = 0, m = 0; m < n; m++) s += ((sem[m] || 0) - (com[m] || 0)) / Math.pow(1 + i, m);
      return s;
    }, -0.5, 5);
  }
  function raizDe(f, lo, hi) {
    var a = f(lo), b = f(hi);
    if (!isFinite(a) || !isFinite(b) || (a > 0) === (b > 0)) return null;
    for (var n = 0; n < 60; n++) {
      var meio = (lo + hi) / 2;
      if ((f(meio) > 0) === (a > 0)) lo = meio; else hi = meio;
    }
    return (lo + hi) / 2;
  }

  // ---------- contrato ----------
  function ultimoDia(ano, mes) { return new Date(ano, mes, 0).getDate(); }
  // Mês do último vencimento até a data 'AAAA-MM-DD', inclusive.
  function mesVencido(data, dia) {
    var p = data.split('-').map(Number), m = p[0] * 12 + p[1] - 1;
    return p[2] >= Math.min(dia, ultimoDia(p[0], p[1])) ? m : m - 1;
  }

  // Tempo entre a contratação e um mês antes da 1ª parcela. somar: meses de juros que entram na dívida; pagar: meses só de juros.
  function carencia(c) {
    if (!c.contratado || c.inicio == null || c.tipo === 'consorcio') return { meses: 0, somar: 0, pagar: 0 };
    var p = c.contratado.split('-').map(Number), m = Math.max(0, c.inicio + Math.min(c.diaInicio || c.dia, 30) / 30 - (p[0] * 12 + p[1] - 1) - Math.min(p[2], 30) / 30 - 1);
    return c.carencia === 'paga' ? { meses: m, somar: 0, pagar: Math.round(m) } : { meses: m, somar: m, pagar: 0 };
  }

  // Ponto de partida da conta: a contratação ou, sem o valor financiado, o extrato.
  function resolver(c) {
    var consorcio = c.tipo === 'consorcio', sac = consorcio || c.sistema === 'sac', doInicio = c.valor != null;
    var n = doInicio ? c.total : c.extrato && c.extrato.restam;
    if (!n || (doInicio && c.inicio == null) || (consorcio && !doInicio)) return null;
    var encargos = (c.seguro || 0) + (c.tarifa || 0), taxas = null, saldo = doInicio ? c.valor : c.extrato.saldo, car = doInicio ? carencia(c) : { meses: 0, somar: 0, pagar: 0 }, custos = { somado: 0, descontado: 0, parte: 0 };
    if (doInicio && !consorcio) (c.custos || []).forEach(function (x) { custos[x.como] += x.valor; });
    saldo += custos.somado;
    if (consorcio) {
      var t = c.consorcio, vezes = c.valor / 100 * (t.base === 'total' ? 1 : n / 12);
      if (t.adm == null && c.parcela == null) return null;
      taxas = { adm: (t.adm || 0) * vezes, fundo: (t.fundo || 0) * vezes, seguro: (t.seguro || 0) * vezes };
      if (t.adm == null) taxas.adm = c.parcela * n - c.valor - taxas.fundo - taxas.seguro;
      if (taxas.adm < 0) return { impossivel: true };
      saldo += taxas.adm + taxas.fundo + taxas.seguro;
    }
    var cheia = function (t) { return saldo * Math.pow(1 + t, car.somar); }; // dívida com os juros da carência
    var i = consorcio ? 0 : c.taxa == null || (doInicio && !sac && c.parcela != null) ? null : taxaMes(c.taxa, c.taxaTipo);
    if (i == null) {
      if (c.parcela == null) return null;
      i = raizDe(function (t) { return primeira(cheia(t), t, n, sac) + encargos - c.parcela; }, 0, 1);
      if (i == null) return { impossivel: true };
    }
    return { saldo: cheia(i), jurosCarencia: cheia(i) - saldo, carencia: car, custos: custos, i: i, n: n, sac: sac, taxas: taxas, doInicio: doInicio, base: doInicio ? c.inicio - 1 - car.pagar : mesVencido(c.extrato.em, c.dia),
      calculada: primeira(cheia(i), i, n, sac) + encargos };
  }

  function porParcela(mapa, base) {
    var r = {};
    Object.keys(mapa || {}).forEach(function (m) { r[m - base] = mapa[m]; });
    return r;
  }
  function correcao(c, base) {
    var pct = c.indicePct || 0, mes = mensal(pct) * 100, exc = porParcela(c.corrEm, base);
    return function (k) {
      if (exc[k] != null) return exc[k];
      return c.tipo !== 'consorcio' ? mes : k >= c.consorcio.reajusteEm && (k - c.consorcio.reajusteEm) % 12 === 0 ? pct : 0;
    };
  }

  // Seguro habitacional: uma parte (danos ao imóvel) segue o valor de avaliação corrigido; o resto
  // (morte e invalidez) segue o saldo. A divisão sai do seguro de um boleto. Conferido com extrato da Caixa.
  // ponytail: 0,0066% é a taxa da Caixa para danos ao imóvel; vira campo se outro banco destoar.
  var DANOS = 0.000066;
  function seguroVariavel(c, p, base, atual) {
    var k = c.seguroMes == null ? 0 : c.seguroMes - base, l = atual.linhas[k - 1];
    if (!(c.avaliacao > 0) || !(c.seguro > 0) || !l) return c.seguro;
    var indice = [1], danos = function (m) { for (var j = indice.length; j <= m; j++) indice[j] = indice[j - 1] * (1 + p.corr(j) / 100); return c.avaliacao * DANOS * indice[m]; };
    var vida = (c.seguro - danos(k)) / (saldoEm(atual, k - 1) + l.correcao);
    return vida < 0 ? c.seguro : function (m, divida) { return danos(m) + vida * divida; };
  }

  // Meses em que um lançamento { freq: 'uma'|'mes'|'ano'|'bienal', ini, fim, pula } acontece.
  function ocorrencias(l, ate) {
    var p = { mes: 1, ano: 12, bienal: 24 }[l.freq], r = [], fim = !p ? l.ini : l.fim == null ? ate : Math.min(ate, l.fim);
    for (var m = l.ini; m <= fim; m += p || 1) if ((l.pula || []).indexOf(m) < 0) r.push(m);
    return r;
  }

  // O contrato inteiro em até três versões: "original" (sem amortizar), "atual" (com o que já foi
  // pago e o extrato) e "simulado" (atual mais os planos).
  function montar(c, hoje) {
    var r = resolver(c);
    if (!r || r.impossivel) return r;
    var base = r.base, e = c.extrato, ajuste = null, extras = {}, planos = {}, temPlano = false;
    var p = { saldo: r.saldo, i: r.i, n: r.n, sac: r.sac, exato: c.tipo === 'consorcio', carencia: r.carencia.pagar, seguro: c.seguro, tarifa: c.tarifa, seguroEm: porParcela(c.seguroEm, base), corr: correcao(c, base) };
    var por = function (alvo, k, x) { (alvo[k] = alvo[k] || []).push(x); };
    if (r.doInicio && e) ajuste = { k: mesVencido(e.em, c.dia) - base, saldo: e.saldo, resta: e.restam };
    (c.feitas || []).forEach(function (f) {
      var k = mesVencido(f.data, c.dia) - base, depois = !!e && f.data > e.em;
      if (k < 0 && c.contratado && f.data >= c.contratado) k = 0; // paga durante a carência somada: entra no começo da conta
      if (k < 0 || (!r.doInicio && !depois)) return; // o extrato já considera
      por(extras, k, { valor: f.valor, prazo: f.prazo, embutido: f.embutido, depois: depois });
    });
    p.seguro = seguroVariavel(c, p, base, simular(Object.assign({}, p, { extras: extras, ajuste: ajuste })));
    var original = simular(p), atual = simular(Object.assign({}, p, { extras: extras, ajuste: ajuste }));
    var kHoje = c.situacao === 'simulacao' ? 0 : Math.min(atual.meses, Math.max(0, mesVencido(hoje, c.dia) - base));
    Object.keys(extras).forEach(function (k) { planos[k] = extras[k].slice(); });
    (c.planos || []).forEach(function (l) {
      ocorrencias(l, base + atual.meses).forEach(function (m) {
        if (m - base < kHoje) return;
        por(planos, m - base, { valor: l.valor, prazo: l.prazo, embutido: l.embutido, depois: true }); temPlano = true;
      });
    });
    var simulado = temPlano ? simular(Object.assign({}, p, { extras: planos, ajuste: ajuste })) : null;
    if (simulado && simulado.extra - atual.extra < FIM) simulado = null;
    var s = { c: c, base: base, kHoje: kHoje, i: r.i, calculada: r.calculada, doInicio: r.doInicio, valor: r.saldo, jurosCarencia: r.jurosCarencia, carencia: r.carencia, custos: r.custos, consorcio: c.tipo === 'consorcio',
      original: original, atual: atual, simulado: simulado };
    s.saldo = saldoEm(atual, kHoje);
    s.quitado = s.saldo <= FIM;
    s.liquido = r.doInicio ? c.valor - r.custos.descontado - r.custos.parte : null;
    if (s.consorcio) {
      var kc = c.consorcio.contemplacao == null ? null : c.consorcio.contemplacao - base;
      s.taxas = r.taxas; s.credito = s.carta = c.valor; s.reajustes = [];
      for (var k = 1; k <= Math.min(kc == null ? kHoje : kc, r.n); k++) { // a carta acompanha o reajuste até a contemplação
        s.credito *= 1 + p.corr(k) / 100;
        if (k <= kHoje) { s.carta = s.credito; if (p.corr(k)) s.reajustes.push({ mes: base + k, pct: p.corr(k), carta: s.carta }); }
      }
    }
    return s;
  }
  // Custo efetivo ao mês: a taxa que iguala o que foi recebido a tudo que se paga.
  function cet(s, r) {
    if (!s.doInicio || s.consorcio || !(s.liquido > 0)) return null;
    return raizDe(function (i) { return r.fluxo.reduce(function (t, v, k) { return t + v / Math.pow(1 + i, k + s.carencia.somar); }, -s.liquido); }, -0.5, 5);
  }
  function saldoEm(r, k) { return k < 1 ? r.aberto : k > r.meses ? 0 : r.linhas[k - 1].saldo; }
  // Do mês k em diante: o que falta pagar em uma versão do contrato.
  function restante(r, k) {
    var f = r.linhas.slice(k), soma = function (c) { return f.reduce(function (s, l) { return s + l[c]; }, 0); };
    return { meses: f.length, proxima: f.length ? f[0].parcela : 0, encargos: soma('juros') + soma('correcao') + soma('seguro'),
      total: soma('parcela') + soma('extra') - soma('embutido') };
  }

  // Pagar antes ou aplicar, só em números. valor = quanto o banco pede para quitar hoje.
  function quitar(s, valor, tx) {
    var fluxo = [0].concat(s.atual.fluxo.slice(s.kHoje + 1)), fim = fluxo.length - 1;
    return numeros(fluxo, [valor], tx, { usado: valor, evita: restante(s.atual, s.kHoje).total - valor, fim: fim });
  }
  function adiantar(s, tx) {
    var k = s.kHoje, extra = function (r) { return r.fluxo[k]; };
    var sem = [0].concat(s.atual.fluxo.slice(k + 1)), com = [extra(s.simulado) - extra(s.atual)].concat(s.simulado.fluxo.slice(k + 1));
    return numeros(sem, com, tx, { usado: s.simulado.extra - s.simulado.embutido - s.atual.extra + s.atual.embutido, evita: s.atual.total - s.simulado.total, fim: Math.max(sem.length, com.length) - 1 });
  }
  // Um valor pago junto com a próxima parcela, reduzindo o prazo, sem contar os planos salvos. Sem efeito, devolve null.
  function amortizarAgora(c, valor, hoje, tx) {
    var s = montar(Object.assign({}, c, { planos: [] }), hoje);
    if (!s || s.impossivel || s.quitado || !(valor > 0)) return null;
    var mes = s.base + s.kHoje + 1;
    s = montar(Object.assign({}, c, { planos: [{ valor: valor, freq: 'uma', ini: mes, fim: null, prazo: true, pula: [] }] }), hoje);
    if (!s.simulado) return null;
    var r = adiantar(s, tx);
    r.menos = s.atual.meses - s.simulado.meses; r.quita = s.simulado.meses <= s.kHoje + 1;
    return r;
  }
  // De onde veio a queda do saldo nos últimos n meses: lances, amortizações e o resto (parcelas menos
  // correção, e o acerto do extrato). Contrato mais novo que isso conta desde o começo.
  // No consórcio, o que foi pago até a contemplação é lance, com a carta ou com dinheiro próprio.
  function queda(s, n) {
    var de = Math.max(0, s.kHoje - n), inicial = s.kHoje <= n ? s.atual.extraInicial : 0, kc = !s.consorcio ? -1 : s.c.consorcio.contemplacao == null ? Infinity : s.c.consorcio.contemplacao - s.base;
    var extras = inicial, lances = kc >= 0 ? inicial : 0;
    s.atual.linhas.slice(de, s.kHoje).forEach(function (l) { extras += l.extra; lances += l.k <= kc ? l.extra : l.embutido; });
    var total = saldoEm(s.atual, de) + inicial - s.saldo;
    return { total: total, lances: lances, amortizado: extras - lances, parcelas: total - extras };
  }
  function numeros(sem, com, tx, r) {
    r.liquidoAno = liquidoAno(tx, Math.max(1, r.fim));
    var custo = custoMensal(sem, com);
    r.custoAno = custo == null ? null : anual(custo);
    r.diferenca = ganho(sem, com, tx);
    r.empate = raizDe(function (pct) { return ganho(sem, com, { cdi: tx.cdi, pct: pct, isento: tx.isento }); }, 0, 400);
    return r;
  }

  raiz.Modelo = { lerNumero: lerNumero, mensal: mensal, taxaMes: taxaMes, anual: anual, simular: simular, fator: fator, ganho: ganho,
    resolver: resolver, carencia: carencia, cet: cet, montar: montar, saldoEm: saldoEm, restante: restante, quitar: quitar, adiantar: adiantar, amortizarAgora: amortizarAgora, queda: queda,
    ocorrencias: ocorrencias, mesVencido: mesVencido, ultimoDia: ultimoDia };
  if (typeof module !== 'undefined') module.exports = raiz.Modelo;
})(typeof window !== 'undefined' ? window : globalThis);
