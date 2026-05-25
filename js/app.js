const MercadoSession = (() => {
  const tokenKey = "mercado_api_token";
  const userKey = "mercado_api_usuario";

  function getToken() {
    return localStorage.getItem(tokenKey);
  }

  function getUser() {
    const raw = localStorage.getItem(userKey);
    return raw ? JSON.parse(raw) : null;
  }

  function setSession(token, usuario) {
    localStorage.setItem(tokenKey, token);
    localStorage.setItem(userKey, JSON.stringify(usuario));
  }

  function clear() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
  }

  return { getToken, getUser, setSession, clear };
})();

const MercadoAPI = (() => {
  async function request(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    const token = MercadoSession.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(path, {
      ...options,
      headers
    });

    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await response.json() : null;

    if (response.status === 401 && document.body.dataset.page !== "login") {
      MercadoSession.clear();
      window.location.href = "login.html";
      throw new Error("Sessao expirada.");
    }

    if (!response.ok) {
      throw new Error(body?.message || "Falha ao comunicar com o servidor.");
    }

    return body;
  }

  return {
    login: (email, senha) => request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) }),
    logout: () => request("/api/auth/logout", { method: "POST" }),
    me: () => request("/api/auth/me"),
    getProdutos: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/api/produtos${query ? `?${query}` : ""}`);
    },
    getProduto: (id) => request(`/api/produtos/${id}`),
    createProduto: (data) => request("/api/produtos", { method: "POST", body: JSON.stringify(data) }),
    updateProduto: (id, data) => request(`/api/produtos/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    deleteProduto: (id) => request(`/api/produtos/${id}`, { method: "DELETE" }),
    getUsuarios: () => request("/api/usuarios"),
    createUsuario: (data) => request("/api/usuarios", { method: "POST", body: JSON.stringify(data) }),
    deleteUsuario: (id) => request(`/api/usuarios/${id}`, { method: "DELETE" }),
    getVendas: () => request("/api/vendas"),
    getVenda: (id) => request(`/api/vendas/${id}`),
    createVenda: (data) => request("/api/vendas", { method: "POST", body: JSON.stringify(data) }),
    getRelatorioResumo: () => request("/api/relatorios/resumo"),
    getReposicoes: () => request("/api/reposicoes"),
    createReposicao: (data) => request("/api/reposicoes", { method: "POST", body: JSON.stringify(data) }),
    updateReposicaoStatus: (id, status) => request(`/api/reposicoes/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    getConfiguracoes: () => request("/api/configuracoes"),
    updateConfiguracoes: (data) => request("/api/configuracoes", { method: "PUT", body: JSON.stringify(data) })
  };
})();

const MercadoUI = (() => {
  function formatCurrency(value) {
    return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function formatDate(dateString) {
    return new Date(dateString).toLocaleString("pt-BR");
  }

  function parseNumber(value) {
    return Number(value || 0);
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function showLoading(message = "Carregando...") {
    const overlay = document.getElementById("loadingOverlay");
    if (!overlay) return;
    const text = overlay.querySelector("p");
    if (text) text.textContent = message;
    overlay.classList.remove("hidden");
  }

  function hideLoading() {
    document.getElementById("loadingOverlay")?.classList.add("hidden");
  }

  function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function confirmAction(message) {
    return window.confirm(message);
  }

  function openModal(title, subtitle, contentHtml, actionsHtml = "") {
    const container = document.getElementById("modalContainer");
    if (!container) return;
    container.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2>${title}</h2>
              <p class="muted">${subtitle || ""}</p>
            </div>
            <button class="btn btn-outline btn-xs" data-close-modal>Fechar</button>
          </div>
          <div>${contentHtml}</div>
          ${actionsHtml ? `<div class="action-row" style="margin-top: 1rem;">${actionsHtml}</div>` : ""}
        </div>
      </div>
    `;
    container.querySelector("[data-close-modal]")?.addEventListener("click", closeModal);
  }

  function closeModal() {
    const container = document.getElementById("modalContainer");
    if (container) container.innerHTML = "";
  }

  function updateUserDisplay() {
    const sessao = MercadoSession.getUser();
    const userName = document.getElementById("currentUserName");
    const userRole = document.getElementById("currentUserRole");
    if (sessao && userName) userName.textContent = sessao.nome;
    if (sessao && userRole) userRole.textContent = sessao.cargo || sessao.tipo;
  }

  async function syncConfigTheme() {
    if (!MercadoSession.getToken()) return;
    try {
      const config = await MercadoAPI.getConfiguracoes();
      document.body.classList.toggle("theme-contrast", config.tema === "alto-contraste");
    } catch (error) {
      document.body.classList.remove("theme-contrast");
    }
  }

  async function initMenuPage() {
    const [produtos, vendas] = await Promise.all([MercadoAPI.getProdutos(), MercadoAPI.getVendas()]);
    const estoqueBaixo = produtos.filter((produto) => produto.estoque <= 10).length;
    const produtosEl = document.getElementById("menuTotalProdutos");
    const vendasEl = document.getElementById("menuTotalVendas");
    const baixoEl = document.getElementById("menuEstoqueBaixo");
    if (produtosEl) produtosEl.textContent = produtos.length;
    if (vendasEl) vendasEl.textContent = vendas.length;
    if (baixoEl) baixoEl.textContent = estoqueBaixo;
  }

  async function initConfigPage() {
    const form = document.getElementById("configForm");
    if (!form) return;
    const config = await MercadoAPI.getConfiguracoes();
    form.mercadoNome.value = config.mercadoNome || "";
    form.slogan.value = config.slogan || "";
    form.tema.value = config.tema || "administrativo";
    form.caixaPadrao.value = config.caixaPadrao || "";

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await MercadoAPI.updateConfiguracoes({
          mercadoNome: form.mercadoNome.value.trim(),
          slogan: form.slogan.value.trim(),
          tema: form.tema.value,
          caixaPadrao: form.caixaPadrao.value.trim()
        });
        await syncConfigTheme();
        showToast("Configuracoes salvas com sucesso.", "success");
      } catch (error) {
        showToast(error.message, "error");
      }
    });
  }

  return {
    formatCurrency,
    formatDate,
    parseNumber,
    showToast,
    showLoading,
    hideLoading,
    getQueryParam,
    confirmAction,
    openModal,
    closeModal,
    updateUserDisplay,
    syncConfigTheme,
    initMenuPage,
    initConfigPage
  };
})();

document.addEventListener("DOMContentLoaded", async () => {
  MercadoUI.updateUserDisplay();
  const page = document.body.dataset.page;
  if (page !== "login") {
    await MercadoUI.syncConfigTheme();
  }
  if (page === "menu") MercadoUI.initMenuPage().catch((error) => MercadoUI.showToast(error.message, "error"));
  if (page === "configuracoes") MercadoUI.initConfigPage().catch((error) => MercadoUI.showToast(error.message, "error"));
});
