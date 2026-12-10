# House of Memories

Um mapa mental no céu: você solta **balões de lembrança** no espaço e arrasta cada um para onde fizer sentido. Não é uma lista — é um lugar para lembrar que aquelas coisas existem.

Tipos padrão: Faculdade, A fazeres, Pendências e Pessoal. Você cria os seus.

## Como rodar

```bash
npm install
npm run dev
```

Abra [http://localhost:4317](http://localhost:4317).

## Como usar

- Aba **Lista** (padrão no celular): tudo agrupado em Atrasadas, Hoje, Amanhã, Próximos 7 dias e Sem data, com **busca** e círculo para concluir com um toque.
- No celular, o **Céu** vira um mapa maior que a tela: arraste o fundo para navegar, use **+ / −** para o zoom e o alvo para centralizar. A disposição é a mesma do computador.
- Cada **tipo** aparece como um **balão central** no céu; as **tarefas** são nuvens menores ligadas a ele por linhas (estilo brainstorm).
- **Clique** no balão do tipo para criar uma nuvem ligada a ele, ou use **Nova lembrança** na barra.
- **Arraste** o balão do tipo para mover o ramo inteiro; arraste uma nuvem só para reposicionar aquela tarefa.
- **Clique** numa nuvem para editar título, notas, tipo, **concluir** (sai do céu, não apaga) ou apagar.
- Aba **Concluídas**: lista por tipo, com opção de **reabrir no céu** ou **apagar**.
- Aba **Calendário**: grade mensal com as tarefas coloridas pelo tipo. Clique num dia para ver a agenda, dê dois cliques (ou use **Nova**) para criar uma tarefa já com a data, e arraste tarefas entre dias para remarcar. A bandeja **Sem data** traz as nuvens do céu sem dia marcado e o card **Atrasadas** destaca o que passou do prazo. A data também pode ser escolhida no painel da lembrança, e aparece como selo na nuvem do céu.
- **Voz** (botão vermelho): fale “Faculdade, entregar o relatório amanhã às 10h” e a tarefa sai pronta — tipo, dia e horário são entendidos no próprio aparelho, sem serviço pago. Sem reconhecimento de voz no navegador, dá para digitar a frase (ou ditar pelo teclado) que funciona igual. Entende: *hoje, amanhã, depois de amanhã, segunda…domingo, semana que vem, dia 15, 15/01, 24 de dezembro, às 10, 10h30, 3 da tarde, meio-dia*.
- Cada tarefa com data pode ter **horário** e **aviso** (na hora, 5/15/30 min, 1–2 h ou 1 dia antes).
- **Repetir** (todo dia, dias úteis, toda semana, todo mês): ao concluir, a tarefa volta sozinha na próxima data e a concluída fica no histórico. Pela voz: *“pagar aluguel todo dia 5”*, *“aula toda terça às 19h”*.
- **Ajustes** (sino): liga notificações e o resumo do dia de manhã, instala o app e conecta à agenda do celular.
- Filtre pelos **tipos** na barra. Os outros ramos ficam mais suaves.
- Em **Tipos**, crie, pinte, renomeie ou apague categorias.

## Privacidade (sem login)

Cada pessoa tem um **céu privado** identificado por um link secreto (`/?s=<uuid>`). Quem não tem esse link não consegue ler nem alterar suas lembranças — trate o link como uma senha.

- Na primeira visita: **Criar meu céu privado** ou colar um link que você já salvou.
- No app: **Copiar link** na barra para usar no celular ou em outro computador. O link **precisa** ter `?s=` (UUID). Compare o código curto na barra com a URL no celular.
- **Sair** limpa o céu deste aparelho (sem apagar no servidor) e volta à tela inicial para testar outro link.
- **PC local (`localhost`) ≠ site na Vercel:** dados do dev ficam só no seu PC; no celular use sempre a URL publicada com o mesmo `?s=`.
- Não há conta nem senha separada: quem descobrir o link tem acesso. Não compartilhe publicamente.
- Link vazou? **Ajustes → Gerar link novo**: as tarefas e os avisos passam para um link novo e o antigo para de abrir.
- Só `POST /api/spaces` cria céus; um link inventado ou revogado responde 404.

## Persistência

API Node (`/api/spaces`, `/api/state`, `/api/memories`, `/api/categories`). Cada céu é salvo separadamente pela chave do espaço.

- **Local:** `data/spaces/<uuid>.json`
- **Vercel (produção):** conecte um **Redis** (Upstash) no projeto — Storage / Marketplace → Redis. As variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` (ou `KV_REST_API_*`) guardam cada espaço com chave própria.
- Sem Redis na Vercel, a API usa `/tmp` só para não quebrar, mas os dados **não** ficam confiáveis entre requisições; use Redis em produção.

Com Redis, cada gravação usa uma trava curta por céu, então duas edições ao mesmo tempo (de abas ou aparelhos diferentes) não se sobrescrevem.

## Offline

O service worker guarda o app e a última leitura do seu céu: sem internet ele abre e mostra as tarefas; criar e editar volta a funcionar quando a conexão voltar.

## Testes

```bash
npm test
```

Cobrem o leitor de frases da voz, a repetição de tarefas e os fusos dos avisos.

## Deploy na Vercel

1. Importe o repositório no [Vercel](https://vercel.com).
2. Em **Storage** (ou Marketplace), adicione **Upstash Redis** ao projeto e vincule ao app.
3. Redeploy. Arrastar, criar e apagar lembranças deve responder **200**, não **500**.

## Instalar no celular

Abra o site no celular e use **Adicionar à tela inicial** (no iPhone: Compartilhar → Adicionar à Tela de Início). Ele abre como app. No Android, segure o ícone para ver os atalhos **Nova por voz**, **Próximas** e **Calendário**.

Atualizações chegam sozinhas: ao abrir o app ele já carrega a versão nova. Se o app ficou aberto em segundo plano durante uma publicação, aparece o aviso **Nova versão disponível → Atualizar**.

## Notificações

Há duas camadas, e a mesma tag evita aviso duplicado:

1. **Locais** — funcionam sem configurar nada, enquanto o app está aberto ou em segundo plano recente.
2. **Push** — chegam com o app fechado. Precisa de três coisas na Vercel:
   - Chaves VAPID: rode `npx web-push generate-vapid-keys` e crie as variáveis `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (ex.: `mailto:voce@email.com`).
   - `CRON_SECRET` com um texto aleatório longo.
   - Alguém chamando `GET https://SEU-SITE/api/cron/reminders?key=CRON_SECRET` a cada 1–5 minutos. O plano grátis da Vercel só roda cron 1x por dia, então use o [cron-job.org](https://cron-job.org) (grátis): novo cron job → URL acima → a cada 1 minuto.

No iPhone, push só funciona com o app instalado na tela de início (iOS 16.4+). Depois, abra **Avisos → Ligar avisos** em cada aparelho.

## Agenda do celular

- **Assinar o céu:** em **Ajustes → Ver na agenda do celular**, as tarefas com data viram uma agenda à parte no Google Agenda (Android) ou no Calendário (iPhone), com horário, repetição e notas. O Google atualiza agendas assinadas algumas vezes por dia; o iPhone, com mais frequência.
- **Uma tarefa só, com alarme da agenda:** abra a tarefa e toque em **Pôr na agenda do celular**. No Android abre o Google Agenda preenchido; no iPhone abre o Calendário.
- Feed: `/api/calendar?s=<céu>&tz=<fuso>` (formato .ics).

A página `/widget` (atalho **Próximas** do app instalado) continua disponível como agenda compacta.

## Stack

Next.js (App Router), TypeScript, Tailwind, shadcn/ui e Framer Motion.
