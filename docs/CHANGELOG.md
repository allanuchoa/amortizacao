# Changelog - Amortização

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
