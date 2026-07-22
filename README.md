# 🎲 Dados do Homem Morto (dead-mans-dice)

Jogo de blefe com dados multiplayer, em tempo real, jogado direto no navegador — uma variante do clássico **Liar's Dice / Dudo / Perudo**, com tema pirata. Cada jogador rola seus dados escondidos dos demais e a rodada avança em apostas sobre a quantidade total de dados de um valor na mesa, até alguém desafiar a última aposta e revelar quem estava blefando.

Desenvolvido com **React**, **TypeScript** e uma arquitetura **100% serverless na AWS** (Lambda + API Gateway WebSocket + DynamoDB), definida como código via **AWS CDK**.

---

## Funcionalidades

- 🎲 Criar sala com código curto e compartilhável (4 caracteres, sem letras/números ambíguos)
- 🔑 Entrar em uma sala existente pelo código
- 📋 Copiar o código da sala com um clique
- 🔄 Reconexão automática: atualizar a página não tira o jogador da partida
- 🎯 Rolagem de dados com RNG feito no servidor (nunca no cliente)
- 💬 Sistema de apostas com validação de "aposta precisa ser mais alta"
- ⚔️ Desafio ("Liar!") com revelação dos dados de todos os jogadores
- 🏆 Detecção automática de vitória e opção de reiniciar a partida
- 📶 Indicadores de status de conexão (conectando / conectado / desconectado / erro)
- ⏳ Indicador de quem ainda não rolou os dados antes de liberar apostas

---

## Tecnologias Utilizadas

**Frontend**
- React 19
- TypeScript
- Vite
- TailwindCSS
- React Router
- WebSocket nativo do navegador (sem socket.io)

**Backend / Infraestrutura**
- AWS CDK v2 (Infrastructure as Code)
- AWS Lambda (Node.js 22)
- AWS API Gateway — WebSocket API
- AWS DynamoDB (on-demand, sem servidor fixo)
- Vitest (testes da lógica de jogo)

---

## Arquitetura

Não há servidor tradicional rodando o tempo todo: tudo funciona por invocação (pay-per-use).

```
Navegador (React) ──WebSocket──▶ API Gateway (WebSocket API)
                                        │
                     roteia por "action": roll | bid | challenge | restart | $connect | $disconnect
                                        │
                                        ▼
                              AWS Lambda (Node.js 22)
                                        │
                         lê/escreve estado da sala (com lock otimista)
                                        │
                                        ▼
                              DynamoDB (RoomsTable / ConnectionsTable)
                                        │
                          broadcast do novo estado a todos os jogadores
                                        ▼
                        API Gateway Management API ──▶ Navegadores conectados
```

Cada Lambda **não responde diretamente** à mensagem recebida: ela atualiza o estado da sala no DynamoDB e depois empurra ("broadcast") o novo estado a todas as conexões WebSocket abertas daquela sala. Cada jogador recebe uma visão personalizada do estado — os dados dos outros jogadores nunca chegam ao cliente antes de um desafio, garantindo a informação oculta que o jogo exige diretamente no backend (e não só escondida na interface).

---

## Instalação

Clone o repositório:

```bash
git clone https://github.com/juliocesarnf/dead-mans-dice.git
```

Entre na pasta do projeto:

```bash
cd dead-mans-dice
```

Instale as dependências do frontend:

```bash
npm install
```

Configure as variáveis de ambiente:

```bash
cp .env.example .env
```

Preencha o `.env` com a URL do WebSocket gerada pelo deploy do backend (veja a seção abaixo):

```
VITE_WEBSOCKET_URL=wss://xxxxxxxxxx.execute-api.sa-east-1.amazonaws.com/prod
```

Execute o frontend:

```bash
npm run dev
```

> O frontend é só a interface — para jogar de verdade é preciso ter um backend implantado na AWS (próxima seção), pois não existe um modo "offline"/mock local para o WebSocket.

---

## ☁️ Backend e conta AWS

O backend fica na pasta `infra/` e é um projeto CDK **independente** (seu próprio `package.json`/`tsconfig.json`). Ele provisiona sozinho toda a infraestrutura necessária: 2 tabelas DynamoDB, 6 funções Lambda e uma API Gateway WebSocket.

### Pré-requisitos

- Conta AWS ativa, com um usuário/perfil com credenciais configuradas localmente (`aws configure` ou variáveis `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`)
- Permissões suficientes para criar Lambda, API Gateway, DynamoDB, IAM Roles e CloudFormation (para uso pessoal, a política gerenciada `AdministratorAccess` no seu usuário resolve; em produção, o ideal é uma policy restrita a esses serviços)
- Node.js 22+
- AWS CDK CLI (já vem como devDependency de `infra/`, acessível via `npx cdk` ou pelo script `npm run cdk`)

### Passo a passo do deploy

```bash
cd infra
npm install
```

Se é a primeira vez que essa conta/região usa o CDK, faça o bootstrap (cria o bucket S3 e as roles que o CDK usa internamente):

```bash
npx cdk bootstrap
```

Faça o deploy da stack:

```bash
npm run deploy
```

O CDK vai criar a stack `DeadMansDiceStack` na região `sa-east-1` (São Paulo — configurável em `infra/bin/infra.ts`) e, ao final, imprimir um output `WebSocketURL`. Copie essa URL para o `VITE_WEBSOCKET_URL` do `.env` do frontend.

Outros comandos úteis:

```bash
npm run diff    # mostra o que vai mudar antes de aplicar
npm run synth   # gera o template do CloudFormation sem aplicar
```

### Custos

Toda a stack usa cobrança **pay-per-use** (Lambda por invocação, DynamoDB `PAY_PER_REQUEST`, API Gateway WebSocket por conexão/mensagem) — não há nada rodando (e sendo cobrado) quando ninguém está jogando. Para uso pessoal/portfólio, o custo tende a ficar dentro do free tier da AWS. Ainda assim, vale configurar um AWS Budget/alerta de cobrança na conta antes de deixar implantado por muito tempo.

### Removendo a stack

```bash
cd infra
npx cdk destroy
```

Como as tabelas usam `RemovalPolicy.DESTROY`, o destroy remove tudo (Lambdas, API, tabelas) sem deixar recursos órfãos cobrando na conta.

---

## 🧠 Como Funciona

### Salas e identidade dos jogadores

Não existe conta de usuário nem senha. Ao entrar numa sala, o navegador gera um `clientId` (UUID) salvo em `sessionStorage`, junto com o apelido digitado. Isso permite **reconectar à mesma sala e ao mesmo jogador** depois de um refresh ou queda de conexão, sem perder dados/lugar na partida — o backend reconhece o `clientId` já conhecido e só atualiza a conexão por trás dele.

### Rodada de jogo

Cada jogador começa com **5 dados**. Uma rodada segue:

1. **Rolar** — cada jogador ainda no jogo rola seus próprios dados (RNG no servidor, um valor de 1 a 6 por dado). Só depois que todos rolaram é que se pode apostar.
2. **Apostar** — só o jogador da vez pode apostar, e a aposta é sobre a soma de dados com um valor específico **em todos os jogadores da mesa**. Uma aposta só é aceita se aumentar a quantidade, ou mantiver a quantidade e aumentar o valor da face.
3. **Desafiar ("Liar!")** — o jogador da vez pode chamar a última aposta de mentira. O servidor conta quantos dados daquele valor existem de verdade entre todos os jogadores:
   - se a aposta era verdadeira, quem perde um dado é quem desafiou;
   - se era mentira, quem perde um dado é quem apostou.
   - Todos os dados são revelados nesse momento.
4. **Fim de partida** — quando resta só um jogador com dados, ele vence e a sala fica pronta para reiniciar (todos voltam a 5 dados). Quem perdeu o último desafio começa a rodada seguinte, se ainda tiver dados.

### Sincronização em tempo real

Toda ação (`roll`, `bid`, `challenge`, `restart`) é enviada como mensagem WebSocket e processada por uma Lambda dedicada, que atualiza o estado no DynamoDB e replica ("broadcast") o novo estado para todos os jogadores da sala conectados naquele momento — sem precisar de refresh ou polling.

---

## 💾 Persistência de Dados

O estado do jogo é salvo no **DynamoDB** em duas tabelas:

- **`RoomsTable`** (partition key `roomCode`): jogadores, ordem de turno, aposta atual, último desafio, status da partida (`waiting` / `playing` / `finished`) e um campo `version` usado para lock otimista.
- **`ConnectionsTable`** (partition key `connectionId`): mapeia cada conexão WebSocket ativa de volta ao código da sala.

Ambas usam TTL para expirar salas/conexões abandonadas automaticamente. Como vários jogadores podem agir "ao mesmo tempo", as atualizações da sala usam **lock otimista manual**: lê o item, aplica a mutação, tenta salvar condicionando na versão esperada e tenta de novo (até 5x) se outro processo já tiver escrito antes.

---

## 🧪 Testes

A lógica pura do jogo é coberta por testes unitários com **Vitest**, sem depender da AWS:

```bash
cd infra
npm test
```

- Validação de aposta mais alta e rejeição de apostas inválidas (`infra/lambdas/rules.test.ts`)
- Rotação de turno pulando jogadores eliminados e com wrap-around (`infra/lambdas/rules.test.ts`)

---

## Estrutura do Projeto

```
dead-mans-dice/
│
├── src/                        # Frontend (React)
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types.ts
│   ├── pages/
│   │   ├── Home.tsx            # Criar / entrar em sala
│   │   └── Room.tsx            # Tela de jogo
│   ├── components/
│   │   ├── Die.tsx
│   │   └── PlayerCard.tsx
│   ├── hooks/
│   │   └── useGameSocket.ts    # Conexão WebSocket e estado da sala
│   └── lib/
│       └── clientId.ts
│
└── infra/                      # Backend serverless (AWS CDK)
    ├── bin/infra.ts             # Entry point do CDK app
    ├── lib/infra-stack.ts       # Tabelas, Lambdas, WebSocket API
    └── lambdas/
        ├── types.ts
        ├── dynamo.ts
        ├── roomStore.ts         # Persistência com lock otimista
        ├── roomLookup.ts
        ├── rules.ts             # Regras puras do jogo
        ├── rules.test.ts        # Testes unitários das regras
        ├── broadcast.ts
        ├── connect.ts
        ├── disconnect.ts
        ├── roll.ts
        ├── bid.ts
        ├── challenge.ts
        └── restart.ts
```

---

## Scripts Disponíveis

**Frontend (raiz)**

```bash
npm run dev       # servidor de desenvolvimento
npm run build     # type-check + build de produção
npm run lint      # lint com oxlint
npm run preview   # serve o build de produção localmente
```

**Backend (`infra/`)**

```bash
npm run build     # compila TypeScript
npm run watch     # compila em modo watch
npm test          # roda os testes unitários (Vitest)
npm run deploy    # build + deploy da stack na AWS
npm run diff      # mostra diferenças antes de aplicar
npm run synth     # gera o template do CloudFormation
```

---

## 📊 Funcionalidades

| Funcionalidade | Status |
|---|---|
| Salas em tempo real via WebSocket | ✅ |
| Reconexão persistente (refresh sem perder o jogo) | ✅ |
| Rolagem de dados com RNG no servidor | ✅ |
| Sistema de apostas com validação | ✅ |
| Desafio ("Liar!") com revelação de dados | ✅ |
| Detecção de vitória e reinício de partida | ✅ |
| Infraestrutura como código (AWS CDK) | ✅ |
| Testes unitários das regras do jogo | ✅ |
| Autenticação de usuários (conta/senha) | ❌ |
| Histórico/ranking entre partidas | ❌ |
| Chat entre jogadores | ❌ |

---

## Autor

Julio Cesar Martins de Souza - julio2001nf@gmail.com

Link do Projeto: https://github.com/juliocesarnf/dead-mans-dice
