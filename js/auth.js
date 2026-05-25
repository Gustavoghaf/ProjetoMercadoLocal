const Auth = (() => {
  function isLoginPage() {
    return document.body.dataset.page === "login";
  }

  async function setupLogin() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    if (MercadoSession.getToken()) {
      window.location.href = "menu.html";
      return;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = form.loginEmail.value.trim();
      const senha = form.loginSenha.value.trim();

      if (!email || !senha) {
        MercadoUI.showToast("Preencha usuario e senha para entrar.", "error");
        return;
      }

      MercadoUI.showLoading("Validando acesso...");
      try {
        const data = await MercadoAPI.login(email, senha);
        MercadoSession.setSession(data.token, data.usuario);
        MercadoUI.showToast("Acesso liberado. Redirecionando...", "success");
        setTimeout(() => {
          window.location.href = "menu.html";
        }, 500);
      } catch (error) {
        MercadoUI.showToast(error.message, "error");
      } finally {
        MercadoUI.hideLoading();
      }
    });
  }

  function guardPrivatePage() {
    if (isLoginPage()) return;
    if (!MercadoSession.getToken()) {
      window.location.href = "login.html";
    }
  }

  function bindLogout() {
    document.querySelectorAll("[data-logout]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          if (MercadoSession.getToken()) {
            await MercadoAPI.logout();
          }
        } catch (error) {
          // A sessao local deve ser encerrada mesmo se o token ja expirou no servidor.
        }
        MercadoSession.clear();
        MercadoUI.showToast("Sessao encerrada.", "info");
        setTimeout(() => {
          window.location.href = "login.html";
        }, 300);
      });
    });
  }

  return { setupLogin, guardPrivatePage, bindLogout };
})();

document.addEventListener("DOMContentLoaded", () => {
  Auth.guardPrivatePage();
  Auth.setupLogin();
  Auth.bindLogout();
});
