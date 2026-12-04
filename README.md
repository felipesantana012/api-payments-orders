# API de Pedidos e Pagamentos

[Repositório GitHub](https://github.com/felipesantana012/api-payments-orders) |
[API hospedada](https://api-payments-orders.vercel.app/) |
[Swagger UI](https://api-payments-orders.vercel.app/docs/) |
[OpenAPI JSON](https://api-payments-orders.vercel.app/docs/openapi.json)

API REST de pedidos e pagamentos Pix desenvolvida como solução para um desafio
técnico. O objetivo é demonstrar autenticação, controle de acesso por papel,
criação de pedidos com cálculo de preço no servidor, acompanhamento de
pagamentos e integração com um gateway externo.

> **Limitação importante:** a integração disponível da Juntos Se Faz usa o
> ambiente de staging simulado. Conforme a
> [documentação do gateway](https://www.juntosefaz.com.br/gateway/docs), os
> recursos não são persistidos e o `pix_code` retornado não pode ser pago.
> Portanto, este projeto demonstra o fluxo, mas **não processa pagamentos reais**.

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
- [Uso de inteligência artificial](#uso-de-inteligência-artificial)
- [Revisão e validação](#revisão-e-validação)
- [Tratamento de erros](#tratamento-de-erros)

## Tecnologias e requisitos

- Node.js 20 ou superior
- Docker e Docker Compose
- MySQL 8.4 (iniciado pelo Compose)
- Navegador com acesso à internet para carregar a interface Swagger da CDN
- Postman ou outra ferramenta HTTP (opcional)

Tecnologias e bibliotecas principais:

- **Node.js e Express:** servidor e rotas HTTP.
- **Sequelize e MySQL2:** persistência e acesso ao MySQL.
- **MySQL:** armazenamento de usuários, produtos, pedidos e pagamentos.
- **Zod:** validação das variáveis de ambiente e dos dados recebidos pela API.
- **JWT e bcryptjs:** autenticação e verificação de senhas.
- **Helmet:** cabeçalhos HTTP de segurança.
- **Swagger UI / OpenAPI:** documentação e exploração interativa da API.
- **node:test:** testes automatizados usando o runner nativo do Node.js.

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
Use um `JWT_SECRET` aleatório com pelo menos 32 caracteres e credenciais
exclusivas para o ambiente local.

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

### Executar sem Docker Compose (opcional)

Também é possível usar um MySQL já instalado localmente:

1. Crie um banco e um usuário MySQL para a aplicação.
2. Configure `DATABASE_URL` no `.env` com o endereço desse banco.
3. Na raiz do projeto, instale as dependências e prepare o banco:

   ```powershell
   npm ci
   npm run db:migrate:deploy
   npm run db:seed
   ```

4. Inicie a API:

   ```powershell
   npm run dev
   ```

As migrations criam/atualizam as tabelas; as seeds inserem os usuários e
produtos de demonstração. Elas não substituem backups nem devem ser executadas
contra um banco de produção sem revisão.

## Swagger e testes

- Interface interativa: [http://localhost:3000/docs](http://localhost:3000/docs)
- Especificação OpenAPI em JSON: [http://localhost:3000/docs/openapi.json](http://localhost:3000/docs/openapi.json)
- Ambiente hospedado: [Swagger UI](https://api-payments-orders.vercel.app/docs/)
- API hospedada: [https://api-payments-orders.vercel.app/](https://api-payments-orders.vercel.app/)
- Repositório público: [github.com/felipesantana012/api-payments-orders](https://github.com/felipesantana012/api-payments-orders)

No Swagger, execute `POST /auth/login` com as credenciais locais definidas no
`.env`. Clique em **Authorize** e informe o `accessToken` retornado; a interface
adiciona o esquema `Bearer` automaticamente. A interface hospedada carrega os
arquivos do Swagger UI pelo jsDelivr, então o navegador precisa ter acesso à
internet.

Para instalar as dependências e executar a suíte:

```powershell
npm ci
$env:NODE_ENV = 'test'
npm test
```

Os testes usam `node:test` e mocks para os repositórios e para o gateway; não
precisam de uma instância MySQL nem de um token real da Juntos Se Faz.

## Variáveis de ambiente

As variáveis de exemplo estão em [.env.example](./.env.example). Ajuste os
valores para cada ambiente:

| Variável                                                                | Obrigatória?            | Uso                                                                                                                   |
| ----------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                              | Não                     | `development`, `test` ou `production`; padrão `development`.                                                          |
| `PORT`                                                                  | Não                     | Porta HTTP da API; padrão `3000`. O Compose publica essa porta no host.                                               |
| `DATABASE_URL`                                                          | Sim                     | URL de conexão Sequelize. No Compose, o host é configurado para o serviço MySQL.                                      |
| `JWT_SECRET`                                                            | Sim                     | Segredo de assinatura JWT, com pelo menos 32 caracteres. Gere um valor aleatório por ambiente.                        |
| `JWT_EXPIRES_IN_SECONDS`                                                | Não                     | Validade do JWT em segundos; padrão `3600`.                                                                           |
| `JUNTOS_SE_FAZ_API_TOKEN`                                               | Para pagamentos         | Token de acesso ao gateway. A API pode iniciar sem ele, mas as chamadas ao gateway não funcionarão.                   |
| `JUNTOS_SE_FAZ_API_URL`                                                 | Sim                     | URL base do gateway; deve ser uma URL válida. A aprovação simulada exige o endpoint de staging esperado pelo projeto. |
| `JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL`                                  | Não                     | `true` habilita a rota administrativa de aprovação simulada; padrão `false`.                                          |
| `SEED_CUSTOMER_EMAIL` / `SEED_CUSTOMER_PASSWORD`                        | Para a seed de usuários | E-mail e senha do usuário customer; a senha deve ter ao menos 8 caracteres.                                           |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`                              | Para a seed de usuários | E-mail e senha do usuário admin; a senha deve ter ao menos 8 caracteres.                                              |
| `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | No Compose              | Configuração do container MySQL. Não são usadas pela API quando ela se conecta diretamente a um banco externo.        |

O arquivo `.env.example` contém **valores de exemplo para desenvolvimento**, não
segredos de produção.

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
  "email": "<SEED_CUSTOMER_EMAIL>",
  "password": "<SEED_CUSTOMER_PASSWORD>"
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

| Método | Rota                                     | Acesso e finalidade                                                                                            |
| ------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`                                      | Pública; verificação básica de disponibilidade.                                                                |
| `GET`  | `/docs`                                  | Pública; Swagger UI.                                                                                           |
| `GET`  | `/docs/openapi.json`                     | Pública; especificação OpenAPI.                                                                                |
| `POST` | `/auth/login`                            | Pública; autentica por e-mail e senha e retorna JWT.                                                           |
| `GET`  | `/auth/me`                               | Customer ou admin; retorna a identidade do token.                                                              |
| `GET`  | `/auth/admin`                            | Admin; rota de demonstração de autorização por papel.                                                          |
| `GET`  | `/products`                              | Customer vê produtos ativos; admin vê ativos e inativos.                                                       |
| `POST` | `/orders`                                | Cria pedido para o usuário autenticado.                                                                        |
| `GET`  | `/orders`                                | Customer vê os próprios pedidos; admin vê todos. Filtra por status do pedido/pagamento e pagina os resultados. |
| `GET`  | `/orders/{orderId}`                      | Customer consulta o próprio pedido; admin pode consultar qualquer pedido.                                      |
| `POST` | `/orders/{orderId}/payments`             | Cria pagamento Pix para pedido próprio.                                                                        |
| `GET`  | `/orders/{orderId}/payments/{paymentId}` | Consulta pagamento no contexto do pedido, respeitando propriedade/papel.                                       |
| `GET`  | `/payments`                              | Customer vê os próprios pagamentos; admin vê todos. Filtra por status ou pedido e pagina os resultados.        |
| `GET`  | `/payments/{paymentId}`                  | Consulta pagamento próprio; admin pode consultar qualquer pagamento.                                           |
| `POST` | `/payments/{paymentId}/approve`          | Somente admin; aprovação simulada no sandbox, com motivo obrigatório.                                          |

O Swagger descreve também parâmetros, corpos JSON, autenticação e respostas de
erro de cada operação.

### Filtros e paginação

As listagens usam `page=1` e `limit=20` por padrão. `limit` aceita de 1 a 100;
valores inválidos retornam HTTP 400. A resposta inclui `pagination` com `page`,
`limit`, `total` e `totalPages`.

Exemplos:

```http
GET /orders?status=paid&page=1&limit=20
GET /orders?paymentStatus=approved
GET /payments?status=approved&orderId=<orderId>
GET /payments?status=failed&page=2&limit=10
```

`status` de pedido aceita `pending_payment`, `paid` ou `cancelled`.
`paymentStatus` e `status` de pagamento aceitam `processing`, `pending`,
`approved`, `declined`, `failed` ou `unknown`. O filtro `paymentStatus` em
`/orders` encontra pedidos com **ao menos uma tentativa** de pagamento naquele
estado; ele não representa necessariamente a tentativa mais recente.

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
  common/                     logger estruturado e paginação compartilhada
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

## Uso de inteligência artificial

GitHub Copilot integrado ao VS Code foi usado como ferramenta de apoio durante
o desenvolvimento. A IA foi empregada nas etapas abaixo:

| Etapa                 | Uso da IA                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| Análise e depuração   | Ajudou a investigar erros de inicialização, deploy na Vercel e carregamento do Swagger.                     |
| Implementação         | Ajudou a desenvolver filtros e paginação para pedidos/pagamentos, logs estruturados e ajustes de segurança. |
| Testes e documentação | Ajudou a criar/ajustar testes automatizados e a organizar esta documentação.                                |

Partes do código foram criadas ou alteradas com auxílio da IA;

## Revisão e validação

Durante a revisão, foram conferidos os limites de acesso por usuário/papel, a
validação dos dados de entrada, os estados de pedidos/pagamentos, os usos das
variáveis de ambiente e as referências a funções/exportações. Também foram
revisados os exemplos de execução e as rotas documentadas.

Validações executadas:

- `npm test`: **51 testes aprovados**.
- `node --check`: sintaxe verificada nos arquivos JavaScript de `src/` e `test/`.
- Verificação dos endpoints hospedados `/`, `/docs/` e `/docs/openapi.json`.

Os testes automatizados usam mocks para os repositórios e para o gateway. Eles
não substituem um teste de integração com MySQL/TiDB. Também não foi feito
pagamento real: o staging da Juntos Se Faz é simulado e seu `pix_code` não é
pagável.

## Tratamento de erros

Os erros seguem o formato:

```json
{
  "error": "conflict",
  "message": "A operação conflita com o estado atual do recurso"
}
```

| HTTP  | Quando ocorre                                                           |
| ----- | ----------------------------------------------------------------------- |
| `400` | Corpo ou parâmetros inválidos.                                          |
| `401` | Token ausente, inválido ou expirado; ou credenciais de login inválidas. |
| `403` | Usuário autenticado sem o papel exigido.                                |
| `404` | Recurso inexistente ou fora do escopo de acesso do usuário.             |
| `409` | A operação não é permitida no estado atual.                             |
| `502` | Falha ou resposta inválida do gateway.                                  |
| `503` | Integração não configurada ou aprovação sandbox desabilitada.           |
| `500` | Erro interno não esperado.                                              |
