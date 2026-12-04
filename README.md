# API de Pedidos e Pagamentos

API REST desenvolvida para o desafio técnico. Ela oferece autenticação JWT,
catálogo de produtos, pedidos e pagamentos Pix, com persistência em MySQL e
integração demonstrativa com o gateway Juntos Se Faz.

> **Limitação do gateway:** o endpoint de staging da Juntos Se Faz é simulado.
> A [documentação do gateway](https://www.juntosefaz.com.br/gateway/docs)
> informa que ele não persiste os recursos e que o `pix_code` devolvido não
> pode ser pago. Portanto, este projeto demonstra o fluxo e os estados
> localmente; não processa pagamentos reais.

## Índice

- [Tecnologias e requisitos](#tecnologias-e-requisitos)
- [Executar localmente](#executar-localmente)
- [Swagger e testes](#swagger-e-testes)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Fluxo de teste no Postman](#fluxo-de-teste-no-postman)
- [Rotas e permissões](#rotas-e-permissões)
- [Estados de pedidos e pagamentos](#estados-de-pedidos-e-pagamentos)
- [Organização do código](#organização-do-código)
- [Decisões do fluxo de aprovação](#decisões-do-fluxo-de-aprovação)
- [Tratamento de erros](#tratamento-de-erros)

## Tecnologias e requisitos

- Node.js 20 ou superior
- Docker e Docker Compose
- MySQL 8.4 (iniciado pelo Compose)
- Postman ou a interface interativa do Swagger UI

Principais bibliotecas: Express, Sequelize, MySQL2, Zod, JWT e Swagger UI
carregada pela CDN jsDelivr.

## Executar localmente

No PowerShell, na raiz do projeto. Se ainda não houver um `.env`, crie-o a
partir do exemplo (não sobrescreva um arquivo já configurado):

```powershell
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
}
```

Edite o `.env` local. Para testar pagamentos, substitua o valor de exemplo de
`JUNTOS_SE_FAZ_API_TOKEN` por um token válido do sandbox da Juntos Se Faz.
Não compartilhe nem versione esse arquivo.

Inicie a API e o MySQL:

```powershell
docker compose up --build -d
```

O Compose aguarda o MySQL ficar saudável, aplica as migrations, executa as seeds
e inicia a API. Confira os logs e o endpoint público:

```powershell
docker compose logs -f api
Invoke-RestMethod http://localhost:3000/
```

A resposta esperada da raiz é:

```json
{
  "status": "ok"
}
```

Para encerrar os containers sem apagar os dados persistidos:

```powershell
docker compose down
```

O banco usa um volume Docker; parar os containers não remove esse volume.

## Swagger e testes

- Interface interativa: [http://localhost:3000/docs](http://localhost:3000/docs)
- Especificação OpenAPI em JSON: [http://localhost:3000/docs/openapi.json](http://localhost:3000/docs/openapi.json)

No Swagger, use **Authorize** e cole o `accessToken` retornado pelo login. A
interface adiciona o esquema `Bearer` automaticamente.

Para instalar as dependências e executar a suíte:

```powershell
npm ci
npm test
```

Os testes usam mocks para repositórios e chamadas ao gateway; não precisam de
uma instância MySQL nem de um token real da Juntos Se Faz.

## Variáveis de ambiente

As variáveis de exemplo estão em [.env.example](./.env.example). Ajuste os
valores para cada ambiente:

| Variável | Uso |
| --- | --- |
| `NODE_ENV` | Ambiente Node (`development`, `test` ou `production`). |
| `PORT` | Porta HTTP da API; o Compose publica essa porta no host. |
| `DATABASE_URL` | Conexão Sequelize. Dentro do container, o Compose substitui o host pelo serviço MySQL. |
| `JWT_SECRET` | Segredo de assinatura dos tokens; use um valor aleatório com pelo menos 32 caracteres. |
| `JWT_EXPIRES_IN_SECONDS` | Validade do token JWT, em segundos. |
| `JUNTOS_SE_FAZ_API_TOKEN` | Token do gateway; necessário para criar ou aprovar pagamentos via gateway. |
| `JUNTOS_SE_FAZ_API_URL` | URL base da API do gateway. A aprovação simulada exige a URL de staging configurada no projeto. |
| `JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL` | Ativa a rota de aprovação simulada; requer `true` para habilitá-la. |
| `SEED_CUSTOMER_EMAIL` / `SEED_CUSTOMER_PASSWORD` | Credenciais do usuário customer criado pela seed. |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Credenciais do usuário admin criado pela seed. |
| `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Configuração do container MySQL. |

O `.env.example` contém credenciais apenas para desenvolvimento e valores de
exemplo. Troque-os antes de publicar qualquer ambiente acessível por terceiros.

## Fluxo de teste no Postman

Use `http://localhost:3000` como base URL. As credenciais seedadas são as
definidas por `SEED_CUSTOMER_*` e `SEED_ADMIN_*` no `.env`.

### 1. Obter um token de customer

```http
POST /auth/login
Content-Type: application/json
```

```json
{
  "email": "customer@desafio.dev",
  "password": "Desafio@123"
}
```

Guarde o campo `accessToken` da resposta e envie-o nas próximas requisições:

```http
Authorization: Bearer <accessToken>
```

Se você alterou as credenciais seedadas, use os valores definidos no seu `.env`.

### 2. Escolher um produto

```http
GET /products
Authorization: Bearer <customer_access_token>
```

Customers recebem produtos ativos. Copie o `id` de um produto da resposta.

### 3. Criar um pedido

```http
POST /orders
Authorization: Bearer <customer_access_token>
Content-Type: application/json
```

```json
{
  "items": [
    {
      "productId": "00000000-0000-4000-8000-000000000001",
      "quantity": 1
    }
  ]
}
```

O `productId` de exemplo corresponde à camiseta criada pela seed. O servidor
consulta o preço atual do catálogo e calcula o total; não envie preço, total ou
status no corpo. Guarde o `order.id` retornado.

### 4. Criar pagamento Pix para o pedido

```http
POST /orders/<orderId>/payments
Authorization: Bearer <customer_access_token>
Content-Type: application/json
```

```json
{
  "method": "pix"
}
```

O servidor associa o pagamento ao pedido, usa o valor já persistido e chama
`POST /payments` do gateway com o método Pix. Guarde `payment.id` (ID local),
`payment.providerPaymentId` (ID no gateway) e `payment.pixCode`. O código Pix do
sandbox é demonstrativo e não pode ser pago.

### 5. Simular a aprovação como admin

Faça login em `/auth/login` com as credenciais `SEED_ADMIN_*` e use o token
administrativo:

```http
POST /payments/<paymentId>/approve
Authorization: Bearer <admin_access_token>
Content-Type: application/json
```

```json
{
  "reason": "Aprovação de teste no sandbox"
}
```

`paymentId` é o ID **local** retornado pela API. A operação só aceita pagamento
pendente, chama a ação de aprovação do gateway usando o ID do provedor, valida
que a resposta corresponde ao staging e é simulada, e então atualiza pagamento
e pedido atomicamente. O motivo e o admin que executou a ação ficam registrados
para auditoria.

### 6. Conferir os estados

Com o token customer, consulte somente os próprios dados; com o token admin,
consulte dados de todos os usuários:

```http
GET /payments/<paymentId>
GET /orders/<orderId>
```

Após a aprovação simulada, espere `payment.status = "approved"` e
`order.status = "paid"`.

## Rotas e permissões

Todas as rotas abaixo, exceto login, raiz e documentação, exigem
`Authorization: Bearer <accessToken>`.

| Método | Rota | Acesso e finalidade |
| --- | --- | --- |
| `GET` | `/` | Pública; verificação básica de disponibilidade. |
| `GET` | `/docs` | Pública; Swagger UI. |
| `GET` | `/docs/openapi.json` | Pública; especificação OpenAPI. |
| `POST` | `/auth/login` | Pública; autentica por e-mail e senha e retorna JWT. |
| `GET` | `/auth/me` | Customer ou admin; retorna a identidade do token. |
| `GET` | `/auth/admin` | Admin; rota de demonstração de autorização por papel. |
| `GET` | `/products` | Customer vê produtos ativos; admin vê ativos e inativos. |
| `POST` | `/orders` | Cria pedido para o usuário autenticado. |
| `GET` | `/orders` | Customer vê os próprios pedidos; admin vê todos. Filtra por status do pedido/pagamento e pagina os resultados. |
| `GET` | `/orders/{orderId}` | Customer consulta o próprio pedido; admin pode consultar qualquer pedido. |
| `POST` | `/orders/{orderId}/payments` | Cria pagamento Pix para pedido próprio. |
| `GET` | `/orders/{orderId}/payments/{paymentId}` | Consulta pagamento no contexto do pedido, respeitando propriedade/papel. |
| `GET` | `/payments` | Customer vê os próprios pagamentos; admin vê todos. Filtra por status ou pedido e pagina os resultados. |
| `GET` | `/payments/{paymentId}` | Consulta pagamento próprio; admin pode consultar qualquer pagamento. |
| `POST` | `/payments/{paymentId}/approve` | Somente admin; aprovação simulada no sandbox, com motivo obrigatório. |

O Swagger descreve também parâmetros, corpos JSON, autenticação e respostas de
erro de cada operação.

As listagens usam `page=1` e `limit=20` por padrão; `limit` aceita até 100.
Por exemplo: `/orders?status=paid&page=1&limit=20` ou
`/payments?status=approved&page=1&limit=20`.

## Estados de pedidos e pagamentos

**Pedido:** `pending_payment` → `paid` quando o pagamento é aprovado; também
existe o estado `cancelled`.

**Pagamento:** `processing`, `pending`, `approved`, `declined`, `failed` ou
`unknown`.

- `processing` representa a tentativa local em andamento.
- `pending` aguarda confirmação.
- `approved` marca o pedido correspondente como `paid`.
- `declined` e `failed` não pagam o pedido; uma nova tentativa pode ser feita
  conforme o estado atual do pedido.
- `unknown` é usado quando uma falha de comunicação deixa incerto o resultado no
  gateway. O projeto bloqueia uma nova tentativa automática para evitar uma
  possível cobrança duplicada.

O cliente não envia nem escolhe o status do pagamento. A aprovação administrativa
é permitida somente para pagamentos `pending`, e a atualização do pagamento,
pedido e trilha de auditoria ocorre dentro de uma transação do banco.

## Organização do código

```text
src/
  config/                    configuração e validação de ambiente
  database/
    migrations/              evolução versionada do schema
    seeders/                 usuários e catálogo de demonstração
  integrations/
    juntos-se-faz/            cliente HTTP do gateway
  middleware/                autenticação, autorização e erros
  modules/
    auth/                     login e JWT
    products/                 consulta do catálogo
    orders/                   criação e consulta de pedidos
    payments/                 pagamentos, estados e auditoria
  docs/
    openapi.json              contrato servido pelo Swagger UI
  app.js                      composição das rotas e middlewares
  server.js                   inicialização HTTP e conexão com o banco
test/                         testes automatizados por fluxo/módulo
```

### Diagrama do fluxo

```mermaid
flowchart LR
    Client[Postman / aplicação cliente] --> Routes[Rotas Express]
    Routes --> Middleware[Autenticação JWT e autorização]
    Middleware --> Controller[Controller]
    Controller --> Service[Service: regras de negócio]
    Service --> Repository[Repository: persistência]
    Repository --> Models[Models Sequelize]
    Models --> MySQL[(MySQL)]
    Service --> GatewayClient[Cliente Juntos Se Faz]
    GatewayClient --> Gateway[Gateway staging simulado]
    Repository --> Audit[(Eventos de auditoria)]
```

### Por que separar por módulo e responsabilidade?

- **Módulos por domínio** (`auth`, `products`, `orders`, `payments`) mantêm
  próximas as rotas, validações e regras de cada funcionalidade, facilitando
  evoluir uma área sem misturar todo o sistema.
- **Routes** definem os caminhos HTTP e os middlewares de acesso.
- **Controllers** convertem requisições e respostas HTTP; não concentram regras
  de negócio nem consultas SQL.
- **Schemas** validam os dados recebidos antes da execução do fluxo.
- **Services** aplicam regras como propriedade dos pedidos, valores calculados
  pelo servidor e transições de estado.
- **Repositories e models** isolam o acesso ao MySQL/Sequelize.
- **Integrations** isolam detalhes do provedor externo; isso permite trocar ou
  testar o gateway sem acoplar suas respostas às rotas HTTP.
- **Migrations e seeds** deixam a criação do schema e dos dados de demonstração
  repetível em outros ambientes.
- **Testes por fluxo** verificam permissões, validações, falhas do gateway e
  mudanças de estado sem depender de chamadas externas reais.

## Decisões do fluxo de aprovação

A rota `POST /payments/{paymentId}/approve` é restrita a admins porque altera
uma decisão de negócio que afeta o estado financeiro do pedido. Um customer não
pode declarar que pagou, nem enviar `status: "approved"` ao criar um pagamento.
O admin solicita a ação ao gateway; a API valida a resposta e só então aplica a
transição local. Não existe uma rota genérica que permita editar livremente o
status.

Para habilitar a simulação, configure
`JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL=true` e mantenha
`JUNTOS_SE_FAZ_API_URL` no endpoint de staging esperado pelo projeto. A API
também exige que o gateway retorne o mesmo ID, `status: "approved"`,
`environment: "staging"` e `simulated: true`. A flag é uma opção de configuração,
não transforma o sandbox em um processador real.

O staging documentado não persiste recursos e não envia notificações reais de
pagamento. Por isso, este projeto ainda não implementa um webhook real de
confirmação. Em uma integração de produção com pagamentos reais, a confirmação
deverá vir de um mecanismo oficial do provedor, validado e idempotente; a ação
administrativa de sandbox não deve substituir esse fluxo.

## Tratamento de erros

Os erros seguem o formato:

```json
{
  "error": "conflict",
  "message": "A operação conflita com o estado atual do recurso"
}
```

| HTTP | Quando ocorre |
| --- | --- |
| `400` | Corpo ou parâmetros inválidos. |
| `401` | Token ausente, inválido ou expirado; ou credenciais de login inválidas. |
| `403` | Usuário autenticado sem o papel exigido. |
| `404` | Recurso inexistente ou fora do escopo de acesso do usuário. |
| `409` | A operação não é permitida no estado atual. |
| `502` | Falha ou resposta inválida do gateway. |
| `503` | Integração não configurada ou aprovação sandbox desabilitada. |
| `500` | Erro interno não esperado. |
