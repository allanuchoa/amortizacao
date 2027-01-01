# PRD - Amortização

## 1. O que a ferramenta faz
Mostra a situação de cada contrato e o efeito de cada amortização. Mostra números e deixa os campos editáveis; não recomenda nem dá veredito, com uma exceção pedida pelo usuário: a tag do simulador da tela inicial. A decisão é do usuário.

## 2. Uso
Uso próprio. Os contratos são cadastrados uma vez e consultados de tempos em tempos. Ao abrir, as parcelas vencidas são consideradas pagas e o saldo é calculado para hoje. Nada é gravado sem clicar em Salvar.

## 3. Entradas
- **Contrato:** valor sem taxas, quantidade de parcelas, datas da contratação e da 1ª parcela, Price ou SAC, parcela ou taxa, seguros mensais e índice de correção. Na Price, com parcela e taxa, vale a parcela.
- **Taxas e seguros da contratação:** cada item foi somado à dívida, descontado do valor contratado ou pago à parte. Entram no custo efetivo.
- **Carência:** sai das duas datas. Os juros foram somados à dívida ou pagos todo mês; neste caso, a quantidade de parcelas não inclui a carência.
- **Documentos:** PDF, imagem, Word ou Excel, até 20 MB, depois de salvar o contrato. Excluir o contrato apaga os documentos.
- **Consórcio:** crédito, administração, fundo de reserva e seguro (por ano ou no total), reajuste e em que parcela ele começa, contemplação. No de veículo, a variação da FIPE é informada à mão, porque muda por modelo. Sem a taxa de administração, ela é calculada pela parcela.
- **Já feitas:** data, valor, se reduziu prazo ou parcela e, no consórcio, se saiu da carta. Não aceita data futura.
- **Simuladas:** uma vez, todo mês, todo ano ou a cada dois anos. Um plano com mês vencido só conta depois de "Já fiz".
- **Extrato (opcional):** saldo e parcelas restantes informados pelo banco. A conta segue a partir dele, e a diferença aparece no quadro.
- **Tabela de parcelas:** o valor digitado num mês pago vira amortização feita; num mês futuro, simulada, e substitui a recorrente daquele mês.

## 4. Quitação
Os dois caminhos partem do mesmo dinheiro e terminam na data final do contrato.
- **Pagar antes:** cada parcela que deixa de existir é aplicada.
- **Aplicar:** o dinheiro rende, e as parcelas continuam sendo pagas com a renda do mês.

O rendimento é um percentual do CDI, já descontado o IR regressivo, salvo se marcado como isento.

## 5. Tela inicial
Soma os contratos em andamento; quitados, incompletos e simulações de financiamento ficam fora da soma.
- **Abatido:** amortizações, lances e parcelas menos a correção, desde o início ou em 12 meses. No consórcio, todo pagamento extra até o mês da contemplação é lance, com a carta ou com dinheiro próprio; sem esse mês informado, todos são.
- **Período do gráfico:** se o maior salto entre dois términos seguidos passa de 1,6 vez, o gráfico abre até o término anterior ao salto. O outro botão mostra tudo.
- **Com a simulação:** aplica os planos salvos ao gráfico, ao total que falta pagar e às datas de término.
- **E se eu amortizar agora?:** um valor pago junto com a próxima parcela, reduzindo o prazo, sem os planos salvos. Não altera contratos. Cada linha considera o valor inteiro naquele contrato. A barra é o custo da dívida ao ano; o risco, o rendimento líquido da aplicação no mesmo prazo. A tag compara os dois: "Melhor amortizar", "Melhor rentabilizar" ou, abaixo de 0,5 ponto, "Empate". A economia é o que as parcelas eliminadas somariam, menos o valor pago. CDI e IR são os mesmos da aba Quitação.
- **Custo ao ano da tabela:** o que R$ 10.000 (ou o saldo, se menor) evitariam naquele contrato, pela mesma conta.

## 6. Limites conhecidos
- CDI, TR, IPCA e INCC futuros são projeções: o valor atual repetido até o fim. A correção também é repetida no passado; o extrato ou a edição mês a mês corrige.
- Ao reduzir o prazo, a parcela é mantida e os meses são arredondados. O banco pode recalcular de outro jeito; o extrato acerta a diferença.
- Juros dos dias entre a última parcela e hoje não entram.
- Consórcio não contemplado: quitar não libera o crédito. A venda da carta contemplada não é calculada.
- Não considera multa, atraso nem troca de taxa no meio do contrato.

## 7. Fontes
Banco Central, séries SGS 4389 (CDI), 226 (TR), 195 (poupança), 433 (IPCA) e 192 (INCC). Sem resposta, vale o último número gravado em `dados.js`, e a tela informa a data do CDI.

## 7. Fora desta versão
Histórico de taxas dos bancos, artigos e comparação entre dois contratos salvos.
