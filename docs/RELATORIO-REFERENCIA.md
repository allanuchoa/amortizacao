# Relatório técnico: simuladoramortizacao.com.br

Analisado no navegador em 30/12/2026. Serve de base para a ferramenta do Allan Workbench.

## 1. Para que serve

Simula um financiamento ou empréstimo parcela a parcela e responde: **quanto economizo, e quando termino de pagar, se eu adiantar dinheiro?** Compara o contrato original com o mesmo contrato mais as amortizações extras.

## 2. Entradas

| Campo | Regra |
|---|---|
| Valor do financiamento | R$ 1.000 a R$ 1 bilhão |
| Data de início | Mês e ano. A parcela 1 vence no mês seguinte |
| Sistema | SAC (parcela cai) ou Price (parcela fixa) |
| Taxa de juros | Anual de 0 a 800% ou mensal de 0 a 20% |
| Quantidade de parcelas | 1 a 420 |

Um botão ao lado da taxa abre uma tabela de referência com 5 bancos e 6 modalidades (fonte: Banco Central, 05/2026).

## 3. Ajustes depois da primeira simulação

* **Amortizar:** valor, parcelas e tipo (**por prazo** ou **por parcela**). As parcelas usam o formato `3,7,12-15,20`. Há um gerador de sequência ("começando em X, a cada Y, até Z"). Cada lançamento vira um cartão que pode ser editado ou excluído. O código prevê aviso de conflito quando duas amortizações caem na mesma parcela (não testado).
* **Taxas/Seguros:** valor fixo de R$ 1 a R$ 10.000 nas parcelas escolhidas.
* **Correção:** um percentual anual de TR/IPCA, digitado e aplicado a todas as parcelas, ou um percentual mensal em parcelas escolhidas.

## 4. Resultados

1. **Frase-resumo:** mês de quitação, parcelas eliminadas, economia e total pago.
2. **Dois quadros lado a lado** (sem e com amortização): valor financiado, total pago, total amortizado, juros, taxas, correção, número de parcelas, primeira e última parcela, data final.
3. **Três gráficos por cenário:** pizza (financiado, juros, taxas, correção), barras empilhadas (composição de cada parcela) e linhas (parcela e amortização mensal).
4. **Tabela detalhada:** mensal ou anual, sem ou com amortização, com colunas configuráveis: mês, dívida, correção, taxa de correção, dívida corrigida, juros, amortização mensal, taxas, parcela, amortização extra e saldo.
5. **Baixar simulação:** botão com ícone de PDF, gerado no servidor. Não baixei o arquivo.

Páginas auxiliares: histórico de juros por banco, histórico de TR/IPCA/poupança e conversor de taxa anual/mensal.

## 5. Como a conta funciona

O cálculo roda **no servidor** e não é visível. As regras abaixo foram deduzidas dos resultados e reimplementadas em `modelo.js`: **16 de 16 cenários conferem** em número de parcelas, juros e total pago, incluindo contratos de 360 meses.

Em cada mês `k`, com saldo `S`, taxa mensal `i` e `r` parcelas restantes:

1. Taxa mensal: `i = (1 + anual)^(1/12) − 1` (composta, não dividida por 12).
2. Correção: `D = S × (1 + correção do mês)`. Vem antes dos juros.
3. Juros: `J = D × i`.
4. Amortização: SAC usa `D / r`; Price usa a parcela recalculada sobre `D` e `r`, menos `J`.
5. Parcela: `J + amortização + taxas/seguros`.
6. A amortização extra sai do saldo **depois** da parcela, limitada ao saldo que resta.
7. **Por parcela:** mantém `r`; as próximas parcelas caem.
8. **Por prazo:** calcula a próxima parcela `P` que seria paga sem o extra e procura o prazo que a mantém:
   * SAC: `r = arredonda(S / (P − S × i))`
   * Price: `r = arredonda(−ln(1 − S × i / P) / ln(1 + i))`

Os centavos só são arredondados na exibição. Por causa do arredondamento do prazo, a parcela pode mudar um pouco para cima ou para baixo.

### Valores de conferência (R$ 300.000, 12% a.a.)

| Cenário | Parcelas | Juros | Total pago |
|---|---|---|---|
| SAC, 12 meses | 12 | 18.503,15 | 318.503,15 |
| Price, 12 meses | 12 | 18.823,44 | 318.823,44 |
| SAC, 30 mil após a 3ª, por prazo | 11 | 16.154,67 | 316.154,67 |
| SAC, 30 mil após a 3ª, por parcela | 12 | 17.079,83 | 317.079,83 |
| SAC, 360 meses, 500/mês por prazo | 179 | 268.198,16 | 568.198,16 |
| Price, 360 meses, 500/mês por prazo | 207 | 350.785,92 | 650.785,92 |

## 6. Arquitetura do site

* Servidor ASP.NET (deduzido do nome dos arquivos) com Bootstrap, jQuery, Chart.js, Google Analytics e Cloudflare.
* Cada ajuste envia o formulário inteiro ao servidor, que devolve o HTML pronto. Sem internet ou sem o site, nada funciona.
* O endereço da página guarda só os seis campos iniciais. Amortizações, taxas e correções não estão nele.

## 7. Limitações encontradas

* **Dados parados:** em 30/12/2026, os juros por banco terminam em 05/2026 e a TR em 04/2026.
* TR/IPCA é um número digitado; o histórico do próprio site não alimenta a simulação.
* A correção aceita de −800% a 800%, mas a mensagem de erro fala em −20% a 20%.
* Não vi como salvar simulações, comparar SAC com Price na mesma tela, incluir FGTS ou partir de um contrato já em andamento.
* Não informa o custo efetivo (CET) nem compara amortizar com deixar o dinheiro aplicado.

## 8. Encaixe no workbench

**Viável, sem impedimento técnico.**

| Necessidade | Situação |
|---|---|
| Cálculo | Cabe em um `modelo.js` puro, testável com `node`, como no Como Pagar |
| Tela | HTML, CSS e JavaScript do template, tema escuro, sem build |
| Login e menu | Já vêm no template (portal e Supabase) |
| TR, IPCA e poupança | API do Banco Central (séries 226, 433 e 195) respondeu a uma chamada feita do navegador |
| PDF | A impressão do navegador resolve, sem servidor |
| Publicação | Repositório próprio no GitHub Pages e cadastro via `sql/setup.sql` |

O código, os textos e a marca do site não serão copiados: só as regras de cálculo, que são matemática financeira padrão.
