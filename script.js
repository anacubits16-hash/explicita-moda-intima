
/* =========================================
   EXPLICITA MODA ÍNTIMA
   VITRINE + GALERIA + CARRINHO
   SUPABASE + WHATSAPP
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

let modalGaleria = null;
let indiceFotoAtual = 0;
let fotosGaleriaAtual = [];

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

function carregarIdsCarrinho() {
    try {
        const dados = JSON.parse(
            localStorage.getItem("explicita-carrinho") || "[]"
        );

        if (!Array.isArray(dados)) return [];

        return dados
            .map(item =>
                typeof item === "object" && item !== null
                    ? item.id
                    : item
            )
            .filter(id => id !== null && id !== undefined)
            .map(String);

    } catch (erro) {
        console.warn("Erro ao recuperar carrinho:", erro);
        return [];
    }
}

function salvarCarrinho() {
    localStorage.setItem(
        "explicita-carrinho",
        JSON.stringify(carrinho.map(produto => String(produto.id)))
    );
}

// =========================================
// IDENTIFICA A CATEGORIA DA PÁGINA
// =========================================

const nomeArquivo = window.location.pathname
    .split("/")
    .filter(Boolean)
    .pop()
    ?.toLowerCase()
    .replace(".html", "") || "index";

const paginasCategorias = {
    "lingerie": ["Lingerie"],
    "calcinhas": ["Calcinhas"],
    "plus-size": ["Plus Size"],
    "sutias": ["Sutiãs"],
    "cuecas": ["Cuecas"],
    "meias": ["Meias"],
    "camisolas": ["Camisolas"],
    "baby-doll": ["Baby-doll"],
    "acessorios": [
        "Brincos",
        "Colares",
        "Pulseiras",
        "Outros acessórios"
    ],
    "maquiagem": ["Maquiagem"],
    "skincare": ["Skin Care"]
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

    const [resProdutos, resCategorias, resImagens] =
        await Promise.all([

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

    if (resImagens.error) {
        console.warn(
            "Erro ao carregar fotos extras:",
            resImagens.error.message
        );
    }

    // MAPA DE CATEGORIAS

    const mapaCategorias = new Map(
        (resCategorias.data || []).map(categoria => [
            String(categoria.id),
            categoria.nome
        ])
    );

    // ORGANIZA AS FOTOS POR PRODUTO

    const imagens = resImagens.error
        ? []
        : (resImagens.data || []);

    const imagensPorProduto = new Map();

    for (const imagem of imagens) {

        const chave = String(imagem.produto_id);

        if (!imagensPorProduto.has(chave)) {
            imagensPorProduto.set(chave, []);
        }

        if (imagem.imagem_url) {
            imagensPorProduto
                .get(chave)
                .push(imagem.imagem_url);
        }
    }

    // MONTA OS PRODUTOS COM TODAS AS FOTOS

    produtos = (resProdutos.data || []).map(produto => {

        const precoNormal = Number(produto.preco || 0);
        const precoPromocional = Number(
            produto.preco_promocional || 0
        );

        const temPromocao =
            precoPromocional > 0 &&
            precoPromocional < precoNormal;

        const fotosExtras =
            imagensPorProduto.get(String(produto.id)) || [];

        const todasAsFotos = [
            produto.imagem_url,
            ...fotosExtras
        ].filter((foto, indice, lista) =>
            foto && lista.indexOf(foto) === indice
        );

        return {
            ...produto,

            id: String(produto.id),

            categoria:
                mapaCategorias.get(String(produto.categoria_id)) || "",

            fotos: todasAsFotos.length
                ? todasAsFotos
                : [FALLBACK_IMAGEM],

            imagem: todasAsFotos[0] || FALLBACK_IMAGEM,

            preco_original: precoNormal,

            preco: temPromocao
                ? precoPromocional
                : precoNormal
        };
    });

    // RECUPERA O CARRINHO SALVO

    const idsSalvos = carregarIdsCarrinho();

    carrinho = idsSalvos
        .map(id => produtos.find(
            produto => String(produto.id) === id
        ))
        .filter(Boolean);

    salvarCarrinho();

    console.log("Produtos carregados:", produtos.length);
    console.log("Fotos extras carregadas:", imagens.length);
}

// =========================================
// GALERIA DE FOTOS DO PRODUTO
// =========================================

function criarModalGaleria() {

    if (modalGaleria) return;

    modalGaleria = document.createElement("div");

    modalGaleria.className = "modal-galeria-produto";

    modalGaleria.innerHTML = `
        <div class="conteudo-galeria-produto">

            <button
                type="button"
                class="fechar-galeria-produto"
                aria-label="Fechar galeria"
            >
                &times;
            </button>

            <button
                type="button"
                class="seta-galeria seta-anterior"
                aria-label="Foto anterior"
            >
                &#10094;
            </button>

            <img
                class="foto-ampliada"
                src=""
                alt="Foto ampliada do produto"
            >

            <button
                type="button"
                class="seta-galeria seta-proxima"
                aria-label="Próxima foto"
            >
                &#10095;
            </button>

            <div class="contador-galeria"></div>

        </div>
    `;

    document.body.appendChild(modalGaleria);

    modalGaleria.addEventListener("click", evento => {

        if (
            evento.target === modalGaleria ||
            evento.target.closest(".fechar-galeria-produto")
        ) {
            fecharGaleriaProduto();
            return;
        }

        if (evento.target.closest(".seta-anterior")) {
            mudarFotoGaleria(-1);
            return;
        }

        if (evento.target.closest(".seta-proxima")) {
            mudarFotoGaleria(1);
        }
    });
}

function abrirGaleriaProduto(id, indice = 0) {

    const produto = produtos.find(
        item => String(item.id) === String(id)
    );

    if (!produto) return;

    fotosGaleriaAtual =
        produto.fotos || [produto.imagem || FALLBACK_IMAGEM];

    indiceFotoAtual = Number(indice) || 0;

    criarModalGaleria();
    atualizarFotoGaleria();

    modalGaleria.classList.add("ativo");

    document.body.style.overflow = "hidden";
}

function atualizarFotoGaleria() {

    if (!modalGaleria || !fotosGaleriaAtual.length) return;

    if (indiceFotoAtual < 0) {
        indiceFotoAtual = fotosGaleriaAtual.length - 1;
    }

    if (indiceFotoAtual >= fotosGaleriaAtual.length) {
        indiceFotoAtual = 0;
    }

    const imagem = modalGaleria.querySelector(".foto-ampliada");
    const contador = modalGaleria.querySelector(".contador-galeria");

    imagem.src = fotosGaleriaAtual[indiceFotoAtual];

    contador.textContent =
        `${indiceFotoAtual + 1} / ${fotosGaleriaAtual.length}`;

    const setas = modalGaleria.querySelectorAll(".seta-galeria");

    setas.forEach(seta => {
        seta.style.display =
            fotosGaleriaAtual.length > 1 ? "flex" : "none";
    });
}

function mudarFotoGaleria(direcao) {

    if (fotosGaleriaAtual.length <= 1) return;

    indiceFotoAtual += direcao;

    atualizarFotoGaleria();
}

function fecharGaleriaProduto() {

    if (!modalGaleria) return;

    modalGaleria.classList.remove("ativo");

    document.body.style.overflow = "";

    fotosGaleriaAtual = [];
}

document.addEventListener("keydown", evento => {

    if (!modalGaleria || !modalGaleria.classList.contains("ativo")) {
        return;
    }

    if (evento.key === "Escape") {
        fecharGaleriaProduto();
    }

    if (evento.key === "ArrowRight") {
        mudarFotoGaleria(1);
    }

    if (evento.key === "ArrowLeft") {
        mudarFotoGaleria(-1);
    }
});

// =========================================
// MOSTRAR PRODUTOS NA VITRINE
// =========================================

function mostrarProdutos() {

    if (!listaProdutos) return;

    const termo = pesquisa
        ? pesquisa.value.toLowerCase().trim()
        : "";

    let produtosDaPagina = produtos;

    if (categoriasDaPagina) {

        const categoriasNormalizadas = categoriasDaPagina.map(
            item => item.trim().toLowerCase()
        );

        produtosDaPagina = produtos.filter(produto =>
            categoriasNormalizadas.includes(
                String(produto.categoria || "")
                    .trim()
                    .toLowerCase()
            )
        );
    }

    const filtrados = produtosDaPagina.filter(produto =>
        String(produto.nome || "").toLowerCase().includes(termo) ||
        String(produto.categoria || "").toLowerCase().includes(termo)
    );

    if (filtrados.length === 0) {
        listaProdutos.innerHTML =
            "<p>Nenhum produto encontrado.</p>";
        return;
    }

    listaProdutos.innerHTML = filtrados.map(produto => {

        const estoque = Number(produto.estoque) || 0;

        const quantidadeNoCarrinho = carrinho.filter(
            item => String(item.id) === String(produto.id)
        ).length;

        const indisponivel =
            estoque <= quantidadeNoCarrinho;

        const fotos = produto.fotos ||
            [produto.imagem || FALLBACK_IMAGEM];

        const nome = escaparHTML(produto.nome);
        const categoria = escaparHTML(produto.categoria);
        const preco = formatarPreco(produto.preco);

        const precoAntigo =
            produto.preco < produto.preco_original
                ? `
                    <p class="product-old-price">
                        <s>${formatarPreco(produto.preco_original)}</s>
                    </p>
                `
                : "";

        // MINIATURAS

        const miniaturas = fotos.length > 1
            ? `
                <div class="galeria-miniaturas">

                    ${fotos.map((foto, indice) => `
                        <button
                            type="button"
                            class="miniatura-produto"
                            data-ampliar-foto="${escaparHTML(produto.id)}"
                            data-indice-foto="${indice}"
                            aria-label="Ver foto ${indice + 1} de ${nome}"
                        >
                            <img
                                src="${escaparHTML(foto)}"
                                alt="Foto ${indice + 1} de ${nome}"
                            >
                        </button>
                    `).join("")}

                </div>
            `
            : "";

        return `
            <article class="product-card">

                <button
                    type="button"
                    class="imagem-principal-produto"
                    data-ampliar-foto="${escaparHTML(produto.id)}"
                    data-indice-foto="0"
                    aria-label="Ampliar fotos de ${nome}"
                >

                    <img
                        src="${escaparHTML(fotos[0])}"
                        alt="${nome}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='${FALLBACK_IMAGEM}'"
                    >

                    <span class="aviso-ampliar">
                        Ampliar foto
                    </span>

                </button>

                ${miniaturas}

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

                    <button
                        class="product-button"
                        type="button"
                        data-add="${escaparHTML(produto.id)}"
                        ${indisponivel ? "disabled" : ""}
                    >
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
                        </div>

                        <button
                            type="button"
                            data-remove="${indice}"
                        >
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
// ADICIONAR AO CARRINHO
// =========================================

function adicionarCarrinho(id) {

    const produto = produtos.find(
        item => String(item.id) === String(id)
    );

    if (!produto) return;

    const quantidadeNoCarrinho = carrinho.filter(
        item => String(item.id) === String(id)
    ).length;

    if (
        quantidadeNoCarrinho >= Number(produto.estoque || 0)
    ) {
        alert(
            "Desculpe! Não temos mais unidades disponíveis desse produto."
        );
        return;
    }

    carrinho.push(produto);

    atualizarCarrinho();

    alert(`${produto.nome} foi adicionado ao carrinho!`);
}

// =========================================
// PESQUISA
// =========================================

if (pesquisa) {
    pesquisa.addEventListener("input", mostrarProdutos);
}

// =========================================
// CLIQUES NOS PRODUTOS
// =========================================

if (listaProdutos) {

    listaProdutos.addEventListener("click", evento => {

        const botaoFoto = evento.target.closest(
            "[data-ampliar-foto]"
        );

        if (botaoFoto) {

            abrirGaleriaProduto(
                botaoFoto.dataset.ampliarFoto,
                botaoFoto.dataset.indiceFoto
            );

            return;
        }

        const botaoCarrinho = evento.target.closest(
            "[data-add]"
        );

        if (botaoCarrinho) {
            adicionarCarrinho(botaoCarrinho.dataset.add);
        }
    });
}

// =========================================
// REMOVER DO CARRINHO
// =========================================

if (itensCarrinho) {

    itensCarrinho.addEventListener("click", evento => {

        const botao = evento.target.closest("[data-remove]");

        if (!botao) return;

        carrinho.splice(
            Number(botao.dataset.remove),
            1
        );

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

            const chave = String(produto.id);

            if (!resumo.has(chave)) {
                resumo.set(chave, {
                    ...produto,
                    quantidade: 0
                });
            }

            resumo.get(chave).quantidade += 1;
        }

        const linhas = Array.from(resumo.values()).map(produto => {

            const subtotal =
                Number(produto.preco) * produto.quantidade;

            return `• ${produto.quantidade}x ${produto.nome} — ${formatarPreco(subtotal)}`;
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
// INICIAR LOJA
// =========================================

async function iniciarLoja() {

    try {

        if (listaProdutos) {
            listaProdutos.innerHTML =
                "<p>Carregando produtos...</p>";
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
