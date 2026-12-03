# TesteNovaDashboard_com_dat-acqu-ino_simulado

Igual à pasta **TesteNovaDashboard**, mas a `arduino/dat-acqu-ino` desta pasta **não precisa do Arduino**:
um "Arduino simulado" gera a cada 500 ms a mesma linha que o `LeituraPPM.ino` manda pela serial (`ppm;SITUACAO`),
com ambiente normal na maior parte do tempo e um vazamento simulado a cada 1,5 a 3 minutos (sobe até risco/crítico e volta).
Ela grava no banco exatamente como a versão com Arduino: sensor 1 + sensores simulados 2 a 10.

# Nova dashboard com o banco atual

Cópia do projeto Anzen-Tech com a dashboard nova (ReajusteDaDashboard/DashPedro) funcionando com as leituras reais do banco.
**Única mudança no banco:** a tabela nova `cozinha` (idCozinha, nome, dataCadastro, fkEstabelecimento), onde ficam as cozinhas cadastradas na dashboard. As outras tabelas não mudam. A dat-acqu-ino só grava leituras (como já fazia).

## Como rodar

0. **Banco (uma vez):** rode `src/database/script-tabela-cozinha.sql` no MySQL da VM. Ele só cria a tabela `cozinha` e cadastra Cozinha 1 a 4 no estabelecimento 1.
   (O `script-tabelas.sql` desta pasta também já tem a tabela; o original ficou em `script-tabelas-backup-2026-12-01.sql`.)
1. **Site (VM):** `npm start` nesta pasta (porta 3333, igual ao original; não rode os dois juntos).
   Se a pasta `Anzen-Tech` inteira estiver na VM, ela usa o `node_modules` da pasta de cima; se não, rode `npm install` antes.
2. **API simulada (host):** em `arduino/dat-acqu-ino` desta pasta, `npm start`.
   Ela não usa mais o `serialport`; se a pasta estiver dentro de `Anzen-Tech`, usa o `express` e o `mysql2`
   do `node_modules` da pasta de cima. Se aparecer "Cannot find module", rode `npm install` nela uma vez.
   Para ajustar a simulação, mude as constantes `VALOR_BASE`, `INTERVALO_VAZAMENTO_MS`, `DURACAO_VAZAMENTO_MS` e `PICO_VAZAMENTO` no `main.js`.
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
- **Histórico de eventos** (botão Filtrar do card, filtro novo do `TesteNovoFiltro`): tem **período próprio**, independente do gráfico.
  - Período: atalhos (Hoje, 7, 30, 90 dias, Todo o período) ou data inicial/final. O dia final entra inteiro; datas futuras e período invertido são recusados.
  - Tipo: todos, só críticos, só atenção, só ativos (combina com o período).
  - Abaixo do título: quantos eventos foram encontrados e chips dos filtros (removíveis no ×). O botão mostra quantos filtros estão ativos.
  - A lista rola dentro do card, com cabeçalho por mês e "Mostrar mais" (10 por vez).
  - **Ao vivo:** se o período inclui hoje, o histórico é consultado de novo a cada 2 s (eventos novos aparecem e o pico de um evento em andamento sobe).
    O selo "Ativo" é recalculado a cada 0,5 s com a leitura atual do sensor. A rolagem, o "Mostrar mais" e o painel aberto não são perdidos.
    Período só no passado é consultado uma vez.
  - Evento = minutos seguidos em que o sensor passou de 300 PPM (vale o maior ppm). Vem pronto da rota `/leituras/eventos`.

## Arquivos alterados (só nesta cópia)

| Arquivo | Mudança |
|---|---|
| `public/dashboard/dashboard.html` | Visão geral: lista das cozinhas, pesquisa e "Adicionar cozinha" (atualiza a cada 0,5 s) |
| `public/dashboard/cozinhas.html` | Painel da cozinha: filtros, KPIs por sensor, gráfico, histórico com o filtro novo (período + tipo) e medidas |
| `public/dashboard/configuracoes.html` | Adicionar, renomear e remover cozinhas |
| `public/js/cozinhas-store.js` | Store do Pedro + sensores de cada cozinha + chamadas à API (cozinhas vêm da tabela `cozinha`, não mais do localStorage) |
| `src/routes/cozinhas.js`, `src/controllers/cozinhaController.js`, `src/models/cozinhaModel.js` | Rota `/cozinhas`: listar, adicionar, renomear e remover na tabela `cozinha` |
| `app.js` | Registra a rota `/cozinhas` |
| `src/controllers/usuarioController.js`, `public/login.html` | O login devolve e guarda o `ID_ESTABELECIMENTO` (e o `ID_USUARIO` certo) |
| `src/database/script-tabelas.sql`, `src/database/script-tabela-cozinha.sql` | Tabela `cozinha` + Cozinha 1 a 4 (backup do script original em `script-tabelas-backup-2026-12-01.sql`) |
| `public/css/dashboard-style.css` | CSS do Pedro + pequenos ajustes (estado "sem leitura", N sensores, filtros) |
| `src/routes/leituras.js`, `src/controllers/leituraController.js`, `src/models/leituraModel.js` | Rotas novas `/leituras/atuais`, `/leituras/periodo` e `/leituras/eventos?sensores=1,2,3&de=&ate=` (histórico de eventos; só SELECT; a rota antiga continua) |
| `arduino/dat-acqu-ino/main.js` | Arduino simulado (sem `serialport`) + `SENSORES_SIMULADOS` do sensor 2 ao 10 |
