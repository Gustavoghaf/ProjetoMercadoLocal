const CaixaModule = (() => {
  const state = {
    carrinho: [],
    produtos: [],
    ultimoProdutoId: null
  };

  async function init() {
    if (document.body.dataset.page !== "caixa") return;
    setupHeader();
    bindEvents();
    await refreshProdutos();
    renderCarrinho();
    renderAlertas();
  }

  async function refreshProdutos() {
    state.produtos = await MercadoAPI.getProdutos();
    renderSugestoes();
  }

  function setupHeader() {
    const sessao = MercadoSession.getUser();
    document.getElementById("pdvOperadorNome").textContent = sessao?.nome || "-";
    document.getElementById("pdvDataAtual").textContent = new Date().toLocaleDateString("pt-BR");
  }

  function bindEvents() {
    document.getElementById("pdvBusca").addEventListener("input", renderSugestoes);
    document.getElementById("pdvAdicionarCodigo").addEventListener("click", addByCode);
    document.getElementById("pdvCodigo").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addByCode();
      }
    });
    document.getElementById("pdvDesconto").addEventListener("input", renderCarrinho);
    document.getElementById("pdvPagamento").addEventListener("change", updatePaymentFields);
    document.getElementById("pdvValorRecebido").addEventListener("input", renderCarrinho);
    document.getElementById("pdvFinalizar").addEventListener("click", finalizarVenda);
    document.getElementById("pdvCancelar").addEventListener("click", cancelarVenda);
  }

  function renderSugestoes() {
    const container = document.getElementById("pdvSugestoes");
    const query = document.getElementById("pdvBusca").value.trim().toLowerCase();
    let produtos = state.produtos.filter((produto) => produto.estoque > 0);
    if (query) {
      produtos = produtos.filter((produto) => [produto.nome, produto.codigoBarras, produto.categoria].join(" ").toLowerCase().includes(query));
    }

    const top = produtos.slice(0, 6);
    container.innerHTML = top.length ? top.map((produto) => `
      <article class="suggestion-card">
        <div>
          <strong>${produto.nome}</strong>
          <p class="muted">${produto.categoria} - ${produto.codigoBarras}</p>
          <span>${MercadoUI.formatCurrency(produto.preco)} - Estoque ${produto.estoque}</span>
        </div>
        <button class="btn btn-primary btn-xs" data-add-id="${produto.id}">Adicionar</button>
      </article>
    `).join("") : `<div class="empty-state-inline"><p>Nenhum produto disponivel para esta busca.</p></div>`;

    container.querySelectorAll("[data-add-id]").forEach((button) => {
      button.addEventListener("click", () => addProduto(button.dataset.addId));
    });
  }

  function addByCode() {
    const codigo = document.getElementById("pdvCodigo").value.trim();
    if (!codigo) {
      MercadoUI.showToast("Informe um codigo para adicionar o item.", "error");
      return;
    }

    const produto = state.produtos.find((item) => item.codigoBarras === codigo);
    if (!produto || produto.estoque <= 0) {
      MercadoUI.showToast("Produto nao encontrado ou sem estoque disponivel.", "error");
      return;
    }

    addProduto(produto.id);
    document.getElementById("pdvCodigo").value = "";
  }

  function addProduto(produtoId) {
    const produto = state.produtos.find((item) => item.id === produtoId);
    if (!produto || produto.estoque <= 0) {
      MercadoUI.showToast("Produto indisponivel no momento.", "error");
      return;
    }

    const existente = state.carrinho.find((item) => item.produtoId === produtoId);
    const quantidadeAtual = existente ? existente.quantidade : 0;
    if (quantidadeAtual >= produto.estoque) {
      MercadoUI.showToast("Quantidade maxima em estoque atingida.", "error");
      return;
    }

    if (existente) existente.quantidade += 1;
    else {
      state.carrinho.push({
        produtoId,
        nome: produto.nome,
        codigoBarras: produto.codigoBarras,
        preco: produto.preco,
        quantidade: 1
      });
    }

    state.ultimoProdutoId = produtoId;
    playBip();
    MercadoUI.showToast(`${produto.nome} adicionado ao carrinho.`, "success");
    renderCarrinho();
  }

  function playBip() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.type = "square";
    oscillator.frequency.value = 840;
    gain.gain.value = 0.04;
    oscillator.start();
    oscillator.stop(context.currentTime + 0.08);
  }

  function changeQty(produtoId, delta) {
    const item = state.carrinho.find((cartItem) => cartItem.produtoId === produtoId);
    const produto = state.produtos.find((product) => product.id === produtoId);
    if (!item || !produto) return;

    const novaQuantidade = item.quantidade + delta;
    if (novaQuantidade <= 0) {
      removeItem(produtoId);
      return;
    }

    if (novaQuantidade > produto.estoque) {
      MercadoUI.showToast("Estoque insuficiente para aumentar esta quantidade.", "error");
      return;
    }

    item.quantidade = novaQuantidade;
    renderCarrinho();
  }

  function removeItem(produtoId) {
    state.carrinho = state.carrinho.filter((item) => item.produtoId !== produtoId);
    renderCarrinho();
  }

  function getResumo() {
    const subtotal = state.carrinho.reduce((acc, item) => acc + (item.preco * item.quantidade), 0);
    const desconto = Math.min(MercadoUI.parseNumber(document.getElementById("pdvDesconto").value), subtotal);
    const total = Math.max(subtotal - desconto, 0);
    const pagamento = document.getElementById("pdvPagamento").value;
    const valorRecebido = MercadoUI.parseNumber(document.getElementById("pdvValorRecebido").value);
    const troco = pagamento === "Dinheiro" ? Math.max(valorRecebido - total, 0) : 0;
    return { subtotal, desconto, total, pagamento, valorRecebido, troco };
  }

  function updatePaymentFields() {
    const pagamento = document.getElementById("pdvPagamento").value;
    const wrapper = document.getElementById("pdvValorRecebidoWrapper");
    wrapper.classList.toggle("hidden", pagamento !== "Dinheiro");
    if (pagamento !== "Dinheiro") {
      document.getElementById("pdvValorRecebido").value = "0";
    }
    renderCarrinho();
  }

  function renderCarrinho() {
    const container = document.getElementById("pdvCarrinho");
    const resumo = getResumo();
    const totalItens = state.carrinho.reduce((acc, item) => acc + item.quantidade, 0);

    document.getElementById("pdvSubtotal").textContent = MercadoUI.formatCurrency(resumo.subtotal);
    document.getElementById("pdvTotal").textContent = MercadoUI.formatCurrency(resumo.total);
    document.getElementById("pdvTroco").textContent = MercadoUI.formatCurrency(resumo.troco);
    document.getElementById("pdvTotalItensBadge").textContent = `${totalItens} itens`;

    if (!state.carrinho.length) {
      container.className = "cart-list empty-state-inline";
      container.innerHTML = "<p>Nenhum produto adicionado ao carrinho.</p>";
    } else {
      container.className = "cart-list";
      container.innerHTML = state.carrinho.map((item) => `
        <article class="cart-item ${state.ultimoProdutoId === item.produtoId ? "fresh" : ""}">
          <div>
            <strong>${item.nome}</strong>
            <p class="muted">${item.codigoBarras}</p>
            <span>${MercadoUI.formatCurrency(item.preco)} cada</span>
          </div>
          <div class="qty-control">
            <button type="button" data-qty-id="${item.produtoId}" data-delta="-1">-</button>
            <strong>${item.quantidade}</strong>
            <button type="button" data-qty-id="${item.produtoId}" data-delta="1">+</button>
          </div>
          <div class="table-actions">
            <strong>${MercadoUI.formatCurrency(item.preco * item.quantidade)}</strong>
            <button class="btn btn-danger btn-xs" data-remove-id="${item.produtoId}">Remover</button>
          </div>
        </article>
      `).join("");
    }

    container.querySelectorAll("[data-qty-id]").forEach((button) => {
      button.addEventListener("click", () => changeQty(button.dataset.qtyId, Number(button.dataset.delta)));
    });
    container.querySelectorAll("[data-remove-id]").forEach((button) => {
      button.addEventListener("click", () => removeItem(button.dataset.removeId));
    });

    setTimeout(() => {
      state.ultimoProdutoId = null;
      container.querySelectorAll(".fresh").forEach((item) => item.classList.remove("fresh"));
    }, 600);
  }

  function renderAlertas() {
    const container = document.getElementById("pdvAlertas");
    const alertas = state.produtos.filter((produto) => produto.estoque <= 10).slice(0, 4);
    container.innerHTML = alertas.length ? alertas.map((produto) => `
      <div class="mini-list-item">
        <strong>${produto.nome}</strong>
        <span>Estoque atual: ${produto.estoque} unidades.</span>
      </div>
    `).join("") : `<div class="mini-list-item"><strong>Estoque sob controle</strong><span>Nenhum produto critico neste momento.</span></div>`;
  }

  async function finalizarVenda() {
    if (!state.carrinho.length) {
      MercadoUI.showToast("Adicione produtos antes de finalizar a venda.", "error");
      return;
    }

    const resumo = getResumo();
    if (resumo.pagamento === "Dinheiro" && resumo.valorRecebido < resumo.total) {
      MercadoUI.showToast("Valor recebido e menor que o total da venda.", "error");
      return;
    }

    MercadoUI.showLoading("Finalizando venda...");
    try {
      const venda = await MercadoAPI.createVenda({
        itens: state.carrinho.map((item) => ({ produtoId: item.produtoId, quantidade: item.quantidade })),
        desconto: resumo.desconto,
        pagamento: resumo.pagamento,
        valorRecebido: resumo.valorRecebido
      });
      openReceipt(venda);
      limparCarrinho();
      await refreshProdutos();
      renderAlertas();
      MercadoUI.showToast("Venda finalizada com sucesso.", "success");
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    } finally {
      MercadoUI.hideLoading();
    }
  }

  function openReceipt(venda) {
    const itensHtml = venda.itens.map((item) => `
      <div class="receipt-row">
        <span>${item.nome} x${item.quantidade}</span>
        <span>${MercadoUI.formatCurrency(item.total)}</span>
      </div>
    `).join("");

    MercadoUI.openModal(
      "Comprovante emitido",
      `Venda ${venda.numero} registrada em ${MercadoUI.formatDate(venda.dataISO)}`,
      `
        <div class="receipt">
          <strong>Mercado Local</strong>
          <span>Operador: ${venda.operadorNome}</span>
          <span>Pagamento: ${venda.pagamento}</span>
          ${itensHtml}
          <div class="receipt-row"><span>Subtotal</span><span>${MercadoUI.formatCurrency(venda.subtotal)}</span></div>
          <div class="receipt-row"><span>Desconto</span><span>${MercadoUI.formatCurrency(venda.desconto)}</span></div>
          <div class="receipt-total"><span>Total</span><span>${MercadoUI.formatCurrency(venda.total)}</span></div>
          <div class="receipt-row"><span>Valor recebido</span><span>${MercadoUI.formatCurrency(venda.valorRecebido)}</span></div>
          <div class="receipt-row"><span>Troco</span><span>${MercadoUI.formatCurrency(venda.troco)}</span></div>
        </div>
      `
    );
  }

  function cancelarVenda() {
    if (!state.carrinho.length) {
      MercadoUI.showToast("Nao ha venda em andamento para cancelar.", "info");
      return;
    }
    if (!MercadoUI.confirmAction("Cancelar a venda atual e limpar o carrinho?")) return;
    limparCarrinho();
    MercadoUI.showToast("Venda cancelada e carrinho limpo.", "info");
  }

  function limparCarrinho() {
    state.carrinho = [];
    document.getElementById("pdvDesconto").value = "0";
    document.getElementById("pdvValorRecebido").value = "0";
    document.getElementById("pdvPagamento").value = "Dinheiro";
    updatePaymentFields();
    renderCarrinho();
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
  CaixaModule.init().catch((error) => MercadoUI.showToast(error.message, "error"));
});
