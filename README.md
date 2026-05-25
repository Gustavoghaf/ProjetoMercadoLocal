# Sistema PDV Mercado Local

Sistema web para simulacao de um PDV interno de supermercado, com front-end administrativo, API em Node.js/Express e banco de dados relacional SQLite. A aplicacao foi preparada para a entrega final da disciplina, demonstrando login, CRUD, vendas, relatorios, persistencia real e interacao do usuario por solicitacoes de reposicao.

## Objetivo

Apresentar uma solucao web funcional para uso interno de funcionarios, operadores de caixa e administradores de um mercado local. O sistema simula rotinas reais de caixa, controle de produtos, estoque, historico de vendas e gestao de equipe.

## Tecnologias

- HTML5
- CSS3
- JavaScript puro no front-end
- Node.js
- Express
- SQLite
- API REST

## Funcionalidades Implementadas

- Login e logout com validacao no servidor
- Menu principal como tela inicial apos o login
- CRUD de produtos com busca, filtro, detalhes, edicao e exclusao controlada
- Caixa PDV com carrinho, desconto, forma de pagamento, troco e comprovante
- Registro de vendas com baixa automatica de estoque
- Historico de vendas com detalhes dos itens vendidos
- Relatorios com total do dia, total do mes, vendas, estoque baixo e mais vendidos
- Cadastro e listagem de funcionarios
- Configuracoes basicas do mercado
- Solicitacoes de reposicao ligadas a produtos com estoque baixo
- Banco relacional com tabelas e chaves estrangeiras

## Estrutura do Projeto

```text
/
|-- backend/
|   |-- db.js
|   |-- reset-db.js
|   `-- server.js
|-- css/
|   `-- style.css
|-- database/
|   `-- mercado.sql
|-- js/
|   |-- app.js
|   |-- auth.js
|   |-- caixa.js
|   |-- produtos.js
|   |-- relatorios.js
|   |-- usuarios.js
|   `-- vendas.js
|-- assets/
|   |-- icons/
|   `-- img/
|-- index.html
|-- login.html
|-- menu.html
|-- caixa.html
|-- produtos.html
|-- cadastro-produto.html
|-- editar-produto.html
|-- detalhes-produto.html
|-- vendas.html
|-- relatorios.html
|-- usuarios.html
|-- configuracoes.html
|-- package.json
`-- README.md
```

## Como Executar

1. Instale as dependencias:

```bash
npm install
```

2. Inicie o servidor:

```bash
npm start
```

3. Acesse no navegador:

```text
http://localhost:3000
```

## Credenciais Iniciais

```text
Administrador:
E-mail: admin@mercadolocal.com
Senha: 123456

Operador:
E-mail: caixa@mercadolocal.com
Senha: 123456
```

## Banco de Dados

O banco utilizado e SQLite. Ao iniciar o servidor, o sistema cria automaticamente o arquivo `database/mercado.db` e popula os dados iniciais quando necessario.

Tabelas principais:

- `usuarios`
- `produtos`
- `vendas`
- `venda_itens`
- `configuracoes`
- `solicitacoes_reposicao`

Para recriar o banco do zero:

```bash
npm run db:reset
```

## Rotas Principais da API

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/produtos`
- `POST /api/produtos`
- `PUT /api/produtos/:id`
- `DELETE /api/produtos/:id`
- `GET /api/usuarios`
- `POST /api/usuarios`
- `GET /api/vendas`
- `POST /api/vendas`
- `GET /api/relatorios/resumo`
- `GET /api/reposicoes`
- `POST /api/reposicoes`
- `PATCH /api/reposicoes/:id/status`
- `GET /api/configuracoes`
- `PUT /api/configuracoes`


## Integrantes do Grupo

- Gustavo Henrique Alves Ferreira
- Mayk Pereira Goncalves
- Joyce Fernandes
