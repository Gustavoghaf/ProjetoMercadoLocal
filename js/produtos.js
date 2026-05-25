const ProdutosModule = (() => {
  let todosProdutos = [];

  async function renderTable() {
    const tabela = document.getElementById("produtosTabela");
    if (!tabela) return;

    const busca = document.getElementById("produtoBusca")?.value.trim().toLowerCase() || "";
    const categoria = document.getElementById("produtoCategoriaFiltro")?.value || "";
    const produtos = todosProdutos.filter((produto) => {
      const matchBusca = !busca || [produto.nome, produto.codigoBarras, produto.categoria].join(" ").toLowerCase().includes(busca);
      const matchCategoria = !categoria || produto.categoria === categoria;
      return matchBusca && matchCategoria;
    });

    tabela.innerHTML = produtos.length ? produtos.map((produto) => `
      <tr>
        <td>${produto.codigoBarras}</td>
        <td>${produto.nome}</td>
        <td>${produto.categoria}</td>
        <td>${MercadoUI.formatCurrency(produto.preco)}</td>
        <td>${produto.estoque}</td>
        <td>${renderStatus(produto.status)}</td>
        <td>
          <div class="table-actions">
            <a class="btn btn-outline btn-xs" href="detalhes-produto.html?id=${produto.id}">Detalhes</a>
            <a class="btn btn-outline btn-xs" href="editar-produto.html?id=${produto.id}">Editar</a>
            <button class="btn btn-outline btn-xs" data-repor-id="${produto.id}">Reposicao</button>
            <button class="btn btn-danger btn-xs" data-delete-id="${produto.id}">Excluir</button>
          </div>
        </td>
      </tr>
    `).join("") : `<tr><td colspan="7" class="muted">Nenhum produto encontrado.</td></tr>`;

    document.getElementById("produtoContador").textContent = `${produtos.length} registros`;

    tabela.querySelectorAll("[data-delete-id]").forEach((button) => {
      button.addEventListener("click", () => handleDelete(button.dataset.deleteId));
    });
    tabela.querySelectorAll("[data-repor-id]").forEach((button) => {
      button.addEventListener("click", () => handleReposicao(button.dataset.reporId));
    });
  }

  function renderStatus(status) {
    if (status === "Sem Estoque") return `<span class="status-badge status-out">${status}</span>`;
    if (status === "Estoque Baixo") return `<span class="status-badge status-low">${status}</span>`;
    return `<span class="status-badge status-ok">${status}</span>`;
  }

  function populateCategorias() {
    const select = document.getElementById("produtoCategoriaFiltro");
    if (!select) return;
    const categorias = [...new Set(todosProdutos.map((produto) => produto.categoria))].sort();
    select.innerHTML = `<option value="">Todas</option>${categorias.map((categoria) => `<option value="${categoria}">${categoria}</option>`).join("")}`;
  }

  async function setupList() {
    if (!document.getElementById("produtosTabela")) return;
    try {
      todosProdutos = await MercadoAPI.getProdutos();
      populateCategorias();
      await renderTable();
      document.getElementById("produtoBusca")?.addEventListener("input", renderTable);
      document.getElementById("produtoCategoriaFiltro")?.addEventListener("change", renderTable);
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  async function handleDelete(id) {
    const produto = todosProdutos.find((item) => item.id === id);
    if (!produto) return;
    if (!MercadoUI.confirmAction(`Excluir o produto "${produto.nome}"?`)) return;
    try {
      await MercadoAPI.deleteProduto(id);
      todosProdutos = await MercadoAPI.getProdutos();
      MercadoUI.showToast("Produto removido com sucesso.", "success");
      populateCategorias();
      await renderTable();
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  async function handleReposicao(id) {
    const produto = todosProdutos.find((item) => item.id === id);
    if (!produto) return;
    const quantidade = window.prompt(`Quantidade para solicitar reposicao de "${produto.nome}":`, "20");
    if (!quantidade) return;
    try {
      await MercadoAPI.createReposicao({
        produtoId: id,
        quantidadeSolicitada: Number(quantidade),
        motivo: `Solicitacao manual para reposicao de ${produto.nome}.`
      });
      MercadoUI.showToast("Solicitacao de reposicao criada.", "success");
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  async function setupForm() {
    const form = document.getElementById("produtoForm");
    if (!form) return;

    const page = document.body.dataset.page;
    const produtoId = MercadoUI.getQueryParam("id");

    if (page === "editar-produto") {
      try {
        const produto = await MercadoAPI.getProduto(produtoId);
        form.nome.value = produto.nome;
        form.codigoBarras.value = produto.codigoBarras;
        form.categoria.value = produto.categoria;
        form.preco.value = produto.preco;
        form.estoque.value = produto.estoque;
        form.descricao.value = produto.descricao || "";
        form.imagem.value = produto.imagem || "";
      } catch (error) {
        MercadoUI.showToast(error.message, "error");
        setTimeout(() => window.location.href = "produtos.html", 900);
        return;
      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = getFormData(form);
      MercadoUI.showLoading(page === "editar-produto" ? "Atualizando produto..." : "Salvando produto...");
      try {
        if (page === "editar-produto") {
          await MercadoAPI.updateProduto(produtoId, data);
          MercadoUI.showToast("Produto atualizado com sucesso.", "success");
        } else {
          await MercadoAPI.createProduto(data);
          MercadoUI.showToast("Produto cadastrado com sucesso.", "success");
        }
        window.location.href = "produtos.html";
      } catch (error) {
        MercadoUI.showToast(error.message, "error");
      } finally {
        MercadoUI.hideLoading();
      }
    });
  }

  function getFormData(form) {
    return {
      nome: form.nome.value.trim(),
      codigoBarras: form.codigoBarras.value.trim(),
      categoria: form.categoria.value.trim(),
      preco: MercadoUI.parseNumber(form.preco.value),
      estoque: Number(form.estoque.value || 0),
      descricao: form.descricao.value.trim(),
      imagem: form.imagem.value.trim() || "produto-generico.png"
    };
  }

  async function setupDetalhes() {
    const container = document.getElementById("produtoDetalhesContainer");
    if (!container) return;
    try {
      const produto = await MercadoAPI.getProduto(MercadoUI.getQueryParam("id"));
      document.getElementById("detalhesEditarLink").href = `editar-produto.html?id=${produto.id}`;
      container.innerHTML = `
        <div class="details-grid">
          <div class="product-visual">📦</div>
          <div class="detail-grid">
            <article><strong>Nome</strong><span>${produto.nome}</span></article>
            <article><strong>Codigo de barras</strong><span>${produto.codigoBarras}</span></article>
            <article><strong>Categoria</strong><span>${produto.categoria}</span></article>
            <article><strong>Preco</strong><span>${MercadoUI.formatCurrency(produto.preco)}</span></article>
            <article><strong>Estoque</strong><span>${produto.estoque} unidades</span></article>
            <article><strong>Status</strong><span>${renderStatus(produto.status)}</span></article>
            <article><strong>Imagem</strong><span>${produto.imagem || "Sem imagem informada"}</span></article>
            <article><strong>Descricao</strong><span>${produto.descricao || "Sem descricao cadastrada."}</span></article>
          </div>
        </div>
      `;
    } catch (error) {
      container.innerHTML = `<p class="muted">${error.message}</p>`;
    }
  }

  return {
    async init() {
      await setupList();
      await setupForm();
      await setupDetalhes();
    }
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  ProdutosModule.init();
});
