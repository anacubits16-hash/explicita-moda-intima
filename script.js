
/* =========================================
   EXPLICITA MODA ÍNTIMA
   SISTEMA DA LOJA
========================================= */


// =========================================
// CADASTRO E CARREGAMENTO DOS PRODUTOS
// =========================================

// =========================================
// PRODUTOS CARREGADOS DO SQL SERVER
// =========================================

let produtos = [];

async function carregarProdutosBanco() {
    try {
        const resposta = await fetch("http://localhost:3000/api/produtos");

        if (!resposta.ok) {
            throw new Error("Erro ao buscar produtos.");
        }

        produtos = await resposta.json();

        console.log("Produtos carregados do SQL Server:", produtos);

    } catch (erro) {
        console.error("Erro ao carregar produtos:", erro);

        produtos = [];

        if (listaProdutos) {
            listaProdutos.innerHTML =
                "<p>Não foi possível carregar os produtos. Tente novamente.</p>";
        }
    }
}
// =========================================
// CONFIGURAÇÕES
// =========================================

const WHATSAPP_LOJA = "558199321665";

// =========================================
// ELEMENTOS DO SITE
// =========================================

const listaProdutos = document.getElementById("lista-produtos");
const pesquisa = document.getElementById("pesquisa-produtos");

const botaoAbrirCarrinho = document.getElementById("abrir-carrinho");
const botaoFecharCarrinho = document.getElementById("fechar-carrinho");

const overlayCarrinho = document.getElementById("carrinho-overlay");
const itensCarrinho = document.getElementById("itens-carrinho");

const quantidadeCarrinho = document.getElementById("quantidade-carrinho");
const totalCarrinho = document.getElementById("total-carrinho");

const botaoFinalizarCompra = document.getElementById("finalizar-compra");

// =========================================
// FORMATAÇÃO DE PREÇOS
// =========================================

function formatarPreco(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// =========================================
// IDENTIFICAR A PÁGINA ATUAL
// =========================================

const nomeArquivo = window.location.pathname
    .split("/")
    .pop()
    .toLowerCase();

const paginasCategorias = {
    "lingerie.html": ["Lingerie"],
    "calcinhas.html": ["Calcinhas"],
    "plus-size.html": ["Plus Size"],
    "sutias.html": ["Sutiãs"],
    "cuecas.html": ["Cuecas"],
    "meias.html": ["Meias"],
    "camisolas.html": ["Camisolas"],
    "baby-doll.html": ["Baby-doll"],
    "acessorios.html": ["Brincos", "Colares", "Pulseiras", "Outros acessórios"],
    "maquiagem.html": ["Maquiagem"],
    "skincare.html": ["Skin Care"]
};

const categoriasDaPagina = paginasCategorias[nomeArquivo] || null;

console.log("Página atual:", nomeArquivo);
console.log("Categoria identificada:", categoriasDaPagina);

// =========================================
// MOSTRAR PRODUTOS
// =========================================

function mostrarProdutos() {
    if (!listaProdutos) return;

    const termo = pesquisa
        ? pesquisa.value.toLowerCase().trim()
        : "";

    let produtosDaPagina = produtos;

if (categoriasDaPagina) {
    produtosDaPagina = produtos.filter(produto =>
        categoriasDaPagina.some(categoria =>
            String(categoria).trim().toLowerCase() ===
            String(produto.categoria || "").trim().toLowerCase()
        )
    );

} else if (nomeArquivo === "" || nomeArquivo === "index.html") {
    produtosDaPagina = produtos;
}

const produtosFiltrados = produtosDaPagina.filter(produto =>
    (produto.nome || "").toLowerCase().includes(termo) ||
    (produto.categoria || "").toLowerCase().includes(termo)
);

    if (produtosFiltrados.length === 0) {
        listaProdutos.innerHTML = "<p>Nenhum produto encontrado.</p>";
        return;
    }

    listaProdutos.innerHTML = produtosFiltrados.map(produto => `
        <article class="product-card">
<img
    src="${produto.imagem || 'imagens/sem-foto.png'}"
    alt="${produto.nome}"
    loading="lazy"
    onerror="this.src='imagens/sem-foto.png'"
>

            <div class="product-info">
                <span class="product-category">${produto.categoria}</span>
                <h3>${produto.nome}</h3>

                <p class="product-price">
                    ${formatarPreco(produto.preco)}
                </p>
                <p class="product-stock">
    ${Number(produto.estoque) > 0
        ? `${produto.estoque} unidades disponíveis`
        : "Produto indisponível"}
</p>

<button
    class="product-button"
    type="button"
    data-add="${produto.id}"
    ${Number(produto.estoque) <= 0 ? "disabled" : ""}
>
    ${Number(produto.estoque) > 0
        ? "Adicionar ao carrinho"
        : "Indisponível"}
</button>
            </div>
        </article>
    `).join("");
}

// =========================================
// PESQUISAR PRODUTOS
// =========================================

if (pesquisa) {
    pesquisa.addEventListener("input", mostrarProdutos);
}

// =========================================
// CARRINHO - SALVAR NO NAVEGADOR
// =========================================

function carregarCarrinho() {
    try {
        const dados = localStorage.getItem("explicita-carrinho");
        return dados ? JSON.parse(dados) : [];
    } catch (erro) {
        return [];
    }
}

let carrinho = carregarCarrinho();

function salvarCarrinho() {
    localStorage.setItem(
        "explicita-carrinho",
        JSON.stringify(carrinho)
    );
}

// =========================================
// ADICIONAR PRODUTO
// =========================================


function adicionarCarrinho(id) {
    const produto = produtos.find(item => item.id === id);

    if (!produto) return;

    const quantidadeNoCarrinho = carrinho.filter(
        item => item.id === id
    ).length;

    if (quantidadeNoCarrinho >= Number(produto.estoque)) {
        alert("Desculpe! Não temos mais unidades disponíveis desse produto.");
        return;
    }

    carrinho.push(produto);
    atualizarCarrinho();

    alert(produto.nome + " foi adicionado ao carrinho! 💗");
}


// =========================================
// ATUALIZAR CARRINHO
// =========================================

function atualizarCarrinho() {
    salvarCarrinho();

    const quantidade = carrinho.length;

    const total = carrinho.reduce(
        (soma, produto) => soma + Number(produto.preco),
        0
    );

    if (quantidadeCarrinho) {
        quantidadeCarrinho.textContent = quantidade;
    }

    if (totalCarrinho) {
        totalCarrinho.textContent = formatarPreco(total);
    }

    if (!itensCarrinho) return;

    if (carrinho.length === 0) {
        itensCarrinho.innerHTML = "<p>Seu carrinho está vazio.</p>";
        return;
    }

    itensCarrinho.innerHTML = carrinho.map((produto, indice) => `
        <div class="cart-item">
            <div>
                <strong>${produto.nome}</strong>
                <p>${formatarPreco(produto.preco)}</p>
            </div>


<button
    type="button"
    data-remove="${indice}"
>
    Remover
</button>

        </div>
    `).join("");
}

// =========================================
// REMOVER PRODUTOS
// =========================================

if (itensCarrinho) {
    itensCarrinho.addEventListener("click", evento => {
        const botao = evento.target.closest("[data-remove]");

        if (!botao) return;

        const indice = Number(botao.dataset.remove);

        carrinho.splice(indice, 1);
        atualizarCarrinho();
    });
}

// =========================================
// ABRIR CARRINHO
// =========================================

if (botaoAbrirCarrinho && overlayCarrinho) {
    botaoAbrirCarrinho.addEventListener("click", () => {
        overlayCarrinho.classList.add("active");
    });
}

// =========================================
// FECHAR CARRINHO
// =========================================

if (botaoFecharCarrinho && overlayCarrinho) {
    botaoFecharCarrinho.addEventListener("click", () => {
        overlayCarrinho.classList.remove("active");
    });
}

if (overlayCarrinho) {
    overlayCarrinho.addEventListener("click", evento => {
        if (evento.target === overlayCarrinho) {
            overlayCarrinho.classList.remove("active");
        }
    });
}

// =========================================
// RECONHECER BOTÕES DE COMPRA
// =========================================

if (listaProdutos) {
    listaProdutos.addEventListener("click", evento => {
        const botao = evento.target.closest("[data-add]");

        if (!botao) return;

        adicionarCarrinho(Number(botao.dataset.add));
    });
}

// =========================================
// FINALIZAR PEDIDO PELO WHATSAPP
// =========================================

if (botaoFinalizarCompra) {
    botaoFinalizarCompra.textContent = "Finalizar pedido pelo WhatsApp";

    botaoFinalizarCompra.addEventListener("click", () => {
        if (carrinho.length === 0) {
            alert("Seu carrinho está vazio!");
            return;
        }

        // Agrupar produtos iguais
        const resumo = new Map();

        carrinho.forEach(produto => {
            if (!resumo.has(produto.id)) {
                resumo.set(produto.id, {
                    ...produto,
                    quantidade: 0
                });
            }

            resumo.get(produto.id).quantidade++;
        });

        const produtosPedido = Array.from(resumo.values());

        const total = carrinho.reduce(
            (soma, produto) => soma + Number(produto.preco),
            0
        );

        const linhasProdutos = produtosPedido.map(produto => {
            const subtotal = produto.preco * produto.quantidade;

            return `• ${produto.quantidade}x ${produto.nome} — ${formatarPreco(subtotal)}`;
        });



const mensagem =
    "OLA! Seja bem-vinda a EXPLICITA MODA INTIMA!\n\n" +
    "Recebemos seu pedido e teremos prazer em atende-la.\n\n" +
    "RESUMO DO PEDIDO\n" +
    "------------------------------\n\n" +
    linhasProdutos.join("\n\n") +
    "\n\n------------------------------\n" +
    "TOTAL DO PEDIDO: " + formatarPreco(total) +
    "\n\n" +
    "Poderia confirmar a disponibilidade dos produtos e as opcoes de entrega?\n\n" +
    "Aguardamos seu contato!\n" +
    "EXPLICITA MODA INTIMA";

const linkWhatsApp =
    `https://wa.me/${WHATSAPP_LOJA}?text=${encodeURIComponent(mensagem)}`;



        window.open(linkWhatsApp, "_blank");

        if (overlayCarrinho) {
            overlayCarrinho.classList.remove("active");
        }
    });
}

// =========================================
// INICIAR LOJA
// =========================================

// =========================================
// PAINEL ADMINISTRATIVO
// =========================================
// =========================================
// PAINEL ADMINISTRATIVO
// =========================================

const formularioProduto = document.getElementById("form-produto");
console.log("Formulário encontrado:", formularioProduto);
const listaAdminProdutos = document.getElementById("lista-admin-produtos");
const campoImagem = document.getElementById("produto-imagem");
const previewImagem = document.getElementById("preview-imagem");

// Mostrar prévia da foto escolhida
campoImagem?.addEventListener("change", function() {
    const arquivo = this.files[0];

    if (!arquivo) {
        previewImagem.innerHTML = "";
        return;
    }

    const leitor = new FileReader();

    leitor.onload = function(event) {
        previewImagem.innerHTML = `
            <img src="${event.target.result}"
                 style="width:150px; height:150px; object-fit:cover; border-radius:10px;">
        `;
    };

    leitor.readAsDataURL(arquivo);
});

function mostrarProdutosAdmin() {
    if (!listaAdminProdutos) return;

    listaAdminProdutos.innerHTML = "";

    produtos.forEach((produto, indice) => {
        const item = document.createElement("div");

        item.style.padding = "10px";
        item.style.borderBottom = "1px solid #ddd";

        item.innerHTML = `
            <strong>${produto.nome}</strong>
            <p>${produto.categoria} - ${formatarPreco(produto.preco)}</p>

            <button type="button" onclick="editarProdutoPorIndice(${indice})">
                Editar
            </button>

            <button type="button" onclick="excluirProdutoPorIndice(${indice})">
                Excluir
            </button>
        `;

        listaAdminProdutos.appendChild(item);
    });
}


async function salvarProduto(id, nome, categoria, preco, imagem) {
    try {
        const editando = Boolean(id);

        const url = editando
            ? `http://localhost:3000/api/produtos/${id}`
            : "http://localhost:3000/api/produtos";

        const resposta = await fetch(url, {
            method: editando ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                nome,
                categoria,
                preco,
                imagem
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao salvar produto.");
        }

        await carregarProdutosBanco();

        formularioProduto.reset();
        document.getElementById("produto-id").value = "";
        previewImagem.innerHTML = "";

        mostrarProdutos();
        mostrarProdutosAdmin();

        alert(dados.mensagem);

    } catch (erro) {
        console.error("Erro ao salvar produto:", erro);
        alert(erro.message);
    }
}


formularioProduto?.addEventListener("submit", async function(event) {
    console.log("FORMULÁRIO ENVIADO!");
    event.preventDefault();

    const id = document.getElementById("produto-id").value;
    const nome = document.getElementById("produto-nome").value.trim();
    const categoria = document.getElementById("produto-categoria").value.trim();
    const preco = Number(document.getElementById("produto-preco").value);
    const arquivoImagem = campoImagem.files[0];

    if (!nome || !categoria || !Number.isFinite(preco) || preco <= 0) {
        alert("Preencha todos os campos corretamente.");
        return;
    }

    const produtoExistente = produtos.find(p => p.id === Number(id));
    const imagemAtual = produtoExistente?.imagem;

    if (arquivoImagem) {
        if (arquivoImagem.size > 2 * 1024 * 1024) {
            alert("A imagem deve ter no máximo 2 MB.");
            return;
        }

        const leitor = new FileReader();

leitor.onload = async function(event) {
    await salvarProduto(id, nome, categoria, preco, event.target.result);
};

        leitor.readAsDataURL(arquivoImagem);
        return;
    }

if (imagemAtual) {
    await salvarProduto(id, nome, categoria, preco, imagemAtual);
    return;
}

    alert("Escolha uma foto para o produto.");
});

window.editarProduto = function(id) {
    const produto = produtos.find(p => p.id === id);
    if (!produto) return;

    document.getElementById("produto-id").value = produto.id;
    document.getElementById("produto-nome").value = produto.nome;
    document.getElementById("produto-categoria").value = produto.categoria;
    document.getElementById("produto-preco").value = produto.preco;

    campoImagem.value = "";

    previewImagem.innerHTML = `
        <p>Foto atual:</p>
        <img src="${produto.imagem}"
             style="width:150px; border-radius:10px;">
    `;

    formularioProduto.scrollIntoView({ behavior: "smooth" });
};


async function excluirProduto(id) {
    if (!confirm("Deseja realmente excluir este produto?")) {
        return;
    }

    try {
        const resposta = await fetch(
            `http://localhost:3000/api/produtos/${id}`,
            {
                method: "DELETE"
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || "Erro ao excluir produto.");
        }

        await carregarProdutosBanco();

        mostrarProdutos();
        mostrarProdutosAdmin();

        alert(dados.mensagem || "Produto excluído com sucesso!");

    } catch (erro) {
        console.error("Erro ao excluir produto:", erro);
        alert(erro.message);
    }
}

window.excluirProduto = excluirProduto;

window.excluirProdutoPorIndice = function(indice) {
    const produto = produtos[indice];

    if (!produto) {
        alert("Produto não encontrado.");
        return;
    }

    excluirProduto(produto.id);
};

window.editarProdutoPorIndice = function(indice) {
    const produto = produtos[indice];

    if (!produto) return;

    document.getElementById("produto-id").value = produto.id || "";
    document.getElementById("produto-nome").value = produto.nome || "";
    document.getElementById("produto-categoria").value = produto.categoria || "";
    document.getElementById("produto-preco").value = produto.preco || "";

    campoImagem.value = "";

    previewImagem.innerHTML = `
        <p>Foto atual:</p>
        <img src="${produto.imagem || ''}" style="width:150px; border-radius:10px;">
    `;

    formularioProduto.scrollIntoView({ behavior: "smooth" });
};

document.getElementById("limpar-formulario")?.addEventListener("click", () => {
    formularioProduto.reset();
    document.getElementById("produto-id").value = "";
});

document.getElementById("exportar-produtos")?.addEventListener("click", () => {

    const conteudo =
        "const produtos = " +
        JSON.stringify(produtos, null, 4) +
        ";";

    const arquivo = new Blob(
        [conteudo],
        { type: "text/javascript;charset=utf-8" }
    );

    const link = document.createElement("a");
    const url = URL.createObjectURL(arquivo);

    link.href = url;
    link.download = "produtos-atualizados.js";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    alert("Catálogo exportado! Guarde o arquivo para atualizar sua loja.");
});

// =========================================
// INICIAR LOJA
// =========================================



// =========================================
// INICIAR LOJA COM PRODUTOS DO SQL SERVER
// =========================================

async function iniciarLoja() {
    await carregarProdutosBanco();

    mostrarProdutos();
    atualizarCarrinho();
    mostrarProdutosAdmin();
}

iniciarLoja();