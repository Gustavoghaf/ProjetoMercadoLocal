PRAGMA foreign_keys = ON;

CREATE TABLE usuarios (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  cargo TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  tipo TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE produtos (
  id TEXT PRIMARY KEY,
  codigo_barras TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  preco REAL NOT NULL,
  estoque INTEGER NOT NULL,
  descricao TEXT,
  imagem TEXT,
  status TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vendas (
  id TEXT PRIMARY KEY,
  numero TEXT NOT NULL UNIQUE,
  data_iso TEXT NOT NULL,
  operador_id TEXT NOT NULL,
  operador_nome TEXT NOT NULL,
  subtotal REAL NOT NULL,
  desconto REAL NOT NULL,
  total REAL NOT NULL,
  pagamento TEXT NOT NULL,
  valor_recebido REAL NOT NULL,
  troco REAL NOT NULL,
  FOREIGN KEY (operador_id) REFERENCES usuarios(id)
);

CREATE TABLE venda_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venda_id TEXT NOT NULL,
  produto_id TEXT NOT NULL,
  nome_produto TEXT NOT NULL,
  quantidade INTEGER NOT NULL,
  preco_unitario REAL NOT NULL,
  total_item REAL NOT NULL,
  FOREIGN KEY (venda_id) REFERENCES vendas(id) ON DELETE CASCADE,
  FOREIGN KEY (produto_id) REFERENCES produtos(id)
);

CREATE TABLE configuracoes (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mercado_nome TEXT NOT NULL,
  slogan TEXT NOT NULL,
  tema TEXT NOT NULL,
  caixa_padrao TEXT NOT NULL
);

CREATE TABLE solicitacoes_reposicao (
  id TEXT PRIMARY KEY,
  produto_id TEXT NOT NULL,
  produto_nome TEXT NOT NULL,
  quantidade_solicitada INTEGER NOT NULL,
  motivo TEXT NOT NULL,
  status TEXT NOT NULL,
  solicitante_id TEXT NOT NULL,
  solicitante_nome TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL,
  FOREIGN KEY (produto_id) REFERENCES produtos(id),
  FOREIGN KEY (solicitante_id) REFERENCES usuarios(id)
);

INSERT INTO usuarios (id, nome, cargo, email, senha_hash, tipo) VALUES
('usuario-admin', 'Administrador Geral', 'Gerente do Sistema', 'admin@mercadolocal.com', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'administrador'),
('usuario-caixa', 'Joana Operadora', 'Operadora de Caixa', 'caixa@mercadolocal.com', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'operador');

INSERT INTO configuracoes (id, mercado_nome, slogan, tema, caixa_padrao) VALUES
(1, 'Mercado Local', 'Eficiencia e controle no ponto de venda', 'administrativo', 'Caixa 01');

INSERT INTO produtos (id, codigo_barras, nome, categoria, preco, estoque, descricao, imagem, status) VALUES
('produto-arroz', '7891000100103', 'Arroz Tipo 1', 'Mercearia', 29.90, 45, 'Pacote de arroz tipo 1 com 5kg.', 'arroz.png', 'Ativo'),
('produto-feijao', '7891000100104', 'Feijao Carioca', 'Mercearia', 8.50, 30, 'Feijao carioca selecionado 1kg.', 'feijao.png', 'Ativo'),
('produto-refrigerante', '7891000100105', 'Refrigerante Cola', 'Bebidas', 9.99, 22, 'Refrigerante cola 2 litros.', 'refrigerante.png', 'Ativo'),
('produto-cafe', '7891000100106', 'Cafe Torrado', 'Mercearia', 16.75, 18, 'Cafe torrado e moido 500g.', 'cafe.png', 'Ativo'),
('produto-acucar', '7891000100107', 'Acucar Refinado', 'Mercearia', 5.49, 50, 'Acucar refinado 1kg.', 'acucar.png', 'Ativo'),
('produto-leite', '7891000100108', 'Leite Integral', 'Laticinios', 4.99, 12, 'Leite integral 1 litro.', 'leite.png', 'Ativo'),
('produto-macarrao', '7891000100109', 'Macarrao Espaguete', 'Massas', 4.29, 27, 'Macarrao espaguete 500g.', 'macarrao.png', 'Ativo'),
('produto-biscoito', '7891000100110', 'Biscoito Recheado', 'Mercearia', 3.99, 8, 'Biscoito recheado sabor chocolate.', 'biscoito.png', 'Estoque Baixo');
