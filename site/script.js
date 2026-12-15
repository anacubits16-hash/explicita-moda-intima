
/* =========================================
   EXPLICITA MODA ÍNTIMA
   VITRINE + GALERIA + CARRINHO SUPABASE
   Tamanhos por produto: coluna produtos.tamanhos (text[])
========================================= */

const WHATSAPP_LOJA = "558199321665";
const FALLBACK_IMAGEM = "imagens/sem-foto.png";

const supabaseLoja = window.supabaseClient;

// ELEMENTOS DA PÁGINA
const listaProdutos = document.getElementById("lista-produtos");
const pesquisa = document.getElementById("pesquisa-produtos");
const botaoAbrirCarrinho = document.getElementById("abrir-carrinho");
const botaoFecharCarrinho = document.getElementById("fechar-carrinho");
const overlayCarrinho = document.getElementById("carrinho-overlay");
const itensCarrinho = document.getElementById("itens-carrinho");
const quantidadeCarrinho = document.getElementById("quantidade-carrinho");
const totalCarrinho = document.getElementById("total-carrinho");
const botaoFinalizarCompra = document.getElementById("finalizar-compra");

let produtos = [];
let carrinho = [];

// =========================================
// FUNÇÕES AUXILIARES
// =========================================

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function formatarPreco(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function categoriaExigeTamanho(categoria) {
    const nome = String(categoria || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    return [
        "lingerie",
        "calcinha",
        "sutia",
        "conjunto",
        "plus size",
        "cueca",
        "camisola",
        "baby-doll",
        "babydoll"
    ].some(termo => nome.includes(termo));
}

function produtoExigeTamanho(produto) {
    return categoriaExigeTamanho(produto?.categoria);
}

function carregarItensCarrinho() {
    try {
        const dados = JSON.parse(
            localStorage.getItem("explicita-carrinho") || "[]"
        );

        if (!Array.isArray(dados)) return [];

        return dados
            .map(item => {
                // Compatibilidade com o formato antigo, que salvava somente o ID.
                if (item === null || item === undefined) return null;

                if (typeof item !== "object") {
                    return { id: String(item), tamanho: "" };
                }

                if (item.id === null || item.id === undefined) return null;

                return {
                    id: String(item.id),
                    tamanho: String(item.tamanho || "")
                };
            })
            .filter(Boolean);

    } catch (erro) {
        console.warn("Carrinho salvo inválido:", erro);
        return [];
    }
}

function salvarCarrinho() {
    localStorage.setItem(
        "explicita-carrinho",
        JSON.stringify(carrinho.map(produto => ({
            id: String(produto.id),
            tamanho: String(produto.tamanhoSelecionado || "")
        })))
    );
}

// =========================================
// CATEGORIAS DAS PÁGINAS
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
    "acessorios.html": [
        "Brincos",
        "Colares",
        "Pulseiras",
        "Outros acessórios"
    ],
    "maquiagem.html": ["Maquiagem"],
    "skincare.html": ["Skin Care"]
};

const categoriasDaPagina = paginasCategorias[nomeArquivo] || null;

// =========================================
// CARREGAR PRODUTOS E FOTOS DO SUPABASE
// =========================================

async function carregarProdutosBanco() {

    if (!supabaseLoja) {
        throw new Error(
            "Conexão com Supabase não encontrada. Confira supabase-config.js."
        );
    }

    const [resProdutos, resCategorias, resImagens] = await Promise.all([

        supabaseLoja
            .from("produtos")
            .select(`
                id,
                categoria_id,
                nome,
                descricao,
                preco,
                preco_promocional,
                imagem_url,
                tamanho,
                tamanhos,
                cor,
                estoque,
                ativo,
                destaque,
                criado_em
            `)
            .eq("ativo", true)
            .order("criado_em", { ascending: false }),

        supabaseLoja
            .from("categorias")
            .select("id, nome, slug")
            .eq("ativo", true),

        supabaseLoja
            .from("imagens_produtos")
            .select("id, produto_id, imagem_url, ordem")
            .order("ordem", { ascending: true })
    ]);

    if (resProdutos.error) throw resProdutos.error;
    if (resCategorias.error) throw resCategorias.error;

    // Fotos extras são opcionais.
    const imagens = resImagens.error
        ? []
        : (resImagens.data || []);

    if (resImagens.error) {
        console.warn(
            "Não foi possível carregar fotos extras:",
            resImagens.error
        );
    }

    // Relaciona ID da categoria com o nome.
    const mapaCategorias = new Map(
        (resCategorias.data || []).map(categoria => [
            String(categoria.id),
            categoria.nome
        ])
    );

    // Agrupa as fotos extras por produto.
    const imagensPorProduto = new Map();

    for (const imagem of imagens) {

        const chave = String(imagem.produto_id);

        if (!imagensPorProduto.has(chave)) {
            imagensPorProduto.set(chave, []);
        }

        if (imagem.imagem_url) {
            imagensPorProduto.get(chave).push(imagem.imagem_url);
        }
    }

    // Organiza os produtos.
    produtos = (resProdutos.data || []).map(produto => {

        const fotosExtras =
            imagensPorProduto.get(String(produto.id)) || [];

        const todasAsFotos = [
            produto.imagem_url,
            ...fotosExtras
        ].filter(Boolean);

        // Remove fotos duplicadas.
        const fotos = [...new Set(todasAsFotos)];

        const precoNormal = Number(produto.preco || 0);
        const precoPromocional = Number(produto.preco_promocional || 0);

        const temPromocao =
            precoPromocional > 0 &&
            precoPromocional < precoNormal;

        return {
            ...produto,

            id: String(produto.id),

            categoria:
                mapaCategorias.get(String(produto.categoria_id)) || "",

            tamanhos: Array.isArray(produto.tamanhos)
                ? produto.tamanhos.map(tamanho => String(tamanho).trim()).filter(Boolean)
                : (produto.tamanho ? [String(produto.tamanho).trim()] : []),

            fotos: fotos.length
                ? fotos
                : [FALLBACK_IMAGEM],

            imagem: fotos[0] || FALLBACK_IMAGEM,

            preco_original: precoNormal,

            preco: temPromocao
                ? precoPromocional
                : precoNormal
        };
    });

    // Recupera carrinho salvo anteriormente, incluindo o tamanho escolhido.
    const itensSalvos = carregarItensCarrinho();

    carrinho = itensSalvos
        .map(registro => {
            const produto = produtos.find(
                item => String(item.id) === String(registro.id)
            );

            if (!produto) return null;

            // Itens íntimos antigos sem tamanho precisam ser escolhidos novamente.
            if (
                produtoExigeTamanho(produto) &&
                !produto.tamanhos.includes(registro.tamanho)
            ) {
                return null;
            }

            return {
                ...produto,
                tamanhoSelecionado: registro.tamanho
            };
        })
        .filter(Boolean);

    salvarCarrinho();

    console.log("Produtos carregados:", produtos.length);
}

// =========================================
// MOSTRAR PRODUTOS NA VITRINE
// =========================================

function mostrarProdutos() {

    if (!listaProdutos) return;

    const termo = pesquisa
        ? pesquisa.value.toLowerCase().trim()
        : "";

    let produtosDaPagina = produtos;

    // Filtro de categoria da página.
    if (categoriasDaPagina) {

        const categoriasNormalizadas = categoriasDaPagina.map(
            item => item.trim().toLowerCase()
        );

        produtosDaPagina = produtos.filter(produto =>
            categoriasNormalizadas.includes(
                String(produto.categoria || "").trim().toLowerCase()
            )
        );
    }

    // Pesquisa por nome ou categoria.
    const filtrados = produtosDaPagina.filter(produto =>
        String(produto.nome || "").toLowerCase().includes(termo) ||
        String(produto.categoria || "").toLowerCase().includes(termo)
    );

    if (filtrados.length === 0) {
        listaProdutos.innerHTML = "<p>Nenhum produto encontrado.</p>";
        return;
    }

    listaProdutos.innerHTML = filtrados.map(produto => {

        const estoque = Number(produto.estoque) || 0;

        const quantidadeNoCarrinho = carrinho.filter(
            item => String(item.id) === String(produto.id)
        ).length;

        const indisponivel = estoque <= quantidadeNoCarrinho;

        const nome = escaparHTML(produto.nome);
        const categoria = escaparHTML(produto.categoria);
        const descricao = escaparHTML(produto.descricao || "");

        const fotos = produto.fotos || [
            produto.imagem || FALLBACK_IMAGEM
        ];

        const imagem = escaparHTML(
            fotos[0] || FALLBACK_IMAGEM
        );

        const preco = formatarPreco(produto.preco);

        const exigeTamanho = produtoExigeTamanho(produto);
        const tamanhosDisponiveis = Array.isArray(produto.tamanhos)
            ? produto.tamanhos
            : [];

        const seletorTamanho = exigeTamanho
            ? (tamanhosDisponiveis.length
                ? `
                    <label class="product-size-label" for="tamanho-${escaparHTML(produto.id)}">
                        Escolha o tamanho:
                    </label>
                    <select
                        class="product-size-select"
                        id="tamanho-${escaparHTML(produto.id)}"
                        data-size-for="${escaparHTML(produto.id)}"
                        required>
                        <option value="">Selecione</option>
                        ${tamanhosDisponiveis.map(tamanho => `
                            <option value="${escaparHTML(tamanho)}">
                                ${escaparHTML(tamanho)}
                            </option>
                        `).join("")}
                    </select>
                `
                : `<p class="product-size-warning">Tamanhos ainda não cadastrados para esta peça.</p>`)
            : "";

        const precoAntigo =
            produto.preco < produto.preco_original
                ? `<p class="product-old-price">
                    <s>${formatarPreco(produto.preco_original)}</s>
                   </p>`
                : "";

        // Miniaturas das fotos adicionais.
        const miniaturas = fotos.length > 1
            ? `
                <div class="galeria-miniaturas">
                    ${fotos.map((foto, indice) => `
                        <button
                            type="button"
                            class="miniatura-produto ${indice === 0 ? "ativa" : ""}"
                            data-foto="${escaparHTML(foto)}"
                            data-produto="${escaparHTML(produto.id)}"
                            aria-label="Ver foto ${indice + 1}">

                            <img
                                src="${escaparHTML(foto)}"
                                alt="Foto ${indice + 1} de ${nome}"
                                onerror="this.style.display='none'">
                        </button>
                    `).join("")}
                </div>
            `
            : "";

        return `
            <article class="product-card">

                <div class="produto-galeria">

<img
    class="imagem-principal-produto"
    src="${imagem}"
    alt="${nome}"
    loading="lazy"
    onclick="ampliarFotoProduto(this.src)"
    style="cursor: zoom-in;"
    onerror="this.onerror=null;this.src='${FALLBACK_IMAGEM}'">

                    ${miniaturas}

                </div>

                <div class="product-info">

<span class="product-category">
    ${categoria}
</span>

<h3>${nome}</h3>

${descricao
    ? `<p class="product-description">${descricao}</p>`
    : ""}

${precoAntigo}

                    <p class="product-price">
                        ${preco}
                    </p>

                    <p class="product-stock">
                        ${estoque > 0
                            ? `${estoque} unidades disponíveis`
                            : "Produto indisponível"}
                    </p>

                    ${seletorTamanho}

                    <button
                        class="product-button"
                        type="button"
                        data-add="${escaparHTML(produto.id)}"
                        ${(indisponivel || (exigeTamanho && !tamanhosDisponiveis.length)) ? "disabled" : ""}>

                        ${indisponivel
                            ? "Indisponível"
                            : "Adicionar ao carrinho"}

                    </button>

                </div>

            </article>
        `;

    }).join("");
}

// =========================================
// TROCAR FOTO PRINCIPAL PELA MINIATURA
// =========================================

if (listaProdutos) {

    listaProdutos.addEventListener("click", evento => {

        const miniatura = evento.target.closest(".miniatura-produto");

        if (miniatura) {

            const produtoCard = miniatura.closest(".product-card");

            const imagemPrincipal = produtoCard.querySelector(
                ".imagem-principal-produto"
            );

            const novaFoto = miniatura.dataset.foto;

            if (imagemPrincipal && novaFoto) {
                imagemPrincipal.src = novaFoto;
            }

            produtoCard.querySelectorAll(".miniatura-produto")
                .forEach(botao => botao.classList.remove("ativa"));

            miniatura.classList.add("ativa");

            return;
        }

        const botaoAdicionar = evento.target.closest("[data-add]");

        if (botaoAdicionar) {
            const card = botaoAdicionar.closest(".product-card");
            const seletorTamanho = card?.querySelector("[data-size-for]");
            adicionarCarrinho(
                botaoAdicionar.dataset.add,
                seletorTamanho ? seletorTamanho.value : ""
            );
        }
    });
}

// =========================================
// ATUALIZAR CARRINHO
// =========================================

function atualizarCarrinho() {

    salvarCarrinho();

    const quantidade = carrinho.length;

    const total = carrinho.reduce(
        (soma, produto) =>
            soma + Number(produto.preco || 0),
        0
    );

    if (quantidadeCarrinho) {
        quantidadeCarrinho.textContent = quantidade;
    }

    if (totalCarrinho) {
        totalCarrinho.textContent = formatarPreco(total);
    }

    if (itensCarrinho) {

        if (carrinho.length === 0) {

            itensCarrinho.innerHTML =
                "<p>Seu carrinho está vazio.</p>";

        } else {

            itensCarrinho.innerHTML = carrinho.map(
                (produto, indice) => `
                    <div class="cart-item">

                        <div>
                            <strong>
                                ${escaparHTML(produto.nome)}
                            </strong>

                            <p>
                                ${formatarPreco(produto.preco)}
                            </p>
                            ${produto.tamanhoSelecionado
                                ? `<p class="cart-item-size">Tamanho: <strong>${escaparHTML(produto.tamanhoSelecionado)}</strong></p>`
                                : ""}
                        </div>

                        <button
                            type="button"
                            data-remove="${indice}">
                            Remover
                        </button>

                    </div>
                `
            ).join("");
        }
    }

    mostrarProdutos();
}

// =========================================
// ADICIONAR PRODUTO AO CARRINHO
// =========================================

function adicionarCarrinho(id, tamanhoSelecionado = "") {

    const produto = produtos.find(
        item => String(item.id) === String(id)
    );

    if (!produto) return;

    const tamanho = String(tamanhoSelecionado || "").trim();

    if (produtoExigeTamanho(produto)) {
        if (!produto.tamanhos || produto.tamanhos.length === 0) {
            alert("Esta peça ainda não possui tamanhos cadastrados. Entre em contato com a loja.");
            return;
        }

        if (!tamanho) {
            alert("Escolha o tamanho da peça antes de adicionar ao carrinho.");
            return;
        }

        if (!produto.tamanhos.includes(tamanho)) {
            alert("O tamanho selecionado não está disponível para esta peça.");
            return;
        }
    }

    const quantidadeNoCarrinho = carrinho.filter(
        item => String(item.id) === String(id)
    ).length;

    if (quantidadeNoCarrinho >= Number(produto.estoque || 0)) {
        alert(
            "Desculpe! Não temos mais unidades disponíveis desse produto."
        );
        return;
    }

    carrinho.push({
        ...produto,
        tamanhoSelecionado: tamanho
    });

    atualizarCarrinho();

    alert(`${produto.nome}${tamanho ? ` (tamanho ${tamanho})` : ""} foi adicionado ao carrinho! 💗`);
}

// =========================================
// PESQUISA
// =========================================

if (pesquisa) {
    pesquisa.addEventListener("input", mostrarProdutos);
}

// =========================================
// REMOVER ITEM DO CARRINHO
// =========================================

if (itensCarrinho) {

    itensCarrinho.addEventListener("click", evento => {

        const botao = evento.target.closest("[data-remove]");

        if (!botao) return;

        carrinho.splice(Number(botao.dataset.remove), 1);

        atualizarCarrinho();
    });
}

// =========================================
// ABRIR E FECHAR CARRINHO
// =========================================

if (botaoAbrirCarrinho && overlayCarrinho) {

    botaoAbrirCarrinho.addEventListener("click", () => {
        overlayCarrinho.classList.add("active");
    });
}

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
// FINALIZAR PEDIDO PELO WHATSAPP
// =========================================

if (botaoFinalizarCompra) {

    botaoFinalizarCompra.textContent =
        "Finalizar pedido pelo WhatsApp";

    botaoFinalizarCompra.addEventListener("click", () => {

        if (carrinho.length === 0) {
            alert("Seu carrinho está vazio!");
            return;
        }

        const resumo = new Map();

        for (const produto of carrinho) {

            const chave = `${String(produto.id)}::${String(produto.tamanhoSelecionado || "")}`;

            if (!resumo.has(chave)) {
                resumo.set(chave, {
                    ...produto,
                    quantidade: 0,
                    tamanhoSelecionado: produto.tamanhoSelecionado || ""
                });
            }

            resumo.get(chave).quantidade += 1;
        }

        const linhas = Array.from(resumo.values()).map(produto => {

            const subtotal =
                Number(produto.preco) * produto.quantidade;

            const tamanhoTexto = produto.tamanhoSelecionado
                ? ` (Tamanho: ${produto.tamanhoSelecionado})`
                : "";

            return `• ${produto.quantidade}x ${produto.nome}${tamanhoTexto} — ${formatarPreco(subtotal)}`;
        });

        const total = carrinho.reduce(
            (soma, produto) =>
                soma + Number(produto.preco || 0),
            0
        );

        const mensagem =
            "OLA! Seja bem-vinda a EXPLICITA MODA INTIMA!\n\n" +
            "Recebemos seu pedido e teremos prazer em atende-la.\n\n" +
            "RESUMO DO PEDIDO\n" +
            "------------------------------\n\n" +
            linhas.join("\n\n") +
            "\n\n------------------------------\n" +
            "TOTAL DO PEDIDO: " + formatarPreco(total) +
            "\n\nPoderia confirmar a disponibilidade dos produtos e as opcoes de entrega?\n\n" +
            "Aguardamos seu contato!\nEXPLICITA MODA INTIMA";

        const linkWhatsApp =
            `https://wa.me/${WHATSAPP_LOJA}?text=${encodeURIComponent(mensagem)}`;

        window.open(linkWhatsApp, "_blank", "noopener");

        if (overlayCarrinho) {
            overlayCarrinho.classList.remove("active");
        }
    });
}
// =========================================
// AMPLIAR FOTO DO PRODUTO
// =========================================

function ampliarFotoProduto(url) {
    const visualizador = document.createElement("div");

    visualizador.className = "visualizador-foto";

    visualizador.innerHTML = `
        <button type="button" class="fechar-visualizador">&times;</button>
        <img src="${escaparHTML(url)}" alt="Foto ampliada do produto">
    `;

    document.body.appendChild(visualizador);

    visualizador.addEventListener("click", evento => {
        if (
            evento.target === visualizador ||
            evento.target.closest(".fechar-visualizador")
        ) {
            visualizador.remove();
        }
    });
}
// =========================================
// INICIAR LOJA
// =========================================

async function iniciarLoja() {

    try {

        if (listaProdutos) {
            listaProdutos.innerHTML = "<p>Carregando produtos...</p>";
        }

        await carregarProdutosBanco();

        mostrarProdutos();

        atualizarCarrinho();

        console.log(
            `Loja conectada ao Supabase: ${produtos.length} produto(s) ativo(s).`
        );

    } catch (erro) {

        console.error(
            "Erro ao carregar produtos do Supabase:",
            erro
        );

        if (listaProdutos) {

            listaProdutos.innerHTML = `
                <p>
                    Não foi possível carregar os produtos.
                    ${escaparHTML(erro.message || "Verifique a conexão.")}
                </p>
            `;
        }
    }
}

iniciarLoja();



