const path = require("path");
const express = require("express");
const {
  run,
  get,
  all,
  exec,
  initDatabase,
  uuid,
  hashPassword,
  statusProduto
} = require("./db");

const app = express();
const port = process.env.PORT || 3000;
const tokens = new Map();

app.use(express.json({ limit: "1mb" }));

function mapProduto(row) {
  return {
    id: row.id,
    codigoBarras: row.codigo_barras,
    nome: row.nome,
    categoria: row.categoria,
    preco: row.preco,
    estoque: row.estoque,
    descricao: row.descricao,
    imagem: row.imagem,
    status: row.status
  };
}

function mapUsuario(row) {
  return {
    id: row.id,
    nome: row.nome,
    cargo: row.cargo,
    email: row.email,
    tipo: row.tipo
  };
}

function mapConfig(row) {
  return {
    mercadoNome: row.mercado_nome,
    slogan: row.slogan,
    tema: row.tema,
    caixaPadrao: row.caixa_padrao
  };
}

function mapReposicao(row) {
  return {
    id: row.id,
    produtoId: row.produto_id,
    produtoNome: row.produto_nome,
    quantidadeSolicitada: row.quantidade_solicitada,
    motivo: row.motivo,
    status: row.status,
    solicitanteId: row.solicitante_id,
    solicitanteNome: row.solicitante_nome,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em
  };
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.replace("Bearer ", "");
  const sessao = tokens.get(token);
  if (!sessao) {
    return res.status(401).json({ message: "Sessao expirada ou invalida." });
  }
  req.user = sessao;
  req.token = token;
  return next();
}

app.post("/api/auth/login", async (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).json({ message: "Informe email e senha." });
  }

  const usuario = await get("SELECT * FROM usuarios WHERE LOWER(email) = LOWER(?)", [email]);
  if (!usuario || usuario.senha_hash !== hashPassword(senha)) {
    return res.status(401).json({ message: "Credenciais invalidas." });
  }

  const token = uuid();
  const sessao = mapUsuario(usuario);
  tokens.set(token, sessao);
  return res.json({ token, usuario: sessao });
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  tokens.delete(req.token);
  return res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  return res.json({ usuario: req.user });
});

app.get("/api/produtos", requireAuth, async (req, res) => {
  const { busca = "", categoria = "" } = req.query;
  const params = [];
  let sql = "SELECT * FROM produtos WHERE 1 = 1";

  if (busca) {
    sql += " AND (LOWER(nome) LIKE ? OR LOWER(codigo_barras) LIKE ? OR LOWER(categoria) LIKE ?)";
    const termo = `%${String(busca).toLowerCase()}%`;
    params.push(termo, termo, termo);
  }

  if (categoria) {
    sql += " AND categoria = ?";
    params.push(categoria);
  }

  sql += " ORDER BY nome";
  const produtos = await all(sql, params);
  return res.json(produtos.map(mapProduto));
});

app.get("/api/produtos/:id", requireAuth, async (req, res) => {
  const produto = await get("SELECT * FROM produtos WHERE id = ?", [req.params.id]);
  if (!produto) return res.status(404).json({ message: "Produto nao encontrado." });
  return res.json(mapProduto(produto));
});

app.post("/api/produtos", requireAuth, async (req, res) => {
  const data = req.body;
  const estoque = Number(data.estoque || 0);
  const id = uuid();
  try {
    await run(
      `INSERT INTO produtos (id, codigo_barras, nome, categoria, preco, estoque, descricao, imagem, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.codigoBarras,
        data.nome,
        data.categoria,
        Number(data.preco || 0),
        estoque,
        data.descricao || "",
        data.imagem || "produto-generico.png",
        statusProduto(estoque)
      ]
    );
    const produto = await get("SELECT * FROM produtos WHERE id = ?", [id]);
    return res.status(201).json(mapProduto(produto));
  } catch (error) {
    return res.status(400).json({ message: "Nao foi possivel cadastrar o produto.", detail: error.message });
  }
});

app.put("/api/produtos/:id", requireAuth, async (req, res) => {
  const data = req.body;
  const produto = await get("SELECT * FROM produtos WHERE id = ?", [req.params.id]);
  if (!produto) return res.status(404).json({ message: "Produto nao encontrado." });
  const estoque = Number(data.estoque || 0);
  try {
    await run(
      `UPDATE produtos
       SET codigo_barras = ?, nome = ?, categoria = ?, preco = ?, estoque = ?, descricao = ?, imagem = ?,
           status = ?, atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        data.codigoBarras,
        data.nome,
        data.categoria,
        Number(data.preco || 0),
        estoque,
        data.descricao || "",
        data.imagem || "produto-generico.png",
        statusProduto(estoque),
        req.params.id
      ]
    );
    const atualizado = await get("SELECT * FROM produtos WHERE id = ?", [req.params.id]);
    return res.json(mapProduto(atualizado));
  } catch (error) {
    return res.status(400).json({ message: "Nao foi possivel atualizar o produto.", detail: error.message });
  }
});

app.delete("/api/produtos/:id", requireAuth, async (req, res) => {
  const usado = await get("SELECT COUNT(*) AS total FROM venda_itens WHERE produto_id = ?", [req.params.id]);
  if (usado.total > 0) {
    return res.status(409).json({ message: "Produto possui historico de vendas e nao pode ser excluido." });
  }
  await run("DELETE FROM produtos WHERE id = ?", [req.params.id]);
  return res.json({ ok: true });
});

app.get("/api/usuarios", requireAuth, async (req, res) => {
  const usuarios = await all("SELECT * FROM usuarios ORDER BY nome");
  return res.json(usuarios.map(mapUsuario));
});

app.post("/api/usuarios", requireAuth, async (req, res) => {
  const data = req.body;
  const id = uuid();
  try {
    await run(
      "INSERT INTO usuarios (id, nome, cargo, email, senha_hash, tipo) VALUES (?, ?, ?, ?, ?, ?)",
      [id, data.nome, data.cargo, data.email, hashPassword(data.senha), data.tipo || "operador"]
    );
    const usuario = await get("SELECT * FROM usuarios WHERE id = ?", [id]);
    return res.status(201).json(mapUsuario(usuario));
  } catch (error) {
    return res.status(400).json({ message: "Nao foi possivel cadastrar o usuario.", detail: error.message });
  }
});

app.delete("/api/usuarios/:id", requireAuth, async (req, res) => {
  const usuario = await get("SELECT email FROM usuarios WHERE id = ?", [req.params.id]);
  if (usuario?.email === "admin@mercadolocal.com") {
    return res.status(409).json({ message: "Usuario administrador inicial nao pode ser removido." });
  }
  await run("DELETE FROM usuarios WHERE id = ?", [req.params.id]);
  return res.json({ ok: true });
});

app.get("/api/vendas", requireAuth, async (req, res) => {
  const vendas = await all("SELECT * FROM vendas ORDER BY data_iso DESC");
  for (const venda of vendas) {
    venda.itens = await all("SELECT * FROM venda_itens WHERE venda_id = ?", [venda.id]);
  }
  return res.json(vendas.map((venda) => ({
    id: venda.id,
    numero: venda.numero,
    dataISO: venda.data_iso,
    operadorId: venda.operador_id,
    operadorNome: venda.operador_nome,
    subtotal: venda.subtotal,
    desconto: venda.desconto,
    total: venda.total,
    pagamento: venda.pagamento,
    valorRecebido: venda.valor_recebido,
    troco: venda.troco,
    itens: venda.itens.map((item) => ({
      produtoId: item.produto_id,
      nome: item.nome_produto,
      quantidade: item.quantidade,
      preco: item.preco_unitario,
      total: item.total_item
    }))
  })));
});

app.get("/api/vendas/:id", requireAuth, async (req, res) => {
  const vendas = await all("SELECT * FROM vendas WHERE id = ?", [req.params.id]);
  if (!vendas.length) return res.status(404).json({ message: "Venda nao encontrada." });
  const itens = await all("SELECT * FROM venda_itens WHERE venda_id = ?", [req.params.id]);
  const venda = vendas[0];
  return res.json({
    id: venda.id,
    numero: venda.numero,
    dataISO: venda.data_iso,
    operadorId: venda.operador_id,
    operadorNome: venda.operador_nome,
    subtotal: venda.subtotal,
    desconto: venda.desconto,
    total: venda.total,
    pagamento: venda.pagamento,
    valorRecebido: venda.valor_recebido,
    troco: venda.troco,
    itens: itens.map((item) => ({
      produtoId: item.produto_id,
      nome: item.nome_produto,
      quantidade: item.quantidade,
      preco: item.preco_unitario,
      total: item.total_item
    }))
  });
});

app.post("/api/vendas", requireAuth, async (req, res) => {
  const { itens = [], desconto = 0, pagamento, valorRecebido = 0 } = req.body;
  if (!itens.length) return res.status(400).json({ message: "Venda sem itens." });

  try {
    await exec("BEGIN TRANSACTION");
    const produtosVenda = [];
    for (const item of itens) {
      const produto = await get("SELECT * FROM produtos WHERE id = ?", [item.produtoId]);
      if (!produto || produto.estoque < item.quantidade) {
        throw new Error(`Estoque insuficiente para ${item.nome || "produto"}.`);
      }
      produtosVenda.push({ produto, quantidade: Number(item.quantidade) });
    }

    const subtotal = produtosVenda.reduce((acc, item) => acc + (item.produto.preco * item.quantidade), 0);
    const descontoAplicado = Math.min(Number(desconto || 0), subtotal);
    const total = Math.max(subtotal - descontoAplicado, 0);
    const troco = pagamento === "Dinheiro" ? Math.max(Number(valorRecebido || 0) - total, 0) : 0;
    if (pagamento === "Dinheiro" && Number(valorRecebido || 0) < total) {
      throw new Error("Valor recebido menor que o total.");
    }

    const vendaId = uuid();
    const numero = `VD-${Date.now().toString().slice(-8)}`;
    const dataISO = new Date().toISOString();
    await run(
      `INSERT INTO vendas (id, numero, data_iso, operador_id, operador_nome, subtotal, desconto, total, pagamento, valor_recebido, troco)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [vendaId, numero, dataISO, req.user.id, req.user.nome, subtotal, descontoAplicado, total, pagamento, Number(valorRecebido || 0), troco]
    );

    for (const item of produtosVenda) {
      const totalItem = item.produto.preco * item.quantidade;
      const novoEstoque = item.produto.estoque - item.quantidade;
      await run(
        `INSERT INTO venda_itens (venda_id, produto_id, nome_produto, quantidade, preco_unitario, total_item)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [vendaId, item.produto.id, item.produto.nome, item.quantidade, item.produto.preco, totalItem]
      );
      await run(
        "UPDATE produtos SET estoque = ?, status = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?",
        [novoEstoque, statusProduto(novoEstoque), item.produto.id]
      );
      if (novoEstoque <= 5) {
        const existente = await get(
          "SELECT id FROM solicitacoes_reposicao WHERE produto_id = ? AND status != 'concluida'",
          [item.produto.id]
        );
        if (!existente) {
          const agora = new Date().toISOString();
          await run(
            `INSERT INTO solicitacoes_reposicao
             (id, produto_id, produto_nome, quantidade_solicitada, motivo, status, solicitante_id, solicitante_nome, criado_em, atualizado_em)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [uuid(), item.produto.id, item.produto.nome, 20, "Reposicao sugerida automaticamente apos venda.", "aberta", req.user.id, req.user.nome, agora, agora]
          );
        }
      }
    }

    await exec("COMMIT");
    const venda = await get("SELECT * FROM vendas WHERE id = ?", [vendaId]);
    const vendaItens = await all("SELECT * FROM venda_itens WHERE venda_id = ?", [vendaId]);
    return res.status(201).json({
      id: venda.id,
      numero: venda.numero,
      dataISO: venda.data_iso,
      operadorId: venda.operador_id,
      operadorNome: venda.operador_nome,
      subtotal: venda.subtotal,
      desconto: venda.desconto,
      total: venda.total,
      pagamento: venda.pagamento,
      valorRecebido: venda.valor_recebido,
      troco: venda.troco,
      itens: vendaItens.map((item) => ({
        produtoId: item.produto_id,
        nome: item.nome_produto,
        quantidade: item.quantidade,
        preco: item.preco_unitario,
        total: item.total_item
      }))
    });
  } catch (error) {
    await exec("ROLLBACK").catch(() => {});
    return res.status(400).json({ message: error.message });
  }
});

app.get("/api/relatorios/resumo", requireAuth, async (req, res) => {
  const totalDia = await get("SELECT COALESCE(SUM(total), 0) AS total FROM vendas WHERE DATE(data_iso) = DATE('now')");
  const totalMes = await get("SELECT COALESCE(SUM(total), 0) AS total FROM vendas WHERE STRFTIME('%Y-%m', data_iso) = STRFTIME('%Y-%m', 'now')");
  const qtdVendas = await get("SELECT COUNT(*) AS total FROM vendas");
  const estoqueBaixo = await all("SELECT * FROM produtos WHERE estoque <= 10 ORDER BY estoque ASC, nome ASC");
  const maisVendidos = await all(`
    SELECT nome_produto AS nome, SUM(quantidade) AS quantidade
    FROM venda_itens
    GROUP BY produto_id, nome_produto
    ORDER BY quantidade DESC
    LIMIT 5
  `);

  return res.json({
    totalDia: totalDia.total,
    totalMes: totalMes.total,
    quantidadeVendas: qtdVendas.total,
    estoqueBaixo: estoqueBaixo.map(mapProduto),
    produtosMaisVendidos: maisVendidos
  });
});

app.get("/api/reposicoes", requireAuth, async (req, res) => {
  const rows = await all("SELECT * FROM solicitacoes_reposicao ORDER BY criado_em DESC");
  return res.json(rows.map(mapReposicao));
});

app.post("/api/reposicoes", requireAuth, async (req, res) => {
  const { produtoId, quantidadeSolicitada = 20, motivo = "Solicitacao manual de reposicao." } = req.body;
  const produto = await get("SELECT * FROM produtos WHERE id = ?", [produtoId]);
  if (!produto) return res.status(404).json({ message: "Produto nao encontrado." });
  const agora = new Date().toISOString();
  const id = uuid();
  await run(
    `INSERT INTO solicitacoes_reposicao
     (id, produto_id, produto_nome, quantidade_solicitada, motivo, status, solicitante_id, solicitante_nome, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, produto.id, produto.nome, Number(quantidadeSolicitada || 20), motivo, "aberta", req.user.id, req.user.nome, agora, agora]
  );
  const reposicao = await get("SELECT * FROM solicitacoes_reposicao WHERE id = ?", [id]);
  return res.status(201).json(mapReposicao(reposicao));
});

app.patch("/api/reposicoes/:id/status", requireAuth, async (req, res) => {
  const statusPermitidos = ["aberta", "em_andamento", "concluida"];
  if (!statusPermitidos.includes(req.body.status)) {
    return res.status(400).json({ message: "Status invalido." });
  }
  await run(
    "UPDATE solicitacoes_reposicao SET status = ?, atualizado_em = ? WHERE id = ?",
    [req.body.status, new Date().toISOString(), req.params.id]
  );
  const reposicao = await get("SELECT * FROM solicitacoes_reposicao WHERE id = ?", [req.params.id]);
  if (!reposicao) return res.status(404).json({ message: "Solicitacao nao encontrada." });
  return res.json(mapReposicao(reposicao));
});

app.get("/api/configuracoes", requireAuth, async (req, res) => {
  const config = await get("SELECT * FROM configuracoes WHERE id = 1");
  return res.json(mapConfig(config));
});

app.put("/api/configuracoes", requireAuth, async (req, res) => {
  await run(
    "UPDATE configuracoes SET mercado_nome = ?, slogan = ?, tema = ?, caixa_padrao = ? WHERE id = 1",
    [req.body.mercadoNome, req.body.slogan, req.body.tema, req.body.caixaPadrao]
  );
  const config = await get("SELECT * FROM configuracoes WHERE id = 1");
  return res.json(mapConfig(config));
});

app.use(express.static(path.join(__dirname, "..")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "index.html"));
});

initDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`Sistema PDV Mercado Local rodando em http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Falha ao iniciar o banco de dados:", error);
    process.exit(1);
  });
