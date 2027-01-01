# Changelog - Amortização

## [0.6.0] - 2027-01-01
### Adicionado
- CDI, percentual da aplicação e isenção de Imposto de Renda no próprio simulador da tela inicial. Se o CDI digitado difere do Banco Central, um botão volta ao oficial. (Autor: Agente de IA Claude Opus 5.6)
- Período no gráfico da tela inicial, quando um contrato dura muito mais que os outros. (Autor: Agente de IA Claude Opus 5.6)
- Total abatido desde o início ou em 12 meses. (Autor: Agente de IA Claude Opus 5.6)
### Alterado
- "E se eu amortizar agora?" diz em cada contrato se é melhor amortizar, melhor rentabilizar ou empate. Passar o mouse ou tocar na barra e na economia explica os números. (Autor: Agente de IA Claude Opus 5.6)
- Menos texto na tela inicial. (Autor: Agente de IA Claude Opus 5.6)
### Corrigido
- Lance do consórcio tem linha própria no total abatido, também quando foi pago com dinheiro próprio. (Autor: Agente de IA Claude Opus 5.6)

## [0.5.0] - 2027-01-01
### Adicionado
- Tela inicial em painel: saldo devedor somado, quanto caiu em 12 meses e de onde veio a queda, próximas parcelas, total que falta pagar e mês da última parcela. (Autor: Agente de IA Claude Opus 5.6)
- Gráfico do saldo de todos os contratos, mês a mês, com o fim de cada um. "Com a simulação" aplica os planos já salvos. (Autor: Agente de IA Claude Opus 5.6)
- "E se eu amortizar agora?": compara o mesmo valor em cada contrato pelo custo ao ano que evita, ao lado da aplicação. Não salva nada. (Autor: Agente de IA Claude Opus 5.6)
### Alterado
- Os contratos passam de cartões para uma tabela, que vira lista em telas estreitas. As simulações continuam em cartões. (Autor: Agente de IA Claude Opus 5.6)

## [0.4.0] - 2026-12-31
### Adicionado
- Taxa contratada e taxa efetiva nos números do topo e na lista de contratos; no consórcio, taxas sobre a carta e carta hoje. (Autor: Agente de IA Claude Opus 5.6)
- PDF em formato de relatório: contrato, comparação, composição do total pago, gráfico, amortizações, ano a ano e mês a mês. (Autor: Agente de IA Claude Opus 5.6)
- Seguro e taxa fixa do boleto em campos separados e à vista. No imobiliário, o seguro pode variar mês a mês com o saldo e o valor do imóvel. (Autor: Agente de IA Claude Opus 5.6)
- TR oficial do Banco Central nos meses já divulgados, inclusive na próxima parcela. (Autor: Agente de IA Claude Opus 5.6)
- Taxa ao ano nominal, além da efetiva, e dia do vencimento quando ele mudou depois da 1ª parcela. (Autor: Agente de IA Claude Opus 5.6)
### Alterado
- Formulário de amortização sempre aberto: "Adicionar" manda para a lista e deixa os campos prontos para a próxima. Cada item pode ser editado ou removido. (Autor: Agente de IA Claude Opus 5.6)
- O topo mostra quanto da próxima parcela é seguro e taxa, ou avisa que eles não foram informados. (Autor: Agente de IA Claude Opus 5.6)
- Topo, abas e cabeçalho das parcelas rolam com a página. (Autor: Agente de IA Claude Opus 5.6)
### Corrigido
- Amortização simulada para um mês futuro não recebe mais o aviso de mês passado. (Autor: Agente de IA Claude Opus 5.6)

## [0.3.0] - 2026-12-31
### Adicionado
- Taxas e seguros da contratação: somados à dívida, descontados do valor ou pagos à parte, com o custo efetivo no quadro. (Autor: Agente de IA Claude Opus 5.6)
- Carência calculada pelas datas, com juros somados à dívida ou pagos todo mês. (Autor: Agente de IA Claude Opus 5.6)
- Consórcio de veículo com reajuste pela FIPE, que aceita queda. (Autor: Agente de IA Claude Opus 5.6)
- Valor da carta hoje e cada reajuste já aplicado, no consórcio. (Autor: Agente de IA Claude Opus 5.6)
- Documentos anexados a cada contrato, em bucket privado do Supabase. (Autor: Agente de IA Claude Opus 5.6)
### Alterado
- Cadastro mais curto: duas datas no lugar de mês e dia; seguro mensal, correção e extrato ficam recolhidos. Contratos antigos são convertidos ao abrir. (Autor: Agente de IA Claude Opus 5.6)
- Na Price, com parcela e taxa informadas, vale a parcela. (Autor: Agente de IA Claude Opus 5.6)
### Corrigido
- Campos numéricos marcados para o navegador não sugerir cartão de crédito. (Autor: Agente de IA Claude Opus 5.6)
- Comparação entre Price e SAC mantém a mesma taxa quando ela vem da parcela. (Autor: Agente de IA Claude Opus 5.6)

## [0.2.0] - 2026-12-30
### Alterado
- Tela refeita com uma rolagem só, abas e quadro resumo; a ferramenta mostra números e não recomenda. (Autor: Agente de IA Claude Opus 5.6)
- Amortizações já feitas separadas das simuladas, também no cadastro. (Autor: Agente de IA Claude Opus 5.6)
- Consórcio refeito: taxas, reajuste, lances, contemplação e comparação com financiamento. (Autor: Agente de IA Claude Opus 5.6)
- CSV trocado por Excel (.xlsx). (Autor: Agente de IA Claude Opus 5.6)
### Adicionado
- Tabela de parcelas editável, campos com formato de dinheiro e acerto pelo extrato do banco. (Autor: Agente de IA Claude Opus 5.6)

## [0.1.0] - 2026-12-30
### Adicionado
- Estrutura base a partir do template do Allan Workbench. (Autor: Agente de IA Claude Opus 5.6)
- Contratos em andamento com saldo estimado para hoje e comparação entre quitar e aplicar. (Autor: Agente de IA Claude Opus 5.6)
- Adiantamentos, simulação com SAC e Price, gráfico, tabela, PDF e CSV. (Autor: Agente de IA Claude Opus 5.6)
- Conta com teste automático, SQL com acesso só do próprio usuário e publicação no GitHub Pages. (Autor: Agente de IA Claude Opus 5.6)
