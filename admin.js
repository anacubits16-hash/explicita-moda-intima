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
        const { data: produto, error } = await window.supabaseClient
            .from("produtos")
            .select("id, nome, categoria_id, preco, imagem_url")
            .eq("id", id)
            .single();

        if (error) throw error;

        document.getElementById("cadastro-produto-nome").value =
            produto.nome;

        document.getElementById("cadastro-produto-categoria").value =
            produto.categoria_id;

        document.getElementById("cadastro-produto-preco").value =
            produto.preco;

        document.getElementById("cadastro-preview-imagem").innerHTML =
            produto.imagem_url
                ? `<img src="${produto.imagem_url}" alt="Foto atual do produto"
                    style="width:130px;height:130px;object-fit:cover;border-radius:12px;">`
                : "";

                produtoEmEdicao = produto.id;

document.getElementById("form-cadastro-produto")
    .querySelector('button[type="submit"]')
    .textContent = "Salvar alterações";

        alert("Dados carregados! Agora você pode editar o produto.");

        document.getElementById("form-cadastro-produto")
            .scrollIntoView({ behavior: "smooth", block: "center" });

    } catch (erro) {
        console.error("Erro ao carregar produto:", erro);
        alert("Não foi possível carregar o produto: " + erro.message);
    }
}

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
                <strong>${produto.nome}</strong>

<button
    type="button"
    onclick="excluirProduto('${produto.id}', '${String(produto.nome).replace(/'/g, "\\'")}')"
    class="botao-excluir-produto">
    Excluir
</button>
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

const formularioCadastroProduto = document.getElementById(
    "form-cadastro-produto"
);
let produtoEmEdicao = null;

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



// =====================================
// CADASTRAR PRODUTOS NO SUPABASE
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

    const arquivo = campoCadastroImagem.files[0];

   if (
    !nome ||
    !Number.isInteger(categoriaId) ||
    categoriaId <= 0 ||
    !Number.isFinite(preco) ||
    preco <= 0 ||
    (!arquivo && !produtoEmEdicao)
) {
    alert("Preencha todos os campos corretamente.");
    return;
}
try {
    let imagemUrl = null;

    // Enviar nova imagem somente se uma imagem foi selecionada
    if (arquivo) {
        const extensao = arquivo.name.split(".").pop().toLowerCase();
        const nomeImagem = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensao}`;
        const caminhoImagem = `produtos/${nomeImagem}`;

        const { error: erroUpload } = await window.supabaseClient
            .storage
            .from("produtos")
            .upload(caminhoImagem, arquivo, {
                contentType: arquivo.type,
                upsert: false
            });

        if (erroUpload) throw erroUpload;

        const { data: imagemPublica } = window.supabaseClient
            .storage
            .from("produtos")
            .getPublicUrl(caminhoImagem);

        imagemUrl = imagemPublica.publicUrl;
    }

    if (produtoEmEdicao) {
        // Atualizar produto existente
        const dadosAtualizados = {
            nome: nome,
            categoria_id: categoriaId,
            preco: preco
        };

        if (imagemUrl) {
            dadosAtualizados.imagem_url = imagemUrl;
        }

        const { error } = await window.supabaseClient
            .from("produtos")
            .update(dadosAtualizados)
            .eq("id", produtoEmEdicao);

        if (error) throw error;

        alert("Produto atualizado com sucesso! 💗");

    } else {
        // Cadastrar produto novo
        const { error } = await window.supabaseClient
            .from("produtos")
            .insert({
                nome: nome,
                categoria_id: categoriaId,
                preco: preco,
                imagem_url: imagemUrl,
                estoque: 0,
                ativo: true
            });

        if (error) throw error;

        alert("Produto cadastrado com sucesso no Supabase! 💗");
    }

    formularioCadastroProduto.reset();
    previewCadastroImagem.innerHTML = "";
    produtoEmEdicao = null;

    formularioCadastroProduto.querySelector(
        'button[type="submit"]'
    ).textContent = "Cadastrar produto";

    await carregarEstoque();
    await carregarProdutosRetirada();
    await carregarProdutosEntrada();
    await carregarHistorico();

        if (erroUpload) throw erroUpload;

        // Obter endereço público da imagem
        const { data: imagemPublica } = window.supabaseClient
            .storage
            .from("produtos")
            .getPublicUrl(caminhoImagem);

        // Cadastrar produto na tabela
        const { error: erroCadastro } = await window.supabaseClient
            .from("produtos")
            .insert({
                nome: nome,
                categoria_id: categoriaId,
                preco: preco,
                imagem_url: imagemPublica.publicUrl,
                estoque: 0,
                ativo: true
            });

        if (erroCadastro) throw erroCadastro;

        formularioCadastroProduto.reset();
        previewCadastroImagem.innerHTML = "";

        await carregarEstoque();
        await carregarProdutosRetirada();
        await carregarProdutosEntrada();
        await carregarHistorico();

        alert("Produto cadastrado com sucesso no Supabase! 💗");

    } catch (erro) {
        console.error("Erro ao cadastrar produto:", erro);
        alert("Não foi possível cadastrar o produto: " + erro.message);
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



