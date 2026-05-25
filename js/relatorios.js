const RelatoriosModule = (() => {
  async function init() {
    if (document.body.dataset.page !== "relatorios") return;
    const [resumo, reposicoes] = await Promise.all([
      MercadoAPI.getRelatorioResumo(),
      MercadoAPI.getReposicoes()
    ]);
    renderCards(resumo);
    renderMaisVendidos(resumo.produtosMaisVendidos);
    renderEstoqueBaixo(resumo.estoqueBaixo);
    renderReposicoes(reposicoes);
  }

  function renderCards(resumo) {
    document.getElementById("relTotalDia").textContent = MercadoUI.formatCurrency(resumo.totalDia);
    document.getElementById("relTotalMes").textContent = MercadoUI.formatCurrency(resumo.totalMes);
    document.getElementById("relQtdVendas").textContent = resumo.quantidadeVendas;
    document.getElementById("relEstoqueBaixo").textContent = resumo.estoqueBaixo.length;
  }

  function renderMaisVendidos(ranking) {
    const container = document.getElementById("graficoMaisVendidos");
    if (!ranking.length) {
      container.innerHTML = `<p class="muted">Ainda nao ha vendas suficientes para gerar o grafico.</p>`;
      return;
    }
    const max = ranking[0].quantidade;
    container.innerHTML = ranking.map((item) => `
      <div class="bar-row">
        <div class="receipt-row"><strong>${item.nome}</strong><span>${item.quantidade} un.</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${(item.quantidade / max) * 100}%"></div></div>
      </div>
    `).join("");
  }

  function renderEstoqueBaixo(produtos) {
    const container = document.getElementById("relatorioEstoqueBaixo");
    container.innerHTML = produtos.length ? produtos.map((produto) => `
      <div class="mini-list-item">
        <strong>${produto.nome}</strong>
        <span>${produto.estoque} unidades - ${produto.categoria}</span>
        <button class="btn btn-outline btn-xs" data-repor-id="${produto.id}">Solicitar reposicao</button>
      </div>
    `).join("") : `<div class="mini-list-item"><strong>Estoque saudavel</strong><span>Nenhum item abaixo do limite configurado.</span></div>`;

    container.querySelectorAll("[data-repor-id]").forEach((button) => {
      button.addEventListener("click", () => criarReposicao(button.dataset.reporId));
    });
  }

  function renderReposicoes(reposicoes) {
    const container = document.getElementById("relatorioReposicoes");
    if (!container) return;
    container.innerHTML = reposicoes.length ? reposicoes.map((item) => `
      <div class="mini-list-item">
        <strong>${item.produtoNome}</strong>
        <span>${item.quantidadeSolicitada} unidades - ${item.status}</span>
        <div class="table-actions" style="margin-top: .65rem;">
          <button class="btn btn-outline btn-xs" data-status-id="${item.id}" data-status="em_andamento">Em andamento</button>
          <button class="btn btn-primary btn-xs" data-status-id="${item.id}" data-status="concluida">Concluir</button>
        </div>
      </div>
    `).join("") : `<div class="mini-list-item"><strong>Nenhuma solicitacao</strong><span>Solicitacoes de reposicao aparecem aqui.</span></div>`;

    container.querySelectorAll("[data-status-id]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await MercadoAPI.updateReposicaoStatus(button.dataset.statusId, button.dataset.status);
          MercadoUI.showToast("Status da reposicao atualizado.", "success");
          init();
        } catch (error) {
          MercadoUI.showToast(error.message, "error");
        }
      });
    });
  }

  async function criarReposicao(produtoId) {
    try {
      await MercadoAPI.createReposicao({
        produtoId,
        quantidadeSolicitada: 20,
        motivo: "Solicitacao criada a partir do relatorio de estoque baixo."
      });
      MercadoUI.showToast("Solicitacao de reposicao criada.", "success");
      init();
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
  RelatoriosModule.init().catch((error) => MercadoUI.showToast(error.message, "error"));
});
