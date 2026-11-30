# TesteNovaDashboard: nova dashboard com o banco atual

Cópia do projeto Anzen-Tech com a dashboard nova (ReajusteDaDashboard/DashPedro) funcionando com as leituras reais do banco.
**O banco não muda em nada:** nenhuma tabela, nenhum INSERT novo. A API só faz SELECT, e a dat-acqu-ino só grava leituras (como já fazia).

## Como rodar

1. **Site (VM):** `npm start` nesta pasta (porta 3333, igual ao original; não rode os dois juntos).
   Se a pasta `Anzen-Tech` inteira estiver na VM, ela usa o `node_modules` da pasta de cima; se não, rode `npm install` antes.
2. **API do Arduino (host):** em `arduino/dat-acqu-ino` desta pasta, `npm install` (uma vez) e `npm start`.
3. Faça login e abra a dashboard.

## O que é real e o que é simulado

- **Real (banco):** os 10 sensores da tabela `sensor` (INSERT do script) e as leituras da `leituraSensor`.
  O sensor 1 é o do Arduino; os sensores 2 a 10 recebem leituras simuladas pela dat-acqu-ino (`valor real × fator`).
- **Simulado (navegador):** as cozinhas. Elas ficam no `localStorage`, como na versão do Pedro, e cada uma guarda quais sensores tem:

| Cozinha | Sensores |
|---|---|
| Cozinha 1 | 1 (real), 2, 3 |
| Cozinha 2 | 4, 5 |
| Cozinha 3 | 6, 7, 8 |
| Cozinha 4 | 9, 10 |

  Adicionar, renomear e remover cozinha mexe só nessa lista. Uma cozinha nova recebe os 2 sensores que estão em menos cozinhas
  (como só existem 10 sensores, ela repete sensores de outra cozinha).

## Filtros

- **Período:** Tempo real (últimos 3 min, ponto a cada segundo), Últimas 24 h, Hoje, Ontem (por minuto), 7 dias (por hora),
  30 dias (a cada 4 h) e Personalizado (De/Até + Aplicar). Cada ponto do gráfico é o MAIOR ppm daquele intervalo.
- **Sensor:** mostra só um sensor no gráfico e no histórico.
- **Histórico:** todos, só críticos, só atenção, só ativos.

## Arquivos alterados (só nesta cópia)

| Arquivo | Mudança |
|---|---|
| `public/dashboard/dashboard.html` | Visão geral: lista das cozinhas, pesquisa e "Adicionar cozinha" (atualiza a cada 0,5 s) |
| `public/dashboard/cozinhas.html` | Painel da cozinha: filtros, KPIs por sensor, gráfico, histórico com filtro e medidas |
| `public/dashboard/configuracoes.html` | Adicionar, renomear e remover cozinhas |
| `public/js/cozinhas-store.js` | Store do Pedro + sensores de cada cozinha + chamadas à API |
| `public/css/dashboard-style.css` | CSS do Pedro + pequenos ajustes (estado "sem leitura", N sensores, filtros) |
| `src/routes/leituras.js`, `src/controllers/leituraController.js`, `src/models/leituraModel.js` | Rotas novas `/leituras/atuais` e `/leituras/periodo` (só SELECT; a rota antiga continua) |
| `arduino/dat-acqu-ino/main.js` | `SENSORES_SIMULADOS` vai do sensor 2 ao 10 (antes era 2 e 3) |
