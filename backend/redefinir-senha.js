
require("dotenv").config();

const bcrypt = require("bcrypt");
const { conectarBanco, sql } = require("./database");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function perguntar(texto) {
    return new Promise(resolve => rl.question(texto, resolve));
}

async function redefinirSenha() {
    let banco;

    try {
        const email = "admin@explicita.com";
        const senha = await perguntar("Digite a nova senha do administrador: ");

        if (senha.length < 12) {
            throw new Error("A senha precisa ter pelo menos 12 caracteres.");
        }

        const senhaHash = await bcrypt.hash(senha, 12);

        banco = await conectarBanco();

        const resultado = await banco.request()
            .input("email", sql.NVarChar(150), email)
            .input("senhaHash", sql.NVarChar(255), senhaHash)
            .query(`
                UPDATE Usuarios
                SET SenhaHash = @senhaHash
                WHERE Email = @email AND Ativo = 1;

                SELECT @@ROWCOUNT AS alterados;
            `);

        if (resultado.recordset[0].alterados !== 1) {
            throw new Error("Administrador não encontrado ou inativo.");
        }

        console.log("\nSenha atualizada com sucesso!");

    } catch (erro) {
        console.log("\nErro:", erro.message);
    } finally {
        if (banco) await banco.close();
        rl.close();
    }
}

redefinirSenha();
