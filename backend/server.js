
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { conectarBanco, sql } = require("./database");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();

app.use(cors());
app.use(express.json({ limit: "5mb" }));

// LOGIN DOS USUÁRIOS
app.post("/api/login", async (req, res) => {
    try {
        const { email, senha } = req.body;

        if (
            typeof email !== "string" ||
            typeof senha !== "string" ||
            !email.trim() ||
            !senha
        ) {
            return res.status(400).json({
                mensagem: "Informe e-mail e senha."
            });
        }

        const banco = await conectarBanco();

        const resultado = await banco.request()
            .input("email", sql.NVarChar(150), email.trim().toLowerCase())
            .query(`
                SELECT Id, Nome, Email, SenhaHash, Tipo
                FROM Usuarios
                WHERE Email = @email AND Ativo = 1
            `);

        if (resultado.recordset.length === 0) {
            return res.status(401).json({
                mensagem: "E-mail ou senha incorretos."
            });
        }

        const usuario = resultado.recordset[0];

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.SenhaHash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: "E-mail ou senha incorretos."
            });
        }

        const token = jwt.sign(
            {
                id: usuario.Id,
                tipo: usuario.Tipo
            },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        res.json({
            mensagem: "Login realizado com sucesso!",
            token,
            usuario: {
                id: usuario.Id,
                nome: usuario.Nome,
                email: usuario.Email,
                tipo: usuario.Tipo
            }
        });

    } catch (erro) {
        console.error("Erro no login:", erro);

        res.status(500).json({
            mensagem: "Erro ao realizar login."
        });
    }
});

// ROTA INICIAL

app.get("/", (req, res) => {
    res.json({
        mensagem: "Servidor da Explicita Moda Intima funcionando!"
    });
});

// TESTAR CONEXÃO COM SQL SERVER
app.get("/teste-banco", async (req, res) => {
    try {
        const banco = await conectarBanco();

        const resultado = await banco.request().query(
            "SELECT DB_NAME() AS nomeBanco"
        );

        res.json({
            mensagem: "Conexão com SQL Server realizada!",
            banco: resultado.recordset[0].nomeBanco
        });

    } catch (erro) {
        console.error("Erro na conexão:", erro);

        res.status(500).json({
            mensagem: "Não foi possível conectar ao banco.",
            erro: erro.message
        });
    }
});

// PROTEGER ROTAS ADMINISTRATIVAS
function exigirLogin(req, res, next) {
    const autorizacao = req.headers.authorization;

    if (!autorizacao || !autorizacao.startsWith("Bearer ")) {
        return res.status(401).json({
            mensagem: "Faça login para continuar."
        });
    }

    const token = autorizacao.split(" ")[1];

    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (erro) {
        return res.status(401).json({
            mensagem: "Sessão inválida ou expirada. Faça login novamente."
        });
    }
}

// PERMITIR SOMENTE ADMINISTRADOR
function exigirAdmin(req, res, next) {
    if (req.usuario.tipo !== "admin") {
        return res.status(403).json({
            mensagem: "Acesso permitido somente ao administrador."
        });
    }

    next();
}

// LISTAR PRODUTOS
app.get("/api/produtos", async (req, res) => {
    try {
        const banco = await conectarBanco();

        const resultado = await banco.request().query(`
            SELECT
                Id AS id,
                Nome AS nome,
                Categoria AS categoria,
                Preco AS preco,
                Imagem AS imagem,
                Estoque AS estoque
            FROM Produtos
            WHERE Ativo = 1
            ORDER BY Nome
        `);

        res.json(resultado.recordset);

    } catch (erro) {
        console.error("Erro ao buscar produtos:", erro);

        res.status(500).json({
            mensagem: "Erro ao consultar produtos."
        });
    }
});

// CADASTRAR NOVO PRODUTO
app.post("/api/produtos", exigirLogin, exigirAdmin, async (req, res) => {
    try {
        const { nome, categoria, preco, imagem } = req.body;

        const nomeFinal = typeof nome === "string" ? nome.trim() : "";
        const categoriaFinal = typeof categoria === "string" ? categoria.trim() : "";
        const precoFinal = Number(preco);

        if (
            !nomeFinal ||
            !categoriaFinal ||
            nomeFinal.length > 150 ||
            categoriaFinal.length > 100 ||
            preco === undefined ||
            preco === null ||
            !Number.isFinite(precoFinal) ||
            precoFinal <= 0 ||
            precoFinal > 99999999.99
        ) {
            return res.status(400).json({
                mensagem: "Informe nome, categoria e preço válido."
            });
        }

        if (
            imagem !== undefined &&
            imagem !== null &&
            typeof imagem !== "string"
        ) {
            return res.status(400).json({
                mensagem: "A imagem informada é inválida."
            });
        }

        const banco = await conectarBanco();

        const resultado = await banco.request()
            .input("nome", sql.NVarChar(150), nomeFinal)
            .input("categoria", sql.NVarChar(100), categoriaFinal)
            .input("preco", sql.Decimal(10, 2), precoFinal)
            .input("imagem", sql.NVarChar(sql.MAX), imagem || null)
            .query(`
                INSERT INTO Produtos
                    (Nome, Categoria, Preco, Imagem, Estoque)
                OUTPUT
                    INSERTED.Id AS id,
                    INSERTED.Nome AS nome,
                    INSERTED.Categoria AS categoria,
                    INSERTED.Preco AS preco,
                    INSERTED.Imagem AS imagem,
                    INSERTED.Estoque AS estoque
                VALUES
                    (@nome, @categoria, @preco, @imagem, 0)
            `);

        res.status(201).json({
            mensagem: "Produto cadastrado com sucesso!",
            produto: resultado.recordset[0]
        });

    } catch (erro) {
        console.error("Erro ao cadastrar produto:", erro);

        res.status(500).json({
            mensagem: "Erro ao cadastrar produto."
        });
    }
});
// EDITAR PRODUTO
app.put("/api/produtos/:id", exigirLogin, exigirAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nome, categoria, preco, imagem } = req.body;

        const nomeFinal = typeof nome === "string" ? nome.trim() : "";
        const categoriaFinal = typeof categoria === "string" ? categoria.trim() : "";
        const precoFinal = Number(preco);

        if (
            !Number.isInteger(id) ||
            id <= 0 ||
            !nomeFinal ||
            !categoriaFinal ||
            !Number.isFinite(precoFinal) ||
            precoFinal <= 0 ||
            precoFinal > 99999999.99
        ) {
            return res.status(400).json({
                mensagem: "Informe dados válidos para o produto."
            });
        }

        const banco = await conectarBanco();

        const resultado = await banco.request()
            .input("id", sql.Int, id)
            .input("nome", sql.NVarChar(150), nomeFinal)
            .input("categoria", sql.NVarChar(100), categoriaFinal)
            .input("preco", sql.Decimal(10, 2), precoFinal)
            .input("imagem", sql.NVarChar(sql.MAX), imagem || null)
            .query(`
                UPDATE Produtos
                SET Nome = @nome,
                    Categoria = @categoria,
                    Preco = @preco,
                    Imagem = @imagem
                WHERE Id = @id AND Ativo = 1;

                SELECT @@ROWCOUNT AS alterados;
            `);

        if (resultado.recordset[0].alterados === 0) {
            return res.status(404).json({
                mensagem: "Produto não encontrado."
            });
        }

        res.json({
            mensagem: "Produto atualizado com sucesso!"
        });

    } catch (erro) {
        console.error("Erro ao editar produto:", erro);

        res.status(500).json({
            mensagem: "Erro ao editar produto."
        });
    }
});

// EXCLUIR PRODUTO (DESATIVAR)
app.delete("/api/produtos/:id", exigirLogin, exigirAdmin, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensagem: "ID do produto inválido."
            });
        }

        const banco = await conectarBanco();

        const resultado = await banco.request()
            .input("id", sql.Int, id)
            .query(`
                UPDATE Produtos
                SET Ativo = 0
                WHERE Id = @id AND Ativo = 1;

                SELECT @@ROWCOUNT AS alterados;
            `);

        if (resultado.recordset[0].alterados === 0) {
            return res.status(404).json({
                mensagem: "Produto não encontrado."
            });
        }

        res.json({
            mensagem: "Produto desativado com sucesso!"
        });

    } catch (erro) {
        console.error("Erro ao excluir produto:", erro);

        res.status(500).json({
            mensagem: "Erro ao excluir produto."
        });
    }
});

// REGISTRAR VENDA E DESCONTAR ESTOQUE
app.post("/api/vendas", exigirLogin, async (req, res) => {
    const { itens, responsavel, cliente, whatsapp } = req.body;

    const nomeResponsavel =
        typeof responsavel === "string" ? responsavel.trim() : "";

    const nomeCliente =
        typeof cliente === "string" ? cliente.trim() : "";

    const telefone =
        typeof whatsapp === "string" ? whatsapp.trim() : "";

    if (
        !nomeResponsavel ||
        nomeResponsavel.length > 150 ||
        nomeCliente.length > 150 ||
        telefone.length > 30 ||
        !Array.isArray(itens) ||
        itens.length === 0 ||
        itens.length > 100
    ) {
        return res.status(400).json({
            mensagem: "Confira os dados da venda."
        });
    }

    for (const item of itens) {
        if (
            !Number.isInteger(Number(item.produtoId)) ||
            Number(item.produtoId) <= 0 ||
            !Number.isInteger(Number(item.quantidade)) ||
            Number(item.quantidade) <= 0
        ) {
            return res.status(400).json({
                mensagem: "Produto ou quantidade inválidos."
            });
        }
    }

    const banco = await conectarBanco();
    const transacao = new sql.Transaction(banco);

    try {
        await transacao.begin();

        const venda = await new sql.Request(transacao)
            .input("cliente", sql.NVarChar(150), nomeCliente || null)
            .input("whatsapp", sql.NVarChar(30), telefone || null)
            .input("responsavel", sql.NVarChar(150), nomeResponsavel)
            .query(`
                INSERT INTO Vendas
                    (Cliente, WhatsApp, Responsavel, Total)
                OUTPUT INSERTED.Id AS id
                VALUES
                    (@cliente, @whatsapp, @responsavel, 0)
            `);

        const vendaId = venda.recordset[0].id;
        let totalCentavos = 0;

        for (const item of itens) {
            const produtoId = Number(item.produtoId);
            const quantidade = Number(item.quantidade);

            const produto = await new sql.Request(transacao)
                .input("produtoId", sql.Int, produtoId)
                .query(`
                    SELECT Id, Preco, Estoque
                    FROM Produtos WITH (UPDLOCK, HOLDLOCK)
                    WHERE Id = @produtoId AND Ativo = 1
                `);

            if (
                produto.recordset.length === 0 ||
                produto.recordset[0].Estoque < quantidade
            ) {
                throw new Error(
                    "Produto não encontrado ou estoque insuficiente. Venda cancelada."
                );
            }

            const preco = Number(produto.recordset[0].Preco);
            totalCentavos += Math.round(preco * 100) * quantidade;

            await new sql.Request(transacao)
                .input("produtoId", sql.Int, produtoId)
                .input("quantidade", sql.Int, quantidade)
                .query(`
                    UPDATE Produtos
                    SET Estoque = Estoque - @quantidade
                    WHERE Id = @produtoId
                `);

            await new sql.Request(transacao)
                .input("vendaId", sql.Int, vendaId)
                .input("produtoId", sql.Int, produtoId)
                .input("quantidade", sql.Int, quantidade)
                .input("preco", sql.Decimal(10, 2), preco)
                .query(`
                    INSERT INTO ItensVenda
                        (VendaId, ProdutoId, Quantidade, PrecoUnitario)
                    VALUES
                        (@vendaId, @produtoId, @quantidade, @preco)
                `);

            await new sql.Request(transacao)
                .input("produtoId", sql.Int, produtoId)
                .input("tipo", sql.NVarChar(30), "retirada")
                .input("quantidade", sql.Int, quantidade)
                .input("responsavel", sql.NVarChar(150), nomeResponsavel)
                .input("cliente", sql.NVarChar(150), nomeCliente || null)
                .input("whatsapp", sql.NVarChar(30), telefone || null)
                .query(`
                    INSERT INTO Movimentacoes
                        (ProdutoId, Tipo, Quantidade, Responsavel, Cliente, WhatsApp)
                    VALUES
                        (@produtoId, @tipo, @quantidade, @responsavel, @cliente, @whatsapp)
                `);
        }

        const total = totalCentavos / 100;

        await new sql.Request(transacao)
            .input("vendaId", sql.Int, vendaId)
            .input("total", sql.Decimal(10, 2), total)
            .query(`
                UPDATE Vendas
                SET Total = @total
                WHERE Id = @vendaId
            `);

        await transacao.commit();

        res.status(201).json({
            mensagem: "Venda registrada e estoque atualizado!",
            vendaId,
            total
        });

    } catch (erro) {
        try {
            await transacao.rollback();
        } catch (_) {}

        console.error("Erro ao registrar venda:", erro);

        res.status(400).json({
            mensagem: erro.message || "Erro ao registrar venda."
        });
    }
});

// INICIAR SERVIDOR
const PORT = process.env.PORT || 3000;


// REGISTRAR ENTRADA DE ESTOQUE
app.post("/api/entradas", exigirLogin, async (req, res) => {
    const { produtoId, quantidade, responsavel } = req.body;

    const id = Number(produtoId);
    const qtd = Number(quantidade);
    const nomeResponsavel =
        typeof responsavel === "string" ? responsavel.trim() : "";

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        !Number.isInteger(qtd) ||
        qtd <= 0 ||
        !nomeResponsavel ||
        nomeResponsavel.length > 150
    ) {
        return res.status(400).json({
            mensagem: "Informe produto, quantidade e responsável válidos."
        });
    }

const banco = await conectarBanco();
const transacao = new sql.Transaction(banco);

try {
    await transacao.begin();

        const resultado = await new sql.Request(transacao)
            .input("id", sql.Int, id)
            .input("quantidade", sql.Int, qtd)
            .query(`
                UPDATE Produtos
                SET Estoque = Estoque + @quantidade
                WHERE Id = @id AND Ativo = 1;

                SELECT @@ROWCOUNT AS alterados;
            `);

        if (resultado.recordset[0].alterados === 0) {
            await transacao.rollback();

            return res.status(404).json({
                mensagem: "Produto não encontrado."
            });
        }

        await new sql.Request(transacao)
            .input("produtoId", sql.Int, id)
            .input("tipo", sql.NVarChar(30), "entrada")
            .input("quantidade", sql.Int, qtd)
            .input("responsavel", sql.NVarChar(150), nomeResponsavel)
            .query(`
                INSERT INTO Movimentacoes
                    (ProdutoId, Tipo, Quantidade, Responsavel)
                VALUES
                    (@produtoId, @tipo, @quantidade, @responsavel)
            `);

        await transacao.commit();

        res.json({
            mensagem: "Entrada de estoque registrada com sucesso!"
        });

    } catch (erro) {
        try {
            await transacao.rollback();
        } catch (_) {}

        console.error("Erro ao registrar entrada:", erro);

        res.status(500).json({
            mensagem: "Erro ao registrar entrada de estoque."
        });
    }
});


// CONSULTAR HISTÓRICO DE MOVIMENTAÇÕES
app.get("/api/movimentacoes", exigirLogin, async (req, res) => {
    try {
        const banco = await conectarBanco();

        const resultado = await banco.request().query(`
            SELECT
                M.Id AS id,
                M.ProdutoId AS produtoId,
                P.Nome AS produto,
                M.Tipo AS tipo,
                M.Quantidade AS quantidade,
                M.Responsavel AS responsavel,
                M.Cliente AS cliente,
                M.WhatsApp AS whatsapp,
                M.DataMovimentacao AS data
            FROM Movimentacoes M
            INNER JOIN Produtos P
                ON P.Id = M.ProdutoId
            ORDER BY M.DataMovimentacao DESC, M.Id DESC
        `);

        res.json(resultado.recordset);

    } catch (erro) {
        console.error("Erro ao consultar histórico:", erro);

        res.status(500).json({
            mensagem: "Erro ao consultar histórico."
        });
    }
});


app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
