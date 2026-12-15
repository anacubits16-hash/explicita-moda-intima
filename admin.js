

const formularioLogin = document.getElementById("form-login");
const telaLogin = document.getElementById("tela-login");
const painelAdmin = document.getElementById("painel-admin");
const mensagemLogin = document.getElementById("mensagem-login");
const botaoSair = document.getElementById("sair-admin");

// ========================================
// LOGIN SEGURO COM SUPABASE AUTH
// ========================================

// ========================================
// LOGIN SEGURO COM SUPABASE AUTH
// ========================================

async function obterPerfilAdmin(userId) {
    const { data: perfil, error } = await window.supabaseClient
        .from("perfis")
        .select("id, nome, tipo")
        .eq("id", userId)
        .maybeSingle();

    if (error) {
        throw new Error("Erro ao verificar perfil: " + error.message);
    }

    if (!perfil || String(perfil.tipo).toLowerCase() !== "admin") {
        await window.supabaseClient.auth.signOut();

        throw new Error(
            "Esta conta não possui permissão de administradora."
        );
    }

    return perfil;
}

function mostrarPainel() {
    telaLogin.style.display = "none";
    painelAdmin.style.display = "block";
}
async function entrarNoPainel(usuario) {
    const perfil = await obterPerfilAdmin(usuario.id);

    sessionStorage.setItem(
        "usuario-admin",
        JSON.stringify(perfil)
    );

    mostrarPainel();

    // Carregar informações automaticamente ao entrar
    await carregarEstoque();
    await carregarProdutosRetirada();
    await carregarProdutosEntrada();
    await carregarHistorico();
}

formularioLogin.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const senha = document.getElementById("login-senha").value;

    mensagemLogin.textContent = "Verificando acesso...";

    try {
        const { data, error } =
            await window.supabaseClient.auth.signInWithPassword({
                email,
                password: senha
            });

        if (error) throw error;

        await entrarNoPainel(data.user);

        mensagemLogin.textContent = "";

    } catch (erro) {
        mensagemLogin.textContent =
            erro.message || "Não foi possível realizar o login.";
    }
});

async function restaurarSessao() {
    telaLogin.style.display = "block";
    painelAdmin.style.display = "none";

    const { data, error } =
        await window.supabaseClient.auth.getSession();

    if (error || !data.session) return;

    try {
        await entrarNoPainel(data.session.user);
    } catch (erro) {
        await window.supabaseClient.auth.signOut();
        mensagemLogin.textContent = erro.message;
    }
}

// =====================================
// NAVEGAÇÃO
// =====================================
// ========================================
// SAIR DO PAINEL
// ========================================

botaoSair.addEventListener("click", async function() {

    const { error } = await window.supabaseClient.auth.signOut();

    if (error) {
        mensagemLogin.textContent = "Erro ao sair: " + error.message;
        return;
    }

    sessionStorage.removeItem("usuario-admin");
    sessionStorage.removeItem("token-admin");

    painelAdmin.style.display = "none";
    telaLogin.style.display = "block";

    mensagemLogin.textContent = "";
});

// Restaurar sessão ao abrir a página
restaurarSessao();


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
        const { data, error } = await window.supabaseClient
            .from("produtos")
            .select(`
                id,
                nome,
                preco,
                estoque,
                ativo,
                categoria_id,
                categorias (
                    nome
                )
            `)
            .eq("ativo", true)
            .order("nome");

        if (error) {
            throw error;
        }

        return data.map(produto => ({
            ...produto,
            categoria: produto.categorias?.nome || ""
        }));

    } catch (erro) {
        console.error("Erro ao buscar produtos:", erro);
        alert("Não foi possível carregar os produtos do Supabase.");
        return [];
    }
}


// =====================================
// MOSTRAR ESTOQUE
// =====================================



async function excluirProduto(id, nome) {
    const confirmar = confirm(
        `Deseja realmente excluir "${nome}" da loja? O produto ficará inativo, mas seu histórico será preservado.`
    );
    window.excluirProduto = excluirProduto;

    if (!confirmar) return;

    try {
        const { error } = await window.supabaseClient
            .from("produtos")
            .update({ ativo: false })
            .eq("id", id);

        if (error) throw error;

        alert("Produto excluído da loja com sucesso!");

        await carregarEstoque();
        await carregarProdutosRetirada();

    } catch (erro) {
        console.error("Erro ao excluir produto:", erro);
        alert("Não foi possível excluir o produto: " + erro.message);
    }
}

// =====================================
// EDITAR PRODUTO
// =====================================


async function editarProduto(id) {
    try {
        await carregarCategorias();

        const { data: produto, error } = await window.supabaseClient
            .from("produtos")
            .select("id, nome, descricao, categoria_id, preco, imagem_url, tamanhos")
            .eq("id", id)
            .single();

        if (error) throw error;

        // Preenche os campos do formulário
        document.getElementById("cadastro-produto-nome").value =
            produto.nome;

        document.getElementById("cadastro-produto-descricao").value =
            produto.descricao || "";

        const { data: imagens, error: erroImagens } =
            await window.supabaseClient
                .from("imagens_produtos")
                .select("id, imagem_url, ordem")
                .eq("produto_id", id)
                .order("ordem", { ascending: true });

        if (erroImagens) throw erroImagens;

        document.getElementById("cadastro-produto-nome").value =
            produto.nome;

        document.getElementById("cadastro-produto-categoria").value =
            produto.categoria_id;

        atualizarCampoTamanhos();
        preencherTamanhosSelecionados(produto.tamanhos || []);

        document.getElementById("cadastro-produto-preco").value =
            produto.preco;

        produtoEmEdicao = produto.id;
        imagemPrincipalEdicao = produto.imagem_url;

        imagensAtuaisEdicao = imagens || [];

        // Compatibilidade com produtos antigos
        if (imagensAtuaisEdicao.length === 0 && produto.imagem_url) {
            imagensAtuaisEdicao = [{
                id: null,
                imagem_url: produto.imagem_url,
                ordem: 0,
                legado: true
            }];
        }

        mostrarGaleriaCadastro();

        document.getElementById("form-cadastro-produto")
            .querySelector('button[type="submit"]')
            .textContent = "Salvar alterações";

        alert("Dados carregados! Agora você pode editar o produto.");

        document.getElementById("form-cadastro-produto")
            .scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

    } catch (erro) {
        console.error("Erro ao carregar produto:", erro);
        alert("Não foi possível carregar o produto: " + erro.message);
    }
}

window.editarProduto = editarProduto;


window.editarProduto = editarProduto;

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
        <div class="cabecalho-produto">
            <strong>${produto.nome}</strong>

            <div class="acoes-produto">
                <button
                    type="button"
                    onclick="editarProduto(this.dataset.id)"
                    data-id="${produto.id}"
                    class="botao-editar-produto">
                    Editar
                </button>

                <button
                    type="button"
                    onclick="excluirProduto('${produto.id}', '${String(produto.nome).replace(/'/g, "\\'")}')"
                    class="botao-excluir-produto">
                    Excluir
                </button>
            </div>
        </div>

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
            const { data: resultado, error } =
                await window.supabaseClient.rpc("registrar_venda", {
                    p_responsavel: responsavel,
                    p_cliente: cliente,
                    p_whatsapp: whatsapp,
                    p_itens: itensRetirada.map(item => ({
                        produtoId: Number(item.id),
                        quantidade: Number(item.quantidade)
                    }))
                });

            if (error) throw error;

            if (!resultado || resultado.sucesso !== true) {
                throw new Error("Não foi possível confirmar o registro da venda.");
            }

            itensRetirada = [];
            formularioRetirada.reset();

            mostrarItensRetirada();

            await carregarEstoque();
            await carregarProdutosRetirada();
            await carregarProdutosEntrada();
            await carregarHistorico();

            alert(
                `Venda registrada com sucesso! Pedido: ${resultado.numero_pedido}. Total: R$ ${
                    Number(resultado.total).toFixed(2).replace(".", ",")
                } 💗`
            );

        } catch (erro) {
            console.error("Erro ao registrar venda:", erro);
            alert(erro.message || "Não foi possível registrar a venda.");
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

        const id = Number(
            document.getElementById("entrada-produto").value
        );

        const quantidade = Number(
            document.getElementById("entrada-quantidade").value
        );

        const responsavel = document
            .getElementById("entrada-responsavel").value.trim();

        if (
            !Number.isInteger(id) ||
            id <= 0 ||
            !Number.isInteger(quantidade) ||
            quantidade < 1 ||
            !responsavel
        ) {
            alert("Preencha todos os campos corretamente.");
            return;
        }

        try {
            const { error } = await window.supabaseClient
                .rpc("registrar_entrada_estoque", {
                    p_produto_id: id,
                    p_quantidade: quantidade,
                    p_responsavel: responsavel
                });

            if (error) throw error;

            formularioEntrada.reset();

            await carregarEstoque();
            await carregarProdutosRetirada();
            await carregarProdutosEntrada();
            await carregarHistorico();

            alert("Entrada registrada! Estoque atualizado com sucesso. 💗");

        } catch (erro) {
            console.error("Erro na entrada:", erro);
            alert("Não foi possível registrar a entrada: " + erro.message);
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
        const [produtos, resultado] = await Promise.all([
            obterProdutos(),
            window.supabaseClient
                .from("movimentacoes_estoque")
                .select(`
                    id,
                    tipo,
                    quantidade,
                    motivo,
                    criado_em,
                    produtos (
                        nome
                    )
                `)
                .order("criado_em", { ascending: false })
        ]);

        if (resultado.error) throw resultado.error;

        const historico = resultado.data || [];

        // Atualizar resumo do estoque
        const totalProdutos = document.getElementById("total-produtos");
        const totalUnidades = document.getElementById("total-unidades");
        const estoqueBaixo = document.getElementById("produtos-estoque-baixo");

        if (totalProdutos) {
            totalProdutos.textContent = produtos.length;
        }

        if (totalUnidades) {
            totalUnidades.textContent = produtos.reduce(
                (total, produto) => total + (Number(produto.estoque) || 0),
                0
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
            card.style.cssText =
                "padding:15px; border-bottom:1px solid #ddd; margin-bottom:10px;";

            const motivo = movimento.motivo || "";

            function extrairCampo(padrao) {
                const encontrado = motivo.match(padrao);
                return encontrado ? encontrado[1].trim() : "";
            }

            const titulo = document.createElement("strong");

            titulo.textContent = movimento.tipo === "entrada"
                ? "📦 Entrada de mercadorias"
                : movimento.tipo === "venda"
                    ? "🛍️ Venda / Retirada"
                    : "Movimentação de estoque";

            card.appendChild(titulo);

            const campos = [
                [
                    "Responsável",
                    extrairCampo(/(?:Responsável pela entrada|Responsável):\s*([^|]+)/i)
                ],
                ["Cliente", extrairCampo(/Cliente:\s*([^|]+)/i)],
                ["WhatsApp", extrairCampo(/WhatsApp:\s*([^|]+)/i)],
                ["Produto", movimento.produtos?.nome || ""],
                ["Quantidade", movimento.quantidade],
                [
                    "Data",
                    movimento.criado_em
                        ? new Date(movimento.criado_em).toLocaleString("pt-BR")
                        : ""
                ]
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

// =====================================
// CADASTRO DE PRODUTOS COM VÁRIAS FOTOS
// =====================================

const formularioCadastroProduto = document.getElementById(
    "form-cadastro-produto"
);

let produtoEmEdicao = null;
let imagemPrincipalEdicao = null;
let imagensAtuaisEdicao = [];

const campoCadastroImagem = document.getElementById(
    "cadastro-produto-imagem"
);

const previewCadastroImagem = document.getElementById(
    "cadastro-preview-imagem"
);

let urlsPreviewCadastro = [];

// =====================================
// TAMANHOS PARA MODA ÍNTIMA
// =====================================

const categoriasComTamanho = [
    "lingerie",
    "calcinha",
    "sutiã",
    "conjunto",
    "plus size",
    "cueca",
    "camisola",
    "baby-doll",
    "babydoll"
];

const opcoesTamanho = ["P", "M", "G", "GG"];
const seletorCategoriaCadastro = document.getElementById(
    "cadastro-produto-categoria"
);

const campoTamanhos = document.createElement("div");
campoTamanhos.id = "campo-tamanhos-produto";
campoTamanhos.style.cssText =
    "display:none; margin:15px 0; padding:15px; border:1px solid #e7b5cb; border-radius:10px;";

campoTamanhos.innerHTML = `
    <strong style="display:block; margin-bottom:10px;">
        Tamanhos disponíveis
    </strong>
    <p style="margin:0 0 10px; font-size:13px; color:#666;">
        Selecione todos os tamanhos disponíveis para esta peça.
    </p>
    <div style="display:flex; flex-wrap:wrap; gap:12px;">
        ${opcoesTamanho.map(tamanho => `
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
                <input type="checkbox" name="produto-tamanhos" value="${tamanho}">
                ${tamanho}
            </label>
        `).join("")}
    </div>
`;

if (seletorCategoriaCadastro) {
    seletorCategoriaCadastro.insertAdjacentElement("afterend", campoTamanhos);
    seletorCategoriaCadastro.addEventListener("change", atualizarCampoTamanhos);
}

function categoriaAceitaTamanho() {
    const categoriaSelecionada =
        seletorCategoriaCadastro?.selectedOptions[0]?.textContent || "";

    const normalizar = texto => texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const nomeNormalizado = normalizar(categoriaSelecionada);

    return categoriasComTamanho.some(categoria =>
        nomeNormalizado.includes(normalizar(categoria))
    );
}

function atualizarCampoTamanhos() {
    const exibir = categoriaAceitaTamanho();
    campoTamanhos.style.display = exibir ? "block" : "none";

    if (!exibir) {
        campoTamanhos.querySelectorAll('input[name="produto-tamanhos"]')
            .forEach(input => input.checked = false);
    }
}

function obterTamanhosSelecionados() {
    if (!categoriaAceitaTamanho()) return [];

    return Array.from(
        campoTamanhos.querySelectorAll('input[name="produto-tamanhos"]:checked')
    ).map(input => input.value);
}

function preencherTamanhosSelecionados(tamanhos = []) {
    const selecionados = Array.isArray(tamanhos) ? tamanhos : [];

    campoTamanhos.querySelectorAll('input[name="produto-tamanhos"]')
        .forEach(input => {
            input.checked = selecionados.includes(input.value);
        });

    atualizarCampoTamanhos();
}

// =====================================
// MOSTRAR GALERIA NO ADMIN
// =====================================

function mostrarGaleriaCadastro() {

    urlsPreviewCadastro.forEach(url => URL.revokeObjectURL(url));
    urlsPreviewCadastro = [];

    const fotosNovas = Array.from(campoCadastroImagem.files || []);

    const fotosAtuais = imagensAtuaisEdicao.map(imagem => `
        <div class="item-preview-foto">
<img src="${imagem.imagem_url}"
     alt="">

            <small>Foto cadastrada</small>

            ${imagem.id ? `
                <button type="button"
                    onclick="removerImagemProduto(${imagem.id})">
                    Excluir foto
                </button>
            ` : ""}
        </div>
    `).join("");

    const novasFotos = fotosNovas.map(arquivo => {
        const url = URL.createObjectURL(arquivo);
        urlsPreviewCadastro.push(url);

        return `
            <div class="item-preview-foto">
                <img src="${url}" alt="Nova foto">
                <small>Nova foto</small>
            </div>
        `;
    }).join("");

    previewCadastroImagem.innerHTML = `
        <div class="galeria-preview">
            ${fotosAtuais}
            ${novasFotos}
        </div>
    `;
}

// =====================================
// SELECIONAR VÁRIAS FOTOS
// =====================================

campoCadastroImagem?.addEventListener("change", function() {

    const arquivos = Array.from(this.files || []);

    const arquivoInvalido = arquivos.find(arquivo =>
        !arquivo.type.startsWith("image/") ||
        arquivo.size > 2 * 1024 * 1024
    );

    if (arquivoInvalido) {
        alert("Todas as imagens devem ser válidas e ter no máximo 2 MB cada.");

        this.value = "";
        mostrarGaleriaCadastro();
        return;
    }

    mostrarGaleriaCadastro();
});

// =====================================
// EXCLUIR FOTO INDIVIDUAL
// =====================================

window.removerImagemProduto = async function(id) {

    if (!confirm("Deseja excluir esta foto do produto?")) {
        return;
    }

    try {
        const imagem = imagensAtuaisEdicao.find(
            item => String(item.id) === String(id)
        );

        if (!imagem) return;

        const { error } = await window.supabaseClient
            .from("imagens_produtos")
            .delete()
            .eq("id", id);

        if (error) throw error;

        imagensAtuaisEdicao = imagensAtuaisEdicao.filter(
            item => String(item.id) !== String(id)
        );

        const novaImagemPrincipal =
            imagensAtuaisEdicao[0]?.imagem_url || null;

        if (imagemPrincipalEdicao === imagem.imagem_url) {

            const { error: erroAtualizacao } =
                await window.supabaseClient
                    .from("produtos")
                    .update({
                        imagem_url: novaImagemPrincipal
                    })
                    .eq("id", produtoEmEdicao);

            if (erroAtualizacao) throw erroAtualizacao;

            imagemPrincipalEdicao = novaImagemPrincipal;
        }

        // Tentar excluir o arquivo do Storage também
        const marcador = "/storage/v1/object/public/produtos/";
        const posicao = imagem.imagem_url.indexOf(marcador);

        if (posicao !== -1) {
            const caminho = decodeURIComponent(
                imagem.imagem_url.substring(
                    posicao + marcador.length
                )
            );

            const { error: erroStorage } =
                await window.supabaseClient
                    .storage
                    .from("produtos")
                    .remove([caminho]);

            if (erroStorage) {
                console.warn(
                    "Foto removida da galeria, mas não do Storage:",
                    erroStorage.message
                );
            }
        }

        mostrarGaleriaCadastro();

        alert("Foto excluída da galeria!");

    } catch (erro) {
        console.error("Erro ao excluir foto:", erro);
        alert("Não foi possível excluir a foto: " + erro.message);
    }
};

// =====================================
// ENVIAR VÁRIAS FOTOS AO STORAGE
// =====================================

async function enviarFotosProduto(arquivos) {

    const fotosEnviadas = [];

    for (const arquivo of arquivos) {

        const extensao = arquivo.name.split(".").pop()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "") || "jpg";

        const nomeImagem =
            `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensao}`;

        const caminhoImagem = `produtos/${nomeImagem}`;

        const { error } = await window.supabaseClient
            .storage
            .from("produtos")
            .upload(caminhoImagem, arquivo, {
                contentType: arquivo.type,
                upsert: false
            });

        if (error) throw error;

        const { data } = window.supabaseClient
            .storage
            .from("produtos")
            .getPublicUrl(caminhoImagem);

        fotosEnviadas.push(data.publicUrl);
    }

    return fotosEnviadas;
}

// =====================================
// CADASTRAR OU EDITAR PRODUTO
// =====================================

formularioCadastroProduto?.addEventListener("submit", async function(event) {

    event.preventDefault();

    const nome = document.getElementById(
        "cadastro-produto-nome"
    ).value.trim();

    const categoriaId = Number(document.getElementById(
        "cadastro-produto-categoria"
    ).value);

    const preco = Number(document.getElementById(
        "cadastro-produto-preco"
    ).value);

    const descricao = document.getElementById(
    "cadastro-produto-descricao"
).value.trim();

    const tamanhos = obterTamanhosSelecionados();

    if (categoriaAceitaTamanho() && tamanhos.length === 0) {
        alert("Selecione pelo menos um tamanho disponível para esta peça.");
        return;
    }

    const arquivos = Array.from(campoCadastroImagem.files || []);

    if (
        !nome ||
        !Number.isInteger(categoriaId) ||
        categoriaId <= 0 ||
        !Number.isFinite(preco) ||
        preco <= 0 ||
        (!arquivos.length && !produtoEmEdicao)
    ) {
        alert("Preencha todos os campos corretamente e selecione pelo menos uma foto.");
        return;
    }

    const botao = formularioCadastroProduto.querySelector(
        'button[type="submit"]'
    );

    botao.disabled = true;
    botao.textContent = "Salvando produto...";

    try {

        // Enviar fotos selecionadas
        const fotosEnviadas = await enviarFotosProduto(arquivos);

        let produtoId = produtoEmEdicao;

        if (produtoEmEdicao) {

        const dadosAtualizados = {
            nome,
            descricao,
            categoria_id: categoriaId,
            preco,
            tamanhos
        };

            // Preservar foto principal antiga
            if (!imagemPrincipalEdicao && fotosEnviadas.length) {
                dadosAtualizados.imagem_url = fotosEnviadas[0];
            }

            const { error } = await window.supabaseClient
                .from("produtos")
                .update(dadosAtualizados)
                .eq("id", produtoEmEdicao);

            if (error) throw error;

        } else {

const { data, error } = await window.supabaseClient
    .from("produtos")
.insert({
    nome,
    descricao,
    categoria_id: categoriaId,
    preco,
    tamanhos,
    imagem_url: fotosEnviadas[0] || null,
    estoque: 0,
    ativo: true
})
.select("id")
.single();


            if (error) throw error;

            produtoId = data.id;
        }

        // Salvar todas as fotos na tabela imagens_produtos
        if (fotosEnviadas.length) {

            const inicioOrdem = imagensAtuaisEdicao.length;

            const registros = fotosEnviadas.map((url, indice) => ({
                produto_id: produtoId,
                imagem_url: url,
                ordem: inicioOrdem + indice
            }));

            const { error } = await window.supabaseClient
                .from("imagens_produtos")
                .insert(registros);

            if (error) throw error;
        }

        alert(
            produtoEmEdicao
                ? "Produto atualizado com sucesso! 💗"
                : "Produto cadastrado com sucesso! 💗"
        );

        formularioCadastroProduto.reset();
        atualizarCampoTamanhos();
        preencherTamanhosSelecionados([]);

        urlsPreviewCadastro.forEach(url => URL.revokeObjectURL(url));
        urlsPreviewCadastro = [];

        previewCadastroImagem.innerHTML = "";

        produtoEmEdicao = null;
        imagemPrincipalEdicao = null;
        imagensAtuaisEdicao = [];

        botao.textContent = "Cadastrar produto";

        await carregarEstoque();
        await carregarProdutosRetirada();
        await carregarProdutosEntrada();
        await carregarHistorico();

    } catch (erro) {

        console.error("Erro ao salvar produto:", erro);

        alert("Não foi possível salvar o produto: " + erro.message);

    } finally {

        botao.disabled = false;

        if (produtoEmEdicao) {
            botao.textContent = "Salvar alterações";
        } else {
            botao.textContent = "Cadastrar produto";
        }
    }
});

// =====================================
// CARREGAR CATEGORIAS DO SUPABASE
// =====================================

async function carregarCategorias() {
    const seletor = document.getElementById(
        "cadastro-produto-categoria"
    );

    if (!seletor) return;

    seletor.innerHTML =
        '<option value="">Carregando categorias...</option>';

    try {
        const { data, error } = await window.supabaseClient
            .from("categorias")
            .select("id, nome")
            .eq("ativo", true)
            .order("nome");

        if (error) throw error;

        seletor.innerHTML =
            '<option value="">Selecione uma categoria</option>';

        data.forEach(categoria => {
            const opcao = document.createElement("option");
            opcao.value = categoria.id;
            opcao.textContent = categoria.nome;
            seletor.appendChild(opcao);
        });

    } catch (erro) {
        console.error("Erro ao carregar categorias:", erro);

        seletor.innerHTML =
            '<option value="">Erro ao carregar categorias</option>';

        alert("Não foi possível carregar as categorias.");
    }
}

// Carregar categorias ao abrir o painel
carregarCategorias();



