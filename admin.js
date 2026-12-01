
// =====================================
// PAINEL ADMINISTRATIVO - EXPLÍCITA
// =====================================

const formularioLogin = document.getElementById("form-login");
const telaLogin = document.getElementById("tela-login");
const painelAdmin = document.getElementById("painel-admin");
const mensagemLogin = document.getElementById("mensagem-login");
const botaoSair = document.getElementById("sair-admin");


const API_URL = "http://localhost:3000";

function obterToken() {
    return sessionStorage.getItem("token-admin");
}

async function apiFetch(url, opcoes = {}) {
    const token = obterToken();

    const headers = {
        ...opcoes.headers
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
        ...opcoes,
        headers
    });
}

// =====================================
// LOGIN SEGURO
// =====================================

function mostrarPainel() {
    telaLogin.style.display = "none";
    painelAdmin.style.display = "block";

    carregarEstoque();
    carregarProdutosRetirada();
    carregarProdutosEntrada();
    carregarHistorico();
}

telaLogin.style.display = "block";
painelAdmin.style.display = "none";
sessionStorage.removeItem("admin-logado");
sessionStorage.removeItem("token-admin");
sessionStorage.removeItem("usuario-admin");

formularioLogin.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const senha = document.getElementById("login-senha").value;

    mensagemLogin.textContent = "Verificando acesso...";

    try {
        const resposta = await fetch(`${API_URL}/api/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, senha })
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(resultado.mensagem);
        }

        sessionStorage.setItem("token-admin", resultado.token);
        sessionStorage.setItem(
            "usuario-admin",
            JSON.stringify(resultado.usuario)
        );

        mostrarPainel();

    } catch (erro) {
        mensagemLogin.textContent =
            erro.message || "Não foi possível realizar o login.";
    }
});

// =====================================
// SAIR DO PAINEL
// =====================================

botaoSair.addEventListener("click", function() {
    sessionStorage.removeItem("token-admin");
    sessionStorage.removeItem("usuario-admin");

    painelAdmin.style.display = "none";
    telaLogin.style.display = "block";

    mensagemLogin.textContent = "";
});


// =====================================
// NAVEGAÇÃO
// =====================================


document.querySelectorAll("[data-painel]").forEach(botao => {
    botao.addEventListener("click", function() {
        const destino = this.dataset.painel;

        // Esconder todos os painéis
        document.getElementById("painel-estoque").style.display = "none";
        document.getElementById("painel-retiradas").style.display = "none";
        document.getElementById("painel-historico").style.display = "none";

        // Mostrar o painel selecionado
        document.getElementById("painel-" + destino).style.display = "block";

        // Atualizar botão selecionado
        document.querySelectorAll("[data-painel]").forEach(item => {
            item.classList.remove("menu-ativo");
        });

        this.classList.add("menu-ativo");

        // Atualizar informações
        if (destino === "estoque") carregarEstoque();
        if (destino === "retiradas") carregarProdutosRetirada();
        if (destino === "historico") carregarHistorico();
    });
});


// =====================================
// DADOS
// =====================================


async function obterProdutos() {
    try {
        const resposta = await fetch("http://localhost:3000/api/produtos");

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar os produtos.");
        }

        return await resposta.json();

    } catch (erro) {
        console.error("Erro ao buscar produtos:", erro);
        alert("Não foi possível carregar os produtos do banco de dados.");
        return [];
    }
}

// =====================================
// MOSTRAR ESTOQUE
// =====================================




async function carregarEstoque() {
    const lista = document.getElementById("lista-estoque");
    if (!lista) return;

    lista.innerHTML = "<p>Carregando produtos...</p>";

    const produtos = await obterProdutos();

    if (produtos.length === 0) {
        lista.innerHTML = "<p>Nenhum produto cadastrado.</p>";
        return;
    }

    lista.innerHTML = produtos.map(produto => {
        const estoque = Number(produto.estoque) || 0;
        const estoqueBaixo = estoque <= 5;

        return `
            <div class="card-produto-estoque">
                <strong>${produto.nome}</strong>
                <p>${produto.categoria || ""}</p>

                <p>
                    Preço: R$ ${Number(produto.preco).toFixed(2).replace(".", ",")}
                </p>

                <p>
                    Quantidade disponível:
                    <strong style="color: ${estoqueBaixo ? '#d9534f' : '#198754'}">
                        ${estoque} unidades
                    </strong>

                    ${estoqueBaixo
                        ? '<span style="color:#d9534f; font-weight:bold;"> ⚠ Estoque baixo</span>'
                        : ''}
                </p>
            </div>
        `;
    }).join("");
}





// =====================================
// PRODUTOS PARA RETIRADA
// =====================================


async function carregarProdutosRetirada() {
    const seletor = document.getElementById("retirada-produto");
    if (!seletor) return;

    seletor.innerHTML = '<option value="">Carregando produtos...</option>';

    const produtos = await obterProdutos();

    seletor.innerHTML = '<option value="">Selecione um produto</option>';

    produtos.forEach(produto => {
        const opcao = document.createElement("option");
        opcao.value = produto.id;
        opcao.textContent = `${produto.nome} — Estoque: ${Number(produto.estoque) || 0}`;
        seletor.appendChild(opcao);
    });
}


// =====================================
// CONFIRMAR VENDA E DAR BAIXA NO ESTOQUE
// =====================================

const formularioRetirada = document.getElementById("form-retirada");


if (formularioRetirada) {
    formularioRetirada.noValidate = true;

    formularioRetirada.addEventListener("submit", async function(event) {
        event.preventDefault();

        const responsavel = document
            .getElementById("retirada-responsavel").value.trim();

        const cliente = document
            .getElementById("retirada-cliente").value.trim();

        const whatsapp = document
            .getElementById("retirada-whatsapp").value.trim();

        if (!responsavel || !cliente || !whatsapp) {
            alert("Preencha o nome da funcionária, da cliente e o WhatsApp.");
            return;
        }

        if (itensRetirada.length === 0) {
            alert("Adicione pelo menos um produto à venda.");
            return;
        }

        try {
            const resposta = await apiFetch(`${API_URL}/api/vendas`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    responsavel,
                    cliente,
                    whatsapp,
                    itens: itensRetirada.map(item => ({
                        produtoId: Number(item.id),
                        quantidade: Number(item.quantidade)
                    }))
                })
            });

            const resultado = await resposta.json();

            if (!resposta.ok) {
                throw new Error(resultado.mensagem || "Erro ao registrar venda.");
            }

            itensRetirada = [];
            formularioRetirada.reset();

            mostrarItensRetirada();

            await carregarEstoque();
            await carregarProdutosRetirada();
            await carregarProdutosEntrada();
            await carregarHistorico();

            alert(
                `Venda registrada com sucesso! Total: R$ ${
                    Number(resultado.total).toFixed(2).replace(".", ",")
                } 💗`
            );

        } catch (erro) {
            console.error("Erro ao registrar venda:", erro);
            alert(erro.message);
        }
    });
}


// =====================================
// REGISTRAR ENTRADA DE MERCADORIAS
// =====================================

const formularioEntrada = document.getElementById("form-entrada");


async function carregarProdutosEntrada() {
    const seletor = document.getElementById("entrada-produto");
    if (!seletor) return;

    seletor.innerHTML = '<option value="">Carregando produtos...</option>';

    const produtos = await obterProdutos();

    seletor.innerHTML = '<option value="">Selecione um produto</option>';

    produtos.forEach(produto => {
        const opcao = document.createElement("option");
        opcao.value = produto.id;
        opcao.textContent = `${produto.nome} — Estoque: ${Number(produto.estoque) || 0}`;
        seletor.appendChild(opcao);
    });
}



if (formularioEntrada) {
    formularioEntrada.addEventListener("submit", async function(event) {
        event.preventDefault();

        const id = document.getElementById("entrada-produto").value;

        const quantidade = Number(
            document.getElementById("entrada-quantidade").value
        );

        const responsavel = document
            .getElementById("entrada-responsavel").value.trim();

        if (!id || !Number.isInteger(quantidade) || quantidade < 1 || !responsavel) {
            alert("Preencha todos os campos corretamente.");
            return;
        }

        try {
const resposta = await apiFetch(`${API_URL}/api/entradas`, {          
          method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    produtoId: Number(id),
                    quantidade,
                    responsavel
                })
            });

            const resultado = await resposta.json();

            if (!resposta.ok) {
                throw new Error(resultado.mensagem || "Erro ao registrar entrada.");
            }

            formularioEntrada.reset();

            await carregarEstoque();
            await carregarProdutosRetirada();
            await carregarProdutosEntrada();
            await carregarHistorico();

            alert("Entrada registrada! Estoque atualizado com sucesso. 💗");

        } catch (erro) {
            console.error("Erro na entrada:", erro);
            alert(erro.message);
        }
    });
}



// =====================================
// HISTÓRICO
// =====================================


// =====================================
// ADICIONAR VÁRIOS PRODUTOS À VENDA
// =====================================

let itensRetirada = [];

const botaoAdicionarItem = document.getElementById("adicionar-item-retirada");
const listaItensRetirada = document.getElementById("retirada-itens-adicionados");

function mostrarItensRetirada() {
    if (!listaItensRetirada) return;

    if (itensRetirada.length === 0) {
        listaItensRetirada.innerHTML = "<p>Nenhum produto adicionado ainda.</p>";
        return;
    }

    listaItensRetirada.innerHTML = itensRetirada.map((item, indice) => `
        <div style="padding:10px; border-bottom:1px solid #ddd;">
            <strong>${item.nome}</strong>
            <p>Quantidade: ${item.quantidade}</p>
            <button type="button" onclick="removerItemRetirada(${indice})">
                Remover
            </button>
        </div>
    `).join("");
}


botaoAdicionarItem?.addEventListener("click", async function() {
    const seletor = document.getElementById("retirada-produto");
    const campoQuantidade = document.getElementById("retirada-quantidade");

    const id = seletor.value;
    const quantidade = Number(campoQuantidade.value);

    if (!id) {
        alert("Selecione um produto.");
        return;
    }

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        alert("Informe uma quantidade válida.");
        return;
    }

    try {
        const produtos = await obterProdutos();

        const produto = produtos.find(
            p => String(p.id) === String(id)
        );

        if (!produto) {
            alert("Produto não encontrado.");
            return;
        }

        const itemExistente = itensRetirada.find(
            item => String(item.id) === String(produto.id)
        );

        const quantidadeTotal = quantidade + (
            itemExistente ? itemExistente.quantidade : 0
        );

        if (quantidadeTotal > Number(produto.estoque || 0)) {
            alert("Quantidade maior que o estoque disponível.");
            return;
        }

        if (itemExistente) {
            itemExistente.quantidade += quantidade;
        } else {
            itensRetirada.push({
                id: produto.id,
                nome: produto.nome,
                quantidade
            });
        }

        mostrarItensRetirada();
        campoQuantidade.value = 1;
        seletor.value = "";

    } catch (erro) {
        console.error("Erro ao selecionar produto:", erro);
        alert("Não foi possível carregar os produtos.");
    }
});


window.removerItemRetirada = function(indice) {
    itensRetirada.splice(indice, 1);
    mostrarItensRetirada();
};




async function carregarHistorico() {
    const lista = document.getElementById("lista-historico");

    try {
        const [produtos, resposta] = await Promise.all([
            obterProdutos(),
            apiFetch(`${API_URL}/api/movimentacoes`)
        ]);

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar o histórico.");
        }

        const historico = await resposta.json();

        // Atualizar resumo do estoque
        const totalProdutos = document.getElementById("total-produtos");
        const totalUnidades = document.getElementById("total-unidades");
        const estoqueBaixo = document.getElementById("produtos-estoque-baixo");

        if (totalProdutos) {
            totalProdutos.textContent = produtos.length;
        }

        if (totalUnidades) {
            totalUnidades.textContent = produtos.reduce(
                (total, produto) => total + (Number(produto.estoque) || 0), 0
            );
        }

        if (estoqueBaixo) {
            estoqueBaixo.textContent = produtos.filter(
                produto => (Number(produto.estoque) || 0) <= 5
            ).length;
        }

        if (!lista) return;

        lista.innerHTML = "";

        if (historico.length === 0) {
            lista.innerHTML = "<p>Nenhuma movimentação registrada.</p>";
            return;
        }

        historico.forEach(movimento => {
            const card = document.createElement("div");
            card.style.cssText = "padding:15px; border-bottom:1px solid #ddd; margin-bottom:10px;";

            const titulo = document.createElement("strong");
            titulo.textContent = movimento.tipo === "entrada"
                ? "📦 Entrada de mercadorias"
                : "🛍️ Venda / Retirada";

            card.appendChild(titulo);

            const campos = [
                ["Responsável", movimento.responsavel],
                ["Cliente", movimento.cliente],
                ["WhatsApp", movimento.whatsapp],
                ["Produto", movimento.produto],
                ["Quantidade", movimento.quantidade],
                ["Data", movimento.data
                    ? new Date(movimento.data).toLocaleString("pt-BR")
                    : ""]
            ];

            campos.forEach(([rotulo, valor]) => {
                if (valor === null || valor === undefined || valor === "") return;

                const paragrafo = document.createElement("p");
                paragrafo.textContent = `${rotulo}: ${valor}`;
                card.appendChild(paragrafo);
            });

            lista.appendChild(card);
        });

    } catch (erro) {
        console.error("Erro ao carregar histórico:", erro);

        if (lista) {
            lista.innerHTML = "<p>Não foi possível carregar o histórico.</p>";
        }
    }
}


// =====================================
// CADASTRAR PRODUTOS NO PAINEL ADMIN
// =====================================

const formularioCadastroProduto = document.getElementById(
    "form-cadastro-produto"
);

const campoCadastroImagem = document.getElementById(
    "cadastro-produto-imagem"
);

const previewCadastroImagem = document.getElementById(
    "cadastro-preview-imagem"
);

// Mostrar prévia da imagem
campoCadastroImagem?.addEventListener("change", function() {
    const arquivo = this.files[0];

    if (!arquivo) {
        previewCadastroImagem.innerHTML = "";
        return;
    }

    if (arquivo.size > 2 * 1024 * 1024) {
        alert("A imagem deve ter no máximo 2 MB.");
        this.value = "";
        previewCadastroImagem.innerHTML = "";
        return;
    }

    const leitor = new FileReader();

    leitor.onload = function(event) {
        previewCadastroImagem.innerHTML = `
            <img
                src="${event.target.result}"
                alt="Prévia do produto"
                style="width:130px; height:130px; object-fit:cover; border-radius:12px;"
            >
        `;
    };

    leitor.readAsDataURL(arquivo);
});


 // Salvar produto no SQL Server
formularioCadastroProduto?.addEventListener("submit", async function(event) {
    event.preventDefault();

    const nome = document.getElementById(
        "cadastro-produto-nome"
    ).value.trim();

    const categoria = document.getElementById(
        "cadastro-produto-categoria"
    ).value;

    const preco = Number(document.getElementById(
        "cadastro-produto-preco"
    ).value);

    const arquivo = campoCadastroImagem.files[0];

    if (!nome || !categoria || !Number.isFinite(preco) || preco <= 0 || !arquivo) {
        alert("Preencha todos os campos corretamente.");
        return;
    }

    if (arquivo.size > 2 * 1024 * 1024) {
        alert("A imagem deve ter no máximo 2 MB.");
        return;
    }

    const leitor = new FileReader();

    leitor.onload = async function(event) {
        try {
                const resposta = await apiFetch(`${API_URL}/api/produtos`, {       
             method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    nome,
                    categoria,
                    preco,
                    imagem: event.target.result
                })
            });

            const resultado = await resposta.json();

            if (!resposta.ok) {
                throw new Error(resultado.mensagem || "Erro ao cadastrar produto.");
            }

            formularioCadastroProduto.reset();
            previewCadastroImagem.innerHTML = "";

            await carregarEstoque();
            await carregarProdutosRetirada();
            await carregarProdutosEntrada();

            alert("Produto cadastrado no banco de dados com sucesso! 💗");

        } catch (erro) {
            console.error("Erro ao cadastrar produto:", erro);
            alert(erro.message);
        }
    };

    leitor.readAsDataURL(arquivo);
});



