const VendasModule = (() => {
  let todasVendas = [];

  async function init() {
    if (document.body.dataset.page !== "vendas") return;
    todasVendas = await MercadoAPI.getVendas();
    renderTable();
    document.getElementById("vendaBusca")?.addEventListener("input", renderTable);
    document.getElementById("vendaPagamentoFiltro")?.addEventListener("change", renderTable);
  }

  function renderTable() {
    const tabela = document.getElementById("vendasTabela");
    if (!tabela) return;
    const busca = document.getElementById("vendaBusca").value.trim().toLowerCase();
    const pagamento = document.getElementById("vendaPagamentoFiltro").value;
    const vendas = todasVendas.filter((venda) => {
      const matchBusca = !busca || [venda.numero, venda.operadorNome, venda.pagamento].join(" ").toLowerCase().includes(busca);
      const matchPagamento = !pagamento || venda.pagamento === pagamento;
      return matchBusca && matchPagamento;
    });

    tabela.innerHTML = vendas.length ? vendas.map((venda) => `
      <tr>
        <td>${venda.numero}</td>
        <td>${MercadoUI.formatDate(venda.dataISO)}</td>
        <td>${venda.operadorNome}</td>
        <td>${venda.itens.reduce((acc, item) => acc + item.quantidade, 0)}</td>
        <td>${MercadoUI.formatCurrency(venda.total)}</td>
        <td>${venda.pagamento}</td>
        <td><button class="btn btn-outline btn-xs" data-details-id="${venda.id}">Detalhes</button></td>
      </tr>
    `).join("") : `<tr><td colspan="7" class="muted">Nenhuma venda registrada ate o momento.</td></tr>`;

    document.getElementById("vendaContador").textContent = `${vendas.length} vendas`;
    tabela.querySelectorAll("[data-details-id]").forEach((button) => {
      button.addEventListener("click", () => showDetails(button.dataset.detailsId));
    });
  }

  async function showDetails(id) {
    try {
      const venda = await MercadoAPI.getVenda(id);
      const itensHtml = venda.itens.map((item) => `
        <div class="mini-list-item">
          <strong>${item.nome}</strong>
          <span>${item.quantidade} x ${MercadoUI.formatCurrency(item.preco)} = ${MercadoUI.formatCurrency(item.total)}</span>
        </div>
      `).join("");

      MercadoUI.openModal(
        `Detalhes da venda ${venda.numero}`,
        `Operador ${venda.operadorNome} - ${MercadoUI.formatDate(venda.dataISO)}`,
        `
          <div class="mini-list">
            ${itensHtml}
            <div class="mini-list-item"><strong>Subtotal</strong><span>${MercadoUI.formatCurrency(venda.subtotal)}</span></div>
            <div class="mini-list-item"><strong>Desconto</strong><span>${MercadoUI.formatCurrency(venda.desconto)}</span></div>
            <div class="mini-list-item"><strong>Total</strong><span>${MercadoUI.formatCurrency(venda.total)}</span></div>
            <div class="mini-list-item"><strong>Pagamento</strong><span>${venda.pagamento}</span></div>
            <div class="mini-list-item"><strong>Troco</strong><span>${MercadoUI.formatCurrency(venda.troco)}</span></div>
          </div>
        `
      );
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
  VendasModule.init().catch((error) => MercadoUI.showToast(error.message, "error"));
});
