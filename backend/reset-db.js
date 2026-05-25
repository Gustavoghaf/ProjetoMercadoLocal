const fs = require("fs");
const path = require("path");

const databasePath = path.join(__dirname, "..", "database", "mercado.db");

if (fs.existsSync(databasePath)) {
  fs.unlinkSync(databasePath);
}

const { initDatabase } = require("./db");

initDatabase()
  .then(() => {
    console.log("Banco de dados recriado com sucesso.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Erro ao recriar banco de dados:", error);
    process.exit(1);
  });
