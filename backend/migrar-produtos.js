'use strict';

// Migração local: SQL Server antigo -> Supabase.
// Prévia: node migrar-produtos.js
// Importação: node migrar-produtos.js --confirmar
// A chave sb_secret_ fica SOMENTE em backend/.env. Nunca publique este arquivo com segredos.

require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const API_ANTIGA = process.env.API_ANTIGA || 'http://localhost:3000';
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';
const BUCKET = 'produtos';
const CONFIRMAR = process.argv.includes('--confirmar');

function validarConfiguracao() {
    const faltando = [];
    if (!SUPABASE_URL) faltando.push('SUPABASE_URL');
    if (!SUPABASE_SECRET_KEY) faltando.push('SUPABASE_SECRET_KEY');
    if (faltando.length) {
        throw new Error(`Faltam no backend/.env: ${faltando.join(', ')}`);
    }
    if (!/^https:\/\//i.test(SUPABASE_URL)) {
        throw new Error('SUPABASE_URL precisa começar com https://.');
    }
    if (!SUPABASE_SECRET_KEY.startsWith('sb_secret_') && !SUPABASE_SECRET_KEY.startsWith('eyJ')) {
        throw new Error('SUPABASE_SECRET_KEY não parece ser uma chave Secret sb_secret_ ou uma service_role legada. Confira o .env local sem compartilhar a chave.');
    }
}

async function lerResposta(resposta, contexto) {
    const texto = await resposta.text();
    let dados = null;
    if (texto) {
        try { dados = JSON.parse(texto); } catch { dados = texto; }
    }
    if (!resposta.ok) {
        const detalhe = typeof dados === 'string' ? dados : JSON.stringify(dados);
        throw new Error(`${contexto} — HTTP ${resposta.status}: ${detalhe}`);
    }
    return dados;
}

async function supabase(caminho, opcoes = {}) {
    const resposta = await fetch(`${SUPABASE_URL}${caminho}`, {
        ...opcoes,
        headers: {
            apikey: SUPABASE_SECRET_KEY,
            Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
            ...(opcoes.headers || {})
        }
    });
    return lerResposta(resposta, caminho);
}

function normalizar(texto) {
    return String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLocaleLowerCase('pt-BR');
}

function slug(texto) {
    return normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'produto';
}

function lerImagem(dataUri, nomeProduto) {
    if (!dataUri) return null;
    const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(String(dataUri));
    if (!m) throw new Error(`A imagem de "${nomeProduto}" não está em data:image/...;base64.`);
    const mime = m[1].toLowerCase();
    const extensoes = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif'
    };
    if (!extensoes[mime]) throw new Error(`Formato não permitido em "${nomeProduto}": ${mime}`);
    const buffer = Buffer.from(m[2], 'base64');
    if (!buffer.length) throw new Error(`A imagem de "${nomeProduto}" está vazia.`);
    if (buffer.length > 2 * 1024 * 1024) throw new Error(`A foto de "${nomeProduto}" ultrapassa 2 MB.`);
    return { mime, extensao: extensoes[mime], buffer };
}

async function obterProdutosAntigos() {
    const resposta = await fetch(`${API_ANTIGA}/api/produtos`);
    const dados = await lerResposta(resposta, 'Consulta ao servidor antigo');
    if (!Array.isArray(dados)) throw new Error('A API antiga não retornou uma lista. Deixe node server.js rodando na porta 3000.');
    return dados;
}

async function obterCategorias() {
    const q = new URLSearchParams({ select: 'id,nome,slug' });
    return supabase(`/rest/v1/categorias?${q}`);
}

async function verificarBucket() {
    const buckets = await supabase('/storage/v1/bucket');
    const bucket = Array.isArray(buckets) ? buckets.find(b => b.id === BUCKET || b.name === BUCKET) : null;
    if (!bucket) return { existe: false, publico: false };
    return { existe: true, publico: bucket.public === true };
}

async function localizarProduto(nome, categoriaId) {
    const q = new URLSearchParams({
        select: 'id',
        nome: `eq.${nome}`,
        categoria_id: `eq.${categoriaId}`,
        limit: '1'
    });
    const lista = await supabase(`/rest/v1/produtos?${q}`);
    return Array.isArray(lista) && lista.length ? lista[0] : null;
}

async function gravarProduto(produto, categoriaId) {
    const nome = String(produto.nome || '').trim();
    const preco = Number(produto.preco);
    const estoque = Number(produto.estoque ?? 0);
    if (!nome) throw new Error(`Produto de ID antigo ${produto.id} está sem nome.`);
    if (!Number.isFinite(preco) || preco < 0) throw new Error(`Preço inválido no produto "${nome}".`);
    if (!Number.isInteger(estoque) || estoque < 0) throw new Error(`Estoque inválido no produto "${nome}".`);

    const registro = {
        categoria_id: categoriaId,
        nome,
        descricao: produto.descricao || null,
        preco,
        preco_promocional: produto.preco_promocional == null ? null : Number(produto.preco_promocional),
        imagem_url: null,
        tamanho: produto.tamanho || null,
        cor: produto.cor || null,
        estoque,
        ativo: true,
        destaque: false
    };

    const existente = await localizarProduto(nome, categoriaId);
    if (existente) {
        const q = new URLSearchParams({ id: `eq.${existente.id}` });
        await supabase(`/rest/v1/produtos?${q}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify(registro)
        });
        return { id: existente.id, acao: 'atualizado' };
    }

    const inseridos = await supabase('/rest/v1/produtos?select=id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify(registro)
    });
    if (!Array.isArray(inseridos) || !inseridos[0]?.id) throw new Error(`O Supabase não retornou o ID de "${nome}".`);
    return { id: inseridos[0].id, acao: 'inserido' };
}

async function enviarFoto(produto, imagem) {
    const nomeArquivo = `${produto.id}-${slug(produto.nome)}.${imagem.extensao}`;
    const caminho = `migracao/${nomeArquivo}`;
    const caminhoUrl = caminho.split('/').map(encodeURIComponent).join('/');
    await supabase(`/storage/v1/object/${BUCKET}/${caminhoUrl}`, {
        method: 'POST',
        headers: {
            'Content-Type': imagem.mime,
            'x-upsert': 'true',
            'Cache-Control': '3600'
        },
        body: imagem.buffer
    });
    return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${caminhoUrl}`;
}

async function salvarVinculoFoto(produtoId, imagemUrl, nomeProduto) {
    const q = new URLSearchParams({ select: 'id', produto_id: `eq.${produtoId}`, ordem: 'eq.1', limit: '1' });
    const existentes = await supabase(`/rest/v1/imagens_produtos?${q}`);
    const registro = {
        produto_id: produtoId,
        imagem_url: imagemUrl,
        descricao: `Foto principal de ${nomeProduto}`,
        ordem: 1
    };
    if (Array.isArray(existentes) && existentes[0]?.id) {
        const uq = new URLSearchParams({ id: `eq.${existentes[0].id}` });
        await supabase(`/rest/v1/imagens_produtos?${uq}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify(registro)
        });
    } else {
        await supabase('/rest/v1/imagens_produtos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify(registro)
        });
    }
}

async function main() {
    validarConfiguracao();
    console.log('\nEXPLICITA MODA ÍNTIMA — PRÉVIA DE MIGRAÇÃO\n');

    const [produtos, categorias, bucket] = await Promise.all([
        obterProdutosAntigos(),
        obterCategorias(),
        verificarBucket()
    ]);

    if (!produtos.length) {
        console.log('O servidor antigo não retornou produtos. Nada foi alterado.');
        return;
    }

    const mapa = new Map((categorias || []).map(c => [normalizar(c.nome), c]));
    const plano = produtos.map(p => {
        const categoria = mapa.get(normalizar(p.categoria));
        if (!categoria) throw new Error(`Categoria "${p.categoria}" não encontrada no Supabase para "${p.nome}".`);
        return { produto: p, categoria, imagem: lerImagem(p.imagem, p.nome) };
    });

    console.log('PRODUTOS ENCONTRADOS:');
    for (const item of plano) {
        const p = item.produto;
        const preco = Number(p.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        console.log(`- ${p.nome} | ${item.categoria.nome} | ${preco} | estoque ${Number(p.estoque || 0)} | foto: ${item.imagem ? item.imagem.extensao : 'sem foto'}`);
    }
    console.log(`\nTotal: ${plano.length} produto(s); ${plano.filter(x => x.imagem).length} foto(s).`);
    console.log(`Bucket "${BUCKET}": ${!bucket.existe ? 'NÃO ENCONTRADO' : bucket.publico ? 'encontrado e público' : 'encontrado, mas PRIVADO'}`);

    if (!CONFIRMAR) {
        console.log('\nPRÉVIA: nada foi gravado no Supabase.');
        if (!bucket.existe || !bucket.publico) console.log('Atenção: antes da importação, crie o bucket público "produtos" no Supabase Storage.');
        console.log('Confira os produtos acima. Não use --confirmar até validar a prévia e o bucket.\n');
        return;
    }

    if (!bucket.existe || !bucket.publico) {
        throw new Error(`O bucket público "${BUCKET}" não está pronto. Crie-o no Supabase Storage e execute a prévia novamente.`);
    }

    console.log('\nIniciando importação...\n');
    let inseridos = 0;
    let atualizados = 0;
    let fotos = 0;
    for (const item of plano) {
        const { produto, categoria, imagem } = item;
        const salvo = await gravarProduto(produto, categoria.id);
        if (salvo.acao === 'inserido') inseridos++;
        else atualizados++;

        if (imagem) {
            const url = await enviarFoto(produto, imagem);
            const q = new URLSearchParams({ id: `eq.${salvo.id}` });
            await supabase(`/rest/v1/produtos?${q}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
                body: JSON.stringify({ imagem_url: url })
            });
            await salvarVinculoFoto(salvo.id, url, produto.nome);
            fotos++;
        }
        console.log(`OK: ${produto.nome} (ID Supabase ${salvo.id})`);
    }

    console.log('\nIMPORTAÇÃO CONCLUÍDA');
    console.log(`Produtos inseridos: ${inseridos}`);
    console.log(`Produtos atualizados: ${atualizados}`);
    console.log(`Fotos enviadas: ${fotos}`);
    console.log('Estoques copiados do SQL Server. Nenhuma venda foi registrada.\n');
}

main().catch(erro => {
    console.error('\nERRO NA MIGRAÇÃO:', erro.message || erro);
    process.exitCode = 1;
});