# Sobre o Projeto M — Documentação Técnica & Arquitetural (MVP v1.0)

## 1. Visão do Produto

**M** é uma aplicação mobile-first de gestão de compromissos pessoais, execução focada e desenvolvimento contínuo. Ao contrário de listas de tarefas convencionais, o M mede a diferença real entre o que foi planeado e o que foi efetivamente executado, através de sessões manuais sem pausa, registo de progresso concreto, sistema de consistência com recuperação realista e pontuação transparente por categoria.

---

## 2. Decisão Tecnológica & Arquitetura

Para garantir uma **primeira versão funcional e instalável em Android** com rapidez, zero dependência de backend/autenticação desnecessária e funcionamento 100% offline, o MVP foi construído como uma **Progressive Web App (PWA) Mobile-First** em **React + TypeScript + Vite + Tailwind CSS**, com separação estrita entre domínio de negócio e interface:

```
├── index.html                          # Meta tags PWA Android, fontes, viewport seguro
├── public/
│   ├── manifest.json                   # Manifesto instalável Android (standalone, ícones)
│   ├── sw.js                           # Service Worker cache-first/stale-while-revalidate (offline)
│   ├── icon-192.svg                    # Ícone M inclinado ~20° com sombra inferior (192×192)
│   └── icon-512.svg                    # Ícone M inclinado ~20° com sombra inferior (512×512)
├── src/
│   ├── types/
│   │   └── m.ts                        # Modelos de domínio tipados (Category, Activity, SessionRecord, ScoreReport...)
│   ├── services/                       # Camada pura de domínio (reutilizável em futura app nativa)
│   │   ├── storage.ts                  # Persistência local versionada (localStorage) + export/import JSON
│   │   ├── dateUtils.ts                # Datas locais YYYY-MM-DD (sem desvios UTC em Africa/Luanda / Lisboa)
│   │   ├── consistencyEngine.ts        # Sequências, Dia recuperado, quebra após 2 falhas, métricas de Livros
│   │   ├── scoringEngine.ts            # Fórmula 35/25/25/15 adaptada por tipo + drivers explicáveis + competências
│   │   ├── personalityEngine.ts        # Motor de mensagens contextuais (Ácido, Estoico, Socrático, Silencioso)
│   │   ├── accentStyles.ts             # Sistema cromático Liquid Glass (roxo, orquídea, ciano, esmeralda, âmbar, rosa)
│   │   └── notifications.ts            # Sinais sonoros subtis via Web Audio API (configurável)
│   ├── components/
│   │   ├── LiquidBackground.tsx        # Fundo obsidian com refração líquida subtil
│   │   ├── MLogo.tsx                   # Emblema vetorial M inclinado ~20° à esquerda com sombra inferior
│   │   ├── TopBar.tsx                  # Experiência B: Avatar (Perfil) · M/Tempo · Menu 3 barras
│   │   ├── HomeView.tsx                # Experiência B: Atividade prioritária + COMEÇAR + Próxima atividade
│   │   ├── SessionRunner.tsx           # Cronómetro focado SEM PAUSA + proteção anti-esquecimento + registo pós-sessão
│   │   ├── ActivityFormModal.tsx       # Criação de compromissos por categoria (com bloqueio de 1 ativa/categoria)
│   │   ├── ActivityDetailModal.tsx     # Progresso, 4 pilares de pontuação, linha temporal 10 dias, sessões, cancelar
│   │   ├── NextActivityPromptModal.tsx # Continuidade nos últimos 3 ou 7 dias (zero intervalos vazios)
│   │   ├── ProfileView.tsx             # Perfil, tempo real, sequências, competências reais e histórico filtrável
│   │   ├── CategoriesManagerModal.tsx  # Gestão de categorias, prioridades e criação de novas categorias
│   │   ├── SettingsModal.tsx           # Tempo diário, personalidade, anti-inflação, backup JSON, som
│   │   ├── InstallAndroidModal.tsx     # Guia e prompt nativo de instalação Android PWA
│   │   ├── MenuDrawer.tsx              # Menu lateral de três barras
│   │   └── ToastBanner.tsx             # Feedback tátil discreto de ações reais
│   └── App.tsx                         # Orquestração de estado, persistência automática e registo do SW
└── sobre o projeto.md                  # Esta documentação técnica e operacional
```

### Por que esta arquitetura suporta futura evolução nativa Android?
Toda a lógica crítica (`consistencyEngine.ts`, `scoringEngine.ts`, `personalityEngine.ts`, `dateUtils.ts` e modelos em `types/m.ts`) é completamente desacoplada do DOM e de React. Numa fase posterior (Kotlin nativo ou Capacitor), estes contratos e testes de domínio podem ser portados ou ligados a plugins nativos de alarmes, widgets e sincronização sem reescrever as regras do produto.

---

## 3. Regras de Negócio & Decisões Implementadas

1. **Uma atividade ativa por categoria**:
   - Validado tanto na interface (`ActivityFormModal`) como na ação de estado (`App.tsx`).
   - Categorias diferentes podem manter atividades ativas em simultâneo; a ordem de prioridade define qual aparece em destaque no ecrã principal.
2. **Sessões manuais sem pausa & Anti-inflação**:
   - O utilizador inicia manualmente no botão **COMEÇAR**. Não existe botão de pausa.
   - O timestamp `startedAtMs` fica persistido localmente para não perder precisão se o ecrã bloquear ou o utilizador trocar de aplicação no Android.
   - Se o tempo exceder o limite seguro (`maxSessionMinutes`, configurável entre 90 e 240 min, ou 2,5× o tempo planeado), o M ativa a proteção contra cronómetro esquecido ligado e limita/valida os minutos creditados antes de guardar.
   - Sessões demasiado curtas (< 30s) exibem aviso para evitar lixo no histórico.
3. **Cancelamento definitivo & Honestidade do Histórico**:
   - Cancelar uma atividade liberta imediatamente a categoria para um novo compromisso, mas a atividade permanece permanentemente no histórico como **Cancelada** e **nunca é considerada concluída**.
4. **Consistência e Recuperação Realista**:
   - **1 falha diária**: detetada no dia seguinte; o M apresenta a mensagem contextual (*"Um erro não se justifica. Perdeste um dia. Agora precisas recuperar."*) e sugere uma ação realista (+35% limitado entre +2 e +10 páginas para livros, ou +1 etapa/unidade concreta — nunca compensação exagerada). Ao executar a sessão, o dia fica marcado como **Dia recuperado** e a sequência mantém-se.
   - **2 falhas consecutivas**: quebram a sequência; o contador atual reinicia a `0`, preservando sempre o recorde histórico no Perfil e no detalhe da atividade.
5. **Pontuação 0–100 & Transparência**:
   - Fórmula exata: **Consistência diária (35%) + Execução do tempo planeado (25%) + Progresso concreto (25%) + Notas e reflexão (15%)**.
   - O cálculo do progresso concreto adapta-se à categoria: páginas para **Livros**, etapas concluídas para **Projetos**, capítulos para **Bíblia**, unidades/módulos para **Aprendizagem** e **Estudo Temático**.
   - Cada atividade exibe os fatores que fizeram a pontuação subir ou descer e inclui o aviso explícito de que notas/reflexão medem hábito de registo e não certificação de domínio.
6. **Categoria Livros & Continuidade (3 ou 7 dias)**:
   - Calcula automaticamente páginas restantes, percentagem concluída, meta diária sugerida, meta de recuperação e desvio face ao ritmo esperado (*"Já estarias na página X..."*).
   - Nos últimos **3 ou 7 dias** (configurável em Definições) ou a partir de 88% de progresso, o M pergunta qual será o próximo livro / próxima atividade da categoria para evitar intervalos vazios.
7. **Zero Dados Falsos**:
   - A aplicação inicia limpa, sem histórico fabricado. Todas as percentagens, sequências, tempo total e competências no Perfil (ex.: *Leitor Implacável*, *Bom em chás*) derivam exclusivamente dos dados reais registados pelo utilizador.

---

## 4. Identidade Visual

- **Direção**: Dark Liquid Glass inspirada em transparências com profundidade, bordas especulares subtis, reflexos de luz suaves e contraste legível (`#06050B` obsidian + roxo sofisticado `#8B5CF6`/`#A78BFA` + acentos cromáticos deliberados por categoria).
- **Ícone da Aplicação**: Emblema vetorial da letra **M** com inclinação geométrica aproximada de **20 graus para a esquerda**, sombra projetada por baixo, base escura e acabamento luminoso em roxo (`public/icon-192.svg`, `public/icon-512.svg` e `src/components/MLogo.tsx`).

---

## 5. Limitações Conhecidas da Versão PWA (MVP)

De forma transparente para o MVP Android em PWA:
- **Sem alarmes nativos garantidos em segundo plano**: o sistema operativo Android pode suspender PWAs em segundo plano. O M organiza metas sem obrigar a hora fixa e mantém o cronómetro exato via timestamp, mas alarmes exatos ao minuto requerem futura camada nativa.
- **Sem widgets nativos no ecrã inicial do Android**: indisponíveis via Web App Manifest padrão; previstos para a fase nativa (Kotlin/Jetpack Glance).
- **Persistência local ao dispositivo**: os dados não se perdem ao fechar a aplicação nem em modo offline, mas limpar os dados do navegador/Chrome remove o armazenamento local. Por isso o M inclui **Exportar / Importar Backup JSON** em Definições.

---

## 6. Como Executar Localmente e Instalar no Android

### Executar em Desenvolvimento
```bash
npm install
npm run dev
```

### Compilar para Produção (gera o pacote PWA completo em `dist/`)
```bash
npm run build
npm run preview -- --host
```

### Instalar no Telemóvel Android
1. Serve a aplicação compilada (`dist/`) via HTTPS (ex.: Vercel, Netlify, Cloudflare Pages ou servidor local com HTTPS na rede local).
2. Abre o URL no **Google Chrome** no telemóvel Android.
3. Toca no menu **⋮** (canto superior direito) → **"Instalar aplicação"** (ou usa o botão **"Instalar no Android"** dentro do menu de três barras do próprio M).
4. Após a primeira abertura, o Service Worker (`sw.js`) guarda os ficheiros localmente e a aplicação passa a funcionar **offline**, abrindo em ecrã inteiro diretamente do ícone **M** no ecrã inicial.

---

## 7. Correções v1.1 (feedback + Opção A — Vercel)

### Bug corrigido: minutos diários a aceitar 0/negativos
Os minutos diários (`dailyAvailableMinutes` e `dailyPlannedMinutes`) eram escritos diretamente no estado a partir do slider/input (`Number(e.target.value)` / `Math.max(5, Number(...))`), sem sanitização central. Ao reduzir/apagar o valor, `0`, negativos ou `NaN` podiam entrar no estado e ser persistidos. Correção em três camadas:
- **`src/services/dailyMinutes.ts`** (novo): `sanitizeDailyAvailableMinutes` (15–240 min) e `sanitizeDailyPlannedMinutes` (5–240 min). Vazios/`null`/`NaN`/`≤ 0` recaem no valor anterior/fallback; restantes são arredondados e limitados.
- **`src/components/DailyMinutesStepper.tsx`** (novo): campo com botões −/+ de 48px (desativados nos limites) e *draft* local — texto intermédio nunca chega ao estado; a confirmação (blur/Enter/botões) passa sempre pelo sanitizador. Aplicado em Definições, Criar Atividade e Próxima Atividade.
- **`src/App.tsx` + `src/services/storage.ts`**: `handleUpdateSettings`, criação/ativação de atividades e fila da próxima atividade sanitizam antes de guardar; `sanitizeAppState` limpa ainda dados carregados/importados antigos ao ler e ao persistir.

### Ecrã principal, cor, glass, mobile e acessibilidade
- **Hierarquia**: a atividade atual domina o ecrã (título maior, barra de progresso mais grossa, único botão roxo **COMEÇAR** em destaque). A "Próxima atividade" passou a secção secundária discreta abaixo de um separador subtil — texto menor/atenuado, sem cartão de destaque nem botões coloridos.
- **Preto puro estilo RedotPay**: fundo `#000000` totalmente estático (sem blobs animados nem grelha), cartões planos `#0D0D0D`/`#111111`, roxo `#6D28D9` apenas como acento básico (botão primário, progresso, M). A paleta arco-íris por categoria foi uniformizada para tons de violeta em `src/services/accentStyles.ts` (valores antigos de saves são mapeados automaticamente).
- **Glass reduzido**: blur de 26–32px/saturação elevada/orbes luminosos substituídos por superfícies quase sólidas com blur mínimo (10–12px), borda neutra `white/10` e sombras praticamente removidas — mais legibilidade, menos custo de GPU.
- **Mobile**: margens laterais de 20px, alvos táteis mínimos de 44px nos controlos principais, textos secundários maiores (13–15px) e contraste neutro (`neutral-400/500` sobre preto) em vez de violeta transparente.
- **Zoom acessível**: removidos `maximum-scale` e bloqueio de zoom do `<meta viewport>` — o *pinch-to-zoom* funciona; em compensação, os inputs usam 16px no mobile para não dispararem zoom automático ao focar, e existe `:focus-visible` visível.
- **Movimento reduzido**: `@media (prefers-reduced-motion: reduce)` global (`animation/transition ~0ms` para tudo, incluindo `animate-ping/pulse` do Tailwind) — respeita a definição "remover animações" do Android; os drifts de fundo foram eliminados.

### Deploy na Vercel (Opção A)
O projeto inclui **`vercel.json`** já configurado (`framework: vite`, `buildCommand: npm run build`, `outputDirectory: dist`, cabeçalhos de cache para `sw.js`/`manifest.json`/ícones). Para publicar:
1. Importa o repositório na Vercel (New Project → Import) — deteta Vite automaticamente; mantém os comandos do `vercel.json`.
2. Faz deploy. A PWA fica em HTTPS, condição necessária para instalação no Android e registo do Service Worker.
3. No Android, abre o URL da Vercel no Chrome → menu **⋮** → **Instalar aplicação**.


---

## 8. Estabilização v1.2 — branch `chore/stability-storage-ci`

### Persistência e recuperação
- Mantido o `localStorage` como cópia síncrona principal para não bloquear a abertura da aplicação.
- Adicionado espelho independente em **IndexedDB** (`m-app-storage`), atualizado sempre que o estado é guardado.
- No arranque, o M tenta recuperar o último snapshot do IndexedDB apenas quando a cópia principal está ausente ou inválida; a hidratação termina antes de permitir uma nova gravação, evitando sobrescrever prematuramente a cópia recuperável.
- Dados JSON corrompidos no `localStorage` são preservados em `m_app_state_recovery_v1` antes de iniciar o estado seguro.
- A gravação continua a funcionar se o `localStorage` estiver indisponível, usando o espelho IndexedDB quando suportado pelo navegador.
- Limitação: IndexedDB e localStorage continuam locais ao dispositivo/origem. Não substituem sincronização remota nem backup externo; o utilizador deve continuar a exportar backups periodicamente.

### Importação e integridade
- Backups passam por validação estrutural antes de serem aceites.
- Estado importado é normalizado através de `sanitizeAppState`, incluindo minutos, coleções, sessão ativa e definições.
- Categorias predefinidas são repostas se um backup vier sem categorias.
- Estruturas inválidas deixam de entrar diretamente no estado React.

### PWA e atualização
- Cache do Service Worker atualizado para `m-app-shell-v3`, forçando substituição do cache antigo.
- Navegações usam estratégia network-first, permitindo receber o HTML mais recente após um deploy e mantendo fallback offline.
- Recursos estáticos usam cache-first com atualização em segundo plano.
- `index.html` recebe `Cache-Control: public, max-age=0, must-revalidate` na Vercel.

### Qualidade automatizada
- Adicionados testes unitários para importação/sanitização e regras de consistência.
- Scripts `npm run typecheck` e `npm test`.
- Workflow GitHub Actions executa TypeScript, testes e build em Node 22 para pushes na branch de manutenção e pull requests para `main`.
- A execução efetiva dos testes e build deve ser confirmada no resultado do GitHub Actions após o push; a criação dos testes, por si só, não significa que passaram.

### Vercel
- Configuração do projeto ajustada para Node.js 22.x, versão LTS suportada e compatível com Vite 7.
- SSO Protection alterada de `all_except_custom_domains` para `preview`: previews continuam protegidos, enquanto os deployments de produção deixam de exigir autenticação da equipa. O domínio público de produção mantém-se acessível.
- Esta alteração não desativa a proteção de previews nem cria autenticação própria para dados pessoais. O M continua a guardar dados localmente no dispositivo.


### Revisão de robustez antes da integração
- Workflow passou a usar `npm ci`, respeitando o lockfile, e executa auditoria de dependências com bloqueio para severidade alta ou crítica.
- Corrigido o nome do projeto no cabeçalho do `package-lock.json`, mantendo manifesto e lockfile coerentes.
- A sanitização volta às categorias predefinidas quando todas as categorias importadas são inválidas (não apenas quando a lista está vazia).
- O Service Worker deixa de devolver indevidamente `index.html` como resposta de recursos estáticos que não estejam em cache quando offline.
- A auditoria de segurança é um gate do CI: se indicar vulnerabilidades altas/críticas, o merge fica bloqueado até análise e correção compatível.


### Auditoria de dependências — correção em curso
- A auditoria real do CI identificou vulnerabilidades em `vite` (incluindo uma crítica no servidor de desenvolvimento), `browserslist`, `esbuild`, `nanoid`, `postcss`, `semver`, `source-map-js` e `baseline-browser-mapping`.
- Atualizado o Vite para a versão corretiva indicada pelo próprio relatório de auditoria (`7.3.8`).
- O workflow atualiza apenas dependências transitivas com correções não-breaking (`npm audit fix --package-lock-only`), regista o lockfile atualizado e volta a instalar com `npm ci`.
- O gate de segurança exige auditoria sem vulnerabilidades altas/críticas. Não é utilizado `--force`.
- A integração e publicação ficam condicionadas ao CI completo passar, incluindo a auditoria.


### Resultado final da auditoria de segurança
- `npm audit fix --package-lock-only` atualizou o lockfile sem usar `--force`; a atualização foi registada na branch.
- Vite atualizado para `7.3.8`, corrigindo os avisos associados ao servidor de desenvolvimento.
- Validação após reinstalação limpa com `npm ci`: **0 vulnerabilidades** no relatório npm audit.
- TypeScript: aprovado.
- Testes: 8/8 aprovados.
- Build Vite de produção: aprovado (Vite 7.3.8).
- O merge só deve ocorrer após o CI do commit final da branch confirmar novamente estes resultados.


### Integração e publicação — 31/12/2026
- PR #1 integrado por squash na branch `main`.
- Commit de integração: `d0ba54917bd78cd18d51ec9c545a22ff0183ffd3`.
- CI final antes da integração: TypeScript aprovado, 8 testes aprovados, auditoria npm com 0 vulnerabilidades e build de produção aprovado.
- Vercel: deployment de produção gerado a partir de `main` e estado final **READY**.
- Aliases de produção atribuídos: `month-app.vercel.app`, `month-app-info-ao.vercel.app` e `month-app-git-main-info-ao.vercel.app`.
- Proteção SSO mantida apenas para previews; produção não exige autenticação da equipa.
- A verificação automatizada externa não conseguiu abrir a página por HTTP, portanto a disponibilidade pública deve ser confirmada também no navegador real e no dispositivo Android.


---

## 9. Evolução para sincronização na nuvem — Firebase (31/12/2026)

### Decisão arquitetural
- Backend escolhido: **Firebase**, usando **Firebase Authentication** para identidade e **Cloud Firestore** para dados remotos.
- A escolha do Firestore considera sincronização em tempo real, SDK Web, segurança por Firebase Security Rules e suporte offline no navegador. A quota gratuita documentada inclui 1 GiB de armazenamento, 50.000 leituras/dia, 20.000 gravações/dia, 20.000 eliminações/dia e 10 GiB/mês de transferência; quotas e custos devem ser acompanhados no Console Google Cloud.
- O Firestore Web tem persistência offline desativada por padrão; a implementação deve configurá-la explicitamente e avaliar o comportamento de múltiplas abas/dispositivos. O cache persistente pode manter dados no dispositivo partilhado, pelo que a aplicação deverá explicar o uso em dispositivos confiáveis e limpar/encerrar sessão de forma segura.
- O M mantém **localStorage + IndexedDB** como camada local e mecanismo de recuperação. A sincronização remota será uma camada adicional; nunca substituirá nem apagará automaticamente o snapshot local existente.

### Regras de migração e sincronização
- A conta autenticada terá um documento de perfil e dados isolados por UID.
- As regras Firestore deverão verificar o UID autenticado em cada caminho/documento; não basta exigir utilizador autenticado.
- A migração inicial será explícita, idempotente e precedida de cópia de segurança. O estado local só será marcado como migrado depois de confirmação de gravação e leitura/validação remota.
- Sincronização com versão/revisão e timestamps; conflitos não serão resolvidos silenciosamente com last write wins para todo o estado. A política será definida por documento/entidade e testada antes de ativar escrita remota geral.
- Exportação/importação JSON continuará disponível.
- Não guardar service-account credentials, chaves privadas ou segredos no frontend. A configuração Firebase Web contém identificadores públicos, mas a proteção real depende de Authentication, Security Rules, App Check quando aplicável e limites de abuso.
- Não alterar a interface aprovada além dos elementos indispensáveis de conta/sincronização, mantendo o design Liquid Glass.

### Fases de implementação
1. Criar projeto Firebase e aplicação Web no Console; selecionar Firestore Native mode e região adequada após confirmar disponibilidade/latência. Não ativar plano pago nem associar faturação sem autorização explícita.
2. Registar configuração Web e domínio de produção autorizado; configurar variáveis VITE_FIREBASE_* na Vercel e ambiente local.
3. Integrar SDK modular Firebase, Authentication e inicialização segura do Firestore.
4. Definir modelo de dados, Security Rules e testes de autorização.
5. Implementar conta, sessão e migração local protegida.
6. Implementar sincronização offline-first, tratamento de conflitos, logout e recuperação.
7. Testar Android/Chrome, desktop, modo offline, duas sessões, dados antigos, import/export e regras negativas antes do deploy.

### Estado em 31/12/2026
- Repositório: moiseseliashb/month-app.
- Branch de trabalho criada: feat/firebase-cloud-sync.
- Código atual analisado: React 19 + TypeScript + Vite 7; estado central em src/App.tsx; armazenamento em src/services/storage.ts; tipos em src/types/m.ts.
- Dados locais antigos continuam no armazenamento do navegador; ainda não foi feita qualquer migração, alteração de UI, ligação Firebase ou escrita remota.
- Próximo bloqueio operacional: o proprietário deve criar o projeto Firebase no Console e fornecer a configuração da aplicação Web (apiKey, authDomain, projectId, appId e demais campos disponibilizados). Estes valores de configuração Web não são credenciais administrativas; nunca fornecer service account/private key.
- A quota gratuita não é garantia de custo zero em qualquer cenário: recursos específicos exigem Blaze e o consumo acima das quotas gratuitas pode exigir faturação. Confirmar plano/alertas antes de ativar funcionalidades pagas.

- Região recomendada para a base Firestore: `africa-south1` (Johannesburgo), a região africana disponível e geograficamente mais próxima de Angola na lista oficial. A localização da base Firestore é uma decisão permanente e não pode ser alterada depois de provisionada; confirmar esta escolha antes de clicar em Criar.
- Para a primeira versão, usar autenticação por e-mail/senha (sem autenticação SMS/telefone, que tem tarifação própria) e manter o projeto no plano Spark. Não ativar Cloud Functions nem associar faturação nesta fase.
