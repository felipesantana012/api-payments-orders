# Desafio Técnico

## Aprovação de pagamento em sandbox

Administradores podem simular a aprovação de um pagamento pendente usando:

```http
POST /payments/:paymentId/approve
Authorization: Bearer <admin_access_token>
Content-Type: application/json

{
  "reason": "Aprovação de teste no sandbox"
}
```

A rota exige a variável `JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL=true`. Mesmo
quando habilitada em produção, só funciona com o endpoint `staging` e se o
gateway confirmar uma resposta simulada. A API então atualiza o pagamento para
`approved` e o pedido para `paid`. O motivo, o administrador e a transição são
registrados para auditoria. Essa ação é destinada ao ambiente de teste do
desafio; a aprovação não representa um pagamento real.
