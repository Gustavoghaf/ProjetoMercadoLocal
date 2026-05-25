const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const databaseDir = path.join(__dirname, "..", "database");
const databasePath = path.join(databaseDir, "mercado.db");

if (!fs.existsSync(databaseDir)) {
  fs.mkdirSync(databaseDir, { recursive: true });
}

const db = new DatabaseSync(databasePath);
db.exec("PRAGMA foreign_keys = ON");

function run(sql, params = []) {
  const result = db.prepare(sql).run(...params);
  return Promise.resolve({ id: result.lastInsertRowid, changes: result.changes });
}

function get(sql, params = []) {
  return Promise.resolve(db.prepare(sql).get(...params));
}

function all(sql, params = []) {
  return Promise.resolve(db.prepare(sql).all(...params));
}

function exec(sql) {
  db.exec(sql);
  return Promise.resolve();
}

function uuid() {
  return crypto.randomUUID();
}

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password)).digest("hex");
}

function statusProduto(estoque) {
  const quantidade = Number(estoque) || 0;
  if (quantidade === 0) return "Sem Estoque";
  if (quantidade <= 10) return "Estoque Baixo";
  return "Ativo";
}

async function initDatabase() {
  await exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      cargo TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      senha_hash TEXT NOT NULL,
      tipo TEXT NOT NULL,
      criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS produtos (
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

    CREATE TABLE IF NOT EXISTS vendas (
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

    CREATE TABLE IF NOT EXISTS venda_itens (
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

    CREATE TABLE IF NOT EXISTS configuracoes (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      mercado_nome TEXT NOT NULL,
      slogan TEXT NOT NULL,
      tema TEXT NOT NULL,
      caixa_padrao TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS solicitacoes_reposicao (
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
  `);

  await seedDatabase();
}

async function seedDatabase() {
  const totalUsuarios = await get("SELECT COUNT(*) AS total FROM usuarios");
  if (!totalUsuarios.total) {
    await run(
      "INSERT INTO usuarios (id, nome, cargo, email, senha_hash, tipo) VALUES (?, ?, ?, ?, ?, ?)",
      [uuid(), "Administrador Geral", "Gerente do Sistema", "admin@mercadolocal.com", hashPassword("123456"), "administrador"]
    );
    await run(
      "INSERT INTO usuarios (id, nome, cargo, email, senha_hash, tipo) VALUES (?, ?, ?, ?, ?, ?)",
      [uuid(), "Joana Operadora", "Operadora de Caixa", "caixa@mercadolocal.com", hashPassword("123456"), "operador"]
    );
  }

  const totalProdutos = await get("SELECT COUNT(*) AS total FROM produtos");
  if (!totalProdutos.total) {
    const produtos = [
      ["7891000100103", "Arroz Tipo 1", "Mercearia", 29.9, 45, "Pacote de arroz tipo 1 com 5kg.", "arroz.png"],
      ["7891000100104", "Feijao Carioca", "Mercearia", 8.5, 30, "Feijao carioca selecionado 1kg.", "feijao.png"],
      ["7891000100105", "Refrigerante Cola", "Bebidas", 9.99, 22, "Refrigerante cola 2 litros.", "refrigerante.png"],
      ["7891000100106", "Cafe Torrado", "Mercearia", 16.75, 18, "Cafe torrado e moido 500g.", "cafe.png"],
      ["7891000100107", "Acucar Refinado", "Mercearia", 5.49, 50, "Acucar refinado 1kg.", "acucar.png"],
      ["7891000100108", "Leite Integral", "Laticinios", 4.99, 12, "Leite integral 1 litro.", "leite.png"],
      ["7891000100109", "Macarrao Espaguete", "Massas", 4.29, 27, "Macarrao espaguete 500g.", "macarrao.png"],
      ["7891000100110", "Biscoito Recheado", "Mercearia", 3.99, 8, "Biscoito recheado sabor chocolate.", "biscoito.png"]
    ];

    for (const produto of produtos) {
      const [codigo, nome, categoria, preco, estoque, descricao, imagem] = produto;
      await run(
        `INSERT INTO produtos (id, codigo_barras, nome, categoria, preco, estoque, descricao, imagem, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [uuid(), codigo, nome, categoria, preco, estoque, descricao, imagem, statusProduto(estoque)]
      );
    }
  }

  const config = await get("SELECT id FROM configuracoes WHERE id = 1");
  if (!config) {
    await run(
      "INSERT INTO configuracoes (id, mercado_nome, slogan, tema, caixa_padrao) VALUES (1, ?, ?, ?, ?)",
      ["Mercado Local", "Eficiencia e controle no ponto de venda", "administrativo", "Caixa 01"]
    );
  }
}

module.exports = {
  db,
  run,
  get,
  all,
  exec,
  initDatabase,
  uuid,
  hashPassword,
  statusProduto,
  databasePath
};
