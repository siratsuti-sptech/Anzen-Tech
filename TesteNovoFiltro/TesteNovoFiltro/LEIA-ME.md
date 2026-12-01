# Dashboard Anzen – teste do novo filtro do histórico

## Como testar
Abra um terminal **dentro da pasta `public`** e rode um servidor simples:

    python -m http.server 8080        (ou: npx serve .)

Depois acesse **http://localhost:8080/login.html**, clique em "Entrar na dashboard"
(login fictício, qualquer nome/e-mail serve) e use o botão **Filtrar** no card
"Histórico de eventos", à direita.

> Abrir os arquivos direto (duplo clique) costuma funcionar no Chrome, mas o Firefox
> pode perder a sessão entre as páginas e voltar para o login. Prefira o servidor.

O gráfico e os indicadores de concentração dependem da API (`/leituras/...`), que não
existe neste pacote: ficam vazios ("—"). Isso é esperado.

## O que mudou
- **Filtro por data**: atalhos (Hoje, 7, 30, 90 dias, Todo o período) ou datas inicial/final.
  O dia final é incluído por inteiro. Datas futuras e período invertido são recusados com aviso.
- **Filtro por tipo** mantido (Todos, Alertas, Atenção, Ativos) e combinável com o período.
- Abaixo do título aparece **quantos eventos foram encontrados** e **chips** dos filtros
  aplicados, cada um removível com ×. O botão Filtrar mostra quantos filtros estão ativos.
- **Histórico grande**: a lista rola dentro do card, com cabeçalho por mês e botão
  "Mostrar mais" (10 por vez).
- O card "Eventos registrados" agora conta a partir do histórico, em vez de números fixos.
- Pequena correção de CSS: os números dos KPIs (ex.: concentração atual) saíam pequenos e
  cinza por herdar o estilo da unidade ("PPM").

## Arquivos
- `public/dashboard/dashboard.html` e `public/css/dashboard-style.css`: a dashboard alterada.
- `public/js/eventos-demo.js`: **dados de demonstração** (80 eventos em 1 ano). Só para teste.
- `public/js/sessao.js`: igual ao do projeto.
- `public/login.html`, `index.html`, `simulador.html`: páginas de apoio **só para o teste**
  (navegação e sessão). No projeto real valem as originais da Anzen-Tech.

## Para levar ao projeto real
Copie `dashboard.html` e `dashboard-style.css`. No script do filtro (fim do dashboard.html),
troque `const EVENTOS = EventosDemo.listar();` por uma consulta à API que devolva
`{ id, tipo: 'alerta' | 'atencao', ppm, data (Date), ativo }` por evento, e remova
`eventos-demo.js`. Com histórico realmente grande, vale enviar `inicio` e `fim` na consulta
para o servidor filtrar, em vez de trazer tudo para o navegador.
