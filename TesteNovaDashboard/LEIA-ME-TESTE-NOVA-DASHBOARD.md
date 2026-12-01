# TesteNovaDashboard: nova dashboard com o banco atual

Cópia do projeto Anzen-Tech com a dashboard nova (ReajusteDaDashboard/DashPedro) funcionando com as leituras reais do banco.
**Única mudança no banco:** a tabela nova `cozinha` (idCozinha, nome, dataCadastro, fkEstabelecimento), onde ficam as cozinhas cadastradas na dashboard. As outras tabelas não mudam. A dat-acqu-ino só grava leituras (como já fazia).

## Como rodar

0. **Banco (uma vez):** rode `src/database/script-tabela-cozinha.sql` no MySQL da VM. Ele só cria a tabela `cozinha` e cadastra Cozinha 1 a 4 no estabelecimento 1.
   (O `script-tabelas.sql` desta pasta também já tem a tabela; o original ficou em `script-tabelas-backup-2026-12-01.sql`.)
1. **Site (VM):** `npm start` nesta pasta (porta 3333, igual ao original; não rode os dois juntos).
   Se a pasta `Anzen-Tech` inteira estiver na VM, ela usa o `node_modules` da pasta de cima; se não, rode `npm install` antes.
2. **API do Arduino (host):** em `arduino/dat-acqu-ino` desta pasta, `npm install` (uma vez) e `npm start`.
3. Faça login (de novo, se já estava logado: o login agora guarda o `ID_ESTABELECIMENTO`) e abra a dashboard.

## O que é real e o que é simulado

- **Real (banco):** os 10 sensores da tabela `sensor` (INSERT do script) e as leituras da `leituraSensor`.
  O sensor 1 é o do Arduino; os sensores 2 a 10 recebem leituras simuladas pela dat-acqu-ino (`valor real × fator`).
- **Real (banco):** as cozinhas. Ficam na tabela `cozinha`, ligadas ao estabelecimento do usuário logado (`fkEstabelecimento`).
  Adicionar, renomear e remover cozinha fazem INSERT, UPDATE e DELETE nessa tabela pela rota `/cozinhas`.
- **Simulado (navegador):** quais sensores pertencem a cada cozinha (a tabela `sensor` não mudou). A divisão é calculada sempre igual:

| Cozinha | Sensores |
|---|---|
| idCozinha 1 | 1 (real), 2, 3 |
| idCozinha 2 | 4, 5 |
| idCozinha 3 | 6, 7, 8 |
| idCozinha 4 | 9, 10 |

  Uma cozinha nova recebe os 2 sensores que estão em menos cozinhas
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
| `public/js/cozinhas-store.js` | Store do Pedro + sensores de cada cozinha + chamadas à API (cozinhas vêm da tabela `cozinha`, não mais do localStorage) |
| `src/routes/cozinhas.js`, `src/controllers/cozinhaController.js`, `src/models/cozinhaModel.js` | Rota `/cozinhas`: listar, adicionar, renomear e remover na tabela `cozinha` |
| `app.js` | Registra a rota `/cozinhas` |
| `src/controllers/usuarioController.js`, `public/login.html` | O login devolve e guarda o `ID_ESTABELECIMENTO` (e o `ID_USUARIO` certo) |
| `src/database/script-tabelas.sql`, `src/database/script-tabela-cozinha.sql` | Tabela `cozinha` + Cozinha 1 a 4 (backup do script original em `script-tabelas-backup-2026-12-01.sql`) |
| `public/css/dashboard-style.css` | CSS do Pedro + pequenos ajustes (estado "sem leitura", N sensores, filtros) |
| `src/routes/leituras.js`, `src/controllers/leituraController.js`, `src/models/leituraModel.js` | Rotas novas `/leituras/atuais` e `/leituras/periodo` (só SELECT; a rota antiga continua) |
| `arduino/dat-acqu-ino/main.js` | `SENSORES_SIMULADOS` vai do sensor 2 ao 10 (antes era 2 e 3) |
