const UsuariosModule = (() => {
  let usuarios = [];

  async function init() {
    if (document.body.dataset.page !== "usuarios") return;
    setupForm();
    usuarios = await MercadoAPI.getUsuarios();
    renderTable();
  }

  function setupForm() {
    const form = document.getElementById("usuarioForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await MercadoAPI.createUsuario({
          nome: form.nome.value.trim(),
          cargo: form.cargo.value.trim(),
          email: form.email.value.trim().toLowerCase(),
          senha: form.senha.value.trim(),
          tipo: form.tipo.value
        });
        form.reset();
        form.tipo.value = "operador";
        usuarios = await MercadoAPI.getUsuarios();
        MercadoUI.showToast("Funcionario cadastrado com sucesso.", "success");
        renderTable();
      } catch (error) {
        MercadoUI.showToast(error.message, "error");
      }
    });
  }

  function renderTable() {
    const tabela = document.getElementById("usuariosTabela");
    if (!tabela) return;
    tabela.innerHTML = usuarios.map((usuario) => `
      <tr>
        <td>${usuario.nome}</td>
        <td>${usuario.cargo}</td>
        <td>${usuario.email}</td>
        <td><span class="status-badge ${usuario.tipo === "administrador" ? "status-ok" : "status-low"}">${usuario.tipo}</span></td>
        <td>
          <button class="btn btn-danger btn-xs" data-delete-user="${usuario.id}" ${usuario.email === "admin@mercadolocal.com" ? "disabled" : ""}>Excluir</button>
        </td>
      </tr>
    `).join("");
    document.getElementById("usuarioContador").textContent = `${usuarios.length} pessoas`;

    tabela.querySelectorAll("[data-delete-user]").forEach((button) => {
      button.addEventListener("click", () => deleteUser(button.dataset.deleteUser));
    });
  }

  async function deleteUser(id) {
    const usuario = usuarios.find((item) => item.id === id);
    if (!usuario) return;
    if (!MercadoUI.confirmAction(`Excluir o funcionario "${usuario.nome}"?`)) return;
    try {
      await MercadoAPI.deleteUsuario(id);
      usuarios = await MercadoAPI.getUsuarios();
      MercadoUI.showToast("Funcionario removido com sucesso.", "success");
      renderTable();
    } catch (error) {
      MercadoUI.showToast(error.message, "error");
    }
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
  UsuariosModule.init().catch((error) => MercadoUI.showToast(error.message, "error"));
});
