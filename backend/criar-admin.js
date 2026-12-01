
require("dotenv").config();

const bcrypt = require("bcrypt");
const sql = require("mssql/msnodesqlv8");
const readline = require("readline");

const config = {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    driver: "ODBC Driver 18 for SQL Server",
    options: {
        trustedConnection: true,
        trustServerCertificate: true
    }
};

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function perguntar(texto) {
    return new Promise(resolve => {
        rl.question(texto, resolve);
    });
}

async function criarAdmin() {
    try {
        const nome = await perguntar("Nome do administrador: ");
        const email = await perguntar("E-mail do administrador: ");
        const senha = await perguntar("Crie uma senha: ");

        if (!nome.trim() || !email.trim() || senha.length < 8) {
            throw new Error("Preencha todos os campos. A senha deve ter pelo menos 8 caracteres.");
        }

        const senhaHash = await bcrypt.hash(senha, 12);

        const banco = await sql.connect(config);

        await banco.request()
            .input("nome", sql.NVarChar(150), nome.trim())
            .input("email", sql.NVarChar(150), email.trim().toLowerCase())
            .input("senhaHash", sql.NVarChar(255), senhaHash)
            .query(`
                INSERT INTO Usuarios (Nome, Email, SenhaHash, Ativo, Tipo)
                VALUES (@nome, @email, @senhaHash, 1, 'admin')
            `);

        console.log("\nAdministrador cadastrado com sucesso!");

        await banco.close();
    } catch (erro) {
        console.log("\nErro:", erro.message);
    } finally {
        rl.close();
    }
}

criarAdmin();
