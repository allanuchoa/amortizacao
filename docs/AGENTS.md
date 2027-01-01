# Diretrizes para Agentes de IA - Amortização

As regras gerais (stack, SSO, estados de tela, SQL idempotente) são as do template do Allan Workbench: HTML, CSS e JavaScript puros, sem framework, bundler ou biblioteca visual.

## 1. Escopo e dados
* Atue só nesta pasta.
* **Repositório público.** Nunca escreva números reais de contratos, nomes, e-mails, caminhos locais ou chaves privadas. Os exemplos em `app.js` são fictícios.
* Tabela `public.amortizacao_contratos`: uma linha por contrato, com os campos em `dados` como foram digitados. A RLS exige vínculo com a ferramenta **e** `user_id = auth.uid()`.
* Documentos no bucket privado `amortizacao`, em `usuário/contrato/momento.nome` (nome em base64url). Só o dono lê, anexa e apaga; não há tabela de documentos.
* Em produção, nenhum valor de contrato vai para o `localStorage`: todas as ferramentas do GitHub Pages dividem a mesma origem. Lá ficam só as premissas da aplicação (CDI, percentual e isenção).

## 2. Arquivos
| Arquivo | Papel |
|---|---|
| `modelo.js` | Conta. Funções puras: não leem tela, rede nem data atual |
| `dados.js` | Supabase, armazenamento local de teste e índices do Banco Central |
| `planilha.js` | Gera o .xlsx, sem biblioteca |
| `app.js` | Tela |
| `teste/modelo.test.js` | Conferência da conta |

## 3. Regras de cálculo
1. Taxa mensal composta. Correção antes dos juros. Valor extra depois da parcela.
2. Reduzir o prazo preserva a próxima parcela e arredonda o número de meses.
3. Consórcio: juro zero, saldo inicial = crédito + taxas, parcela = saldo ÷ restantes, reajuste a cada 12 parcelas a partir da informada (padrão 13ª). O prazo após o lance não é arredondado.
4. Carência somada: a dívida cresce por meses fracionados até um mês antes da 1ª parcela. Carência paga: linhas só de juros antes da 1ª parcela, e a base da conta recua.
5. Meses são inteiros: `ano * 12 + mês - 1`.

## 4. Regras de tela
* O rascunho nunca divide objeto com a lista salva; senão "Descartar" deixa de funcionar.
* Texto do usuário entra só por `textContent`.
* A ferramenta mostra números. Não escreva recomendação nem veredito, salvo a tag do simulador da tela inicial, pedida pelo usuário.
* Amortização feita e simulada nunca se misturam: `feitas` altera o saldo, `planos` só a coluna da simulação (verde).
* Uma rolagem só na página. A tabela atualiza no lugar para não perder o campo em edição.
* Campo numérico leva `data-m` (`dinheiro`, `pct` ou `inteiro`); o formato é aplicado em um único ponto do `app.js`.
* Todo campo com `data-m` leva `autocomplete="transaction-amount"`: "off" não impede o Chrome de sugerir cartão. Evite rótulos como "número" e "vencimento".
* No painel inicial, a cor segue o contrato, em ordem fixa. Só quatro cores passam no teste de daltonismo; do quinto em diante, cinza e "Outros". Não crie nem repita cores.
* Exportação em .xlsx, nunca CSV.

## 5. Mudanças
Mexeu na conta: atualize o teste e rode `node teste/modelo.test.js`. Toda alteração entra no `CHANGELOG.md`.
