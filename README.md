# Amortização

Contratos em andamento, com as amortizações que já foram feitas e as que você quer testar. Ferramenta do Allan Workbench.

- **Contratos:** imobiliário, veículo, CDC e consórcio. O saldo avança sozinho até a data da visita.
- **Amortizações já feitas e simuladas:** listas separadas. As feitas descontam do saldo; as simuladas aparecem ao lado do contrato atual.
- **Quadro resumo:** sem amortizar, atual e com a simulação.
- **Parcelas:** tabela mês a mês editável (amortização, seguro e correção) e visão anual.
- **Consórcio:** taxas, reajuste anual, lances (próprio e embutido), contemplação e comparação com financiamento.
- **Boleto:** seguro, taxa fixa e TR oficial entram na parcela; no imobiliário, o seguro varia mês a mês.
- **Contratação e carência:** taxas e seguros cobrados na contratação, carência e custo efetivo.
- **Documentos:** arquivos anexados a cada contrato, com acesso só do dono.
- **Quitação:** os números de pagar antes e de aplicar, lado a lado. A ferramenta não recomenda.
- **Saída:** Excel (.xlsx) e relatório em PDF, pela impressão do navegador.

## Rodar

HTML, CSS e JavaScript puros, sem instalação. Sirva a pasta com qualquer servidor estático e abra `index.html` em `localhost`: login e Supabase ficam desligados, e os dados vão para o `localStorage`.

```bash
node teste/modelo.test.js
```

## Publicar

1. Envie para a branch `main`; o GitHub Actions roda o teste e publica só o que a página usa.
2. Rode `sql/setup.sql` no SQL Editor do Supabase. Pode rodar de novo sem risco.

Mais em [docs/PRD.md](docs/PRD.md) e [docs/AGENTS.md](docs/AGENTS.md).
