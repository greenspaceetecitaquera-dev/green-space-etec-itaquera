import { auth, db } from "../js/config/firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { ref, get, push, remove, onValue, set } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

// Importação sistema de notificações
import { showToast } from "../js/components/toast.js";

// Elementos da Interface
const formProduto = document.getElementById('form-add-produto');
const listaProdutos = document.getElementById("lista-produtos");
const btnLoginAuth = document.getElementById('btn-login-auth');
const userInfo = document.getElementById('user-info');
const userNameSpan = document.getElementById('user-name');
const btnLogout = document.getElementById('btn-logout');

// ==========================================================
// 1. GESTÃO DE ESTADO E PROTEÇÃO (AUTH)
// ==========================================================
onAuthStateChanged(auth, async (user) => {
    if (user) {
        // 1.1 Verificar se é Admin no Banco de Dados
        try {
            const snapshot = await get(ref(db, `usuarios/${user.uid}`));
            if (snapshot.exists() && snapshot.val().isAdmin === true) {
                // Usuário é Admin: Ajustar UI e carregar dados
                if (btnLoginAuth) btnLoginAuth.style.display = 'none';
                if (userInfo) userInfo.style.display = 'flex';
                if (userNameSpan) {
                    userNameSpan.replaceChildren();
                    const link = document.createElement('a');
                    link.href = "../pages/perfil.html";
                    link.style.color = "inherit";
                    link.style.textDecoration = "none";
                    link.title = "Acessar Meu Perfil";
                    link.textContent = `Olá, ${user.displayName || user.email.split('@')[0]}`;
                    userNameSpan.appendChild(link);
                }
                
                carregarProdutos(); // Só carrega produtos se for admin confirmado
                carregarMensagens();
            } else {
                // Não é admin: Expulsar para o index
                //alert("Acesso negado. Apenas administradores.");
                showToast("Acesso negado. Apenas administradores", "error");
                window.location.href = "../index.html";
            }
        } catch (error) {
            console.error("Erro ao verificar permissões:", error);
        }
    } else {
        // Não está logado: Expulsar para login
        window.location.href = "../pages/cadastro.html";
    }
});

// Logout
if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        signOut(auth).then(() => window.location.href = '../index.html');
    });
}

// ==========================================================
// 2. RENDERIZAÇÃO DE PRODUTOS
// ==========================================================
function carregarProdutos() {
    const produtosRef = ref(db, 'produtos-da-loja');

    onValue(produtosRef, (snapshot) => {
        if (!listaProdutos) return;
        listaProdutos.replaceChildren();

        if (!snapshot.exists()) {
            const pEmpty = document.createElement('p');
            pEmpty.style.textAlign = 'center';
            pEmpty.textContent = 'Nenhum produto cadastrado. 🌿';
            listaProdutos.appendChild(pEmpty);
            return;
        }

        snapshot.forEach((child) => {
            const produto = child.val();
            const id = child.key;
            const precoNumerico = Number(produto.preco) || 0;

            const cardDiv = document.createElement('div');
            cardDiv.className = 'produto-card-admin';

            const img = document.createElement('img');
            img.src = produto.imagem;
            img.alt = produto.nome;

            const bodyDiv = document.createElement('div');
            bodyDiv.className = 'produto-card-body';

            const title = document.createElement('h4');
            title.textContent = produto.nome;

            const desc = document.createElement('p');
            desc.textContent = produto.descricao;

            const footerDiv = document.createElement('div');
            footerDiv.className = 'produto-card-footer';

            const price = document.createElement('span');
            price.className = 'preco';
            price.textContent = `R$ ${precoNumerico.toFixed(2).replace('.', ',')}`;

            const actionsDiv = document.createElement('div');
            actionsDiv.style.display = 'flex';
            actionsDiv.style.gap = '8px';

            const btnEdit = document.createElement('button');
            btnEdit.className = 'btn-editar-card';
            btnEdit.textContent = '✏️ Editar';
            btnEdit.onclick = () => window.abrirEdicao(id, produto.nome, precoNumerico, produto.descricao, produto.categoria);

            const btnDelete = document.createElement('button');
            btnDelete.className = 'btn-excluir-card';
            btnDelete.textContent = '🗑️ Excluir';
            btnDelete.onclick = () => window.excluirProduto(id);

            actionsDiv.appendChild(btnEdit);
            actionsDiv.appendChild(btnDelete);

            footerDiv.appendChild(price);
            footerDiv.appendChild(actionsDiv);

            bodyDiv.appendChild(title);
            bodyDiv.appendChild(desc);
            bodyDiv.appendChild(footerDiv);

            cardDiv.appendChild(img);
            cardDiv.appendChild(bodyDiv);

            listaProdutos.appendChild(cardDiv);
        });
    });
}

// ==========================================================
// 3. CADASTRO DE PRODUTO
// ==========================================================
if (formProduto) {
    formProduto.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = formProduto.querySelector('button');
        const arquivo = document.getElementById('prod-imagem').files[0];

        if (!arquivo) return showToast("Selecione uma imagem !!", "error");

        btn.disabled = true;
        btn.innerText = "Processando...";

        try {
            // 1. Enviar imagem para o Cloudinary
            const formData = new FormData();
            formData.append('file', arquivo);
            formData.append('upload_preset', 'ml_default');

            const resCloudinary = await fetch('https://api.cloudinary.com/v1_1/doju93ial/image/upload', {
                method: 'POST',
                body: formData
            });

            if (!resCloudinary.ok) {
                const errData = await resCloudinary.json();
                throw new Error(errData.error?.message || "Erro no upload para o Cloudinary");
            }

            const dataCloudinary = await resCloudinary.json();
            const urlImagem = dataCloudinary.secure_url;

            // 2. Salvar no Firebase Database
            const novoProduto = {
                nome: document.getElementById('prod-nome').value,
                preco: parseFloat(document.getElementById('prod-preco').value),
                categoria: document.getElementById('prod-categoria').value,
                descricao: document.getElementById('prod-descricao').value,
                imagem: urlImagem, // URL do Cloudinary salva aqui!
                data: new Date().toLocaleDateString('pt-BR')
            };

            await push(ref(db, 'produtos-da-loja'), novoProduto);
            showToast("Cadastrado com sucesso! 🌿", "success");
            formProduto.reset();
        } catch (err) {
            console.error(err);
            showToast("Erro: " + err.message, "error");
        } finally {
            btn.disabled = false;
            btn.innerText = "Cadastrar Produto";
        }
    });
}

// ==========================================================
// 4. FUNÇÕES GLOBAIS (WINDOW)
// ==========================================================
window.excluirProduto = function(id) {
    if (confirm("Excluir este produto?")) {
        remove(ref(db, `produtos-da-loja/${id}`));
    }
};

window.abrirEdicao = function(id, nome, preco, descricao, categoria) {
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-nome').value = nome;
    document.getElementById('edit-preco').value = preco;
    document.getElementById('edit-descricao').value = descricao;
    document.getElementById('edit-categoria').value = categoria;
    
    document.getElementById('edit-panel').classList.add('aberto');
    document.getElementById('edit-overlay').classList.add('aberto');
};

window.fecharEdicao = function() {
    document.getElementById('edit-panel').classList.remove('aberto');
    document.getElementById('edit-overlay').classList.remove('aberto');
    document.body.style.overflow = '';
};

// ==========================================================
// 5. SALVAR ALTERAÇÕES DA EDIÇÃO
// ==========================================================
window.salvarEdicao = async function() {
    const btn = document.querySelector('.edit-btn-salvar');
    const id = document.getElementById('edit-id').value;
    
    // Pegar os novos valores dos campos
    const nome = document.getElementById('edit-nome').value;
    const preco = parseFloat(document.getElementById('edit-preco').value);
    const descricao = document.getElementById('edit-descricao').value;
    const categoria = document.getElementById('edit-categoria').value;
    const arquivo = document.getElementById('edit-imagem').files[0];

    if (!id) return showToast("Erro ID do produto não encontrado", "error");

    btn.disabled = true;
    btn.innerText = 'Salvando...';

    try {
        let urlImagem;

        if (arquivo) {
            // Caso 1: O usuário selecionou uma NOVA imagem
            const formData = new FormData();
            formData.append('file', arquivo);
            formData.append('upload_preset', 'ml_default');

            const resCloudinary = await fetch('https://api.cloudinary.com/v1_1/doju93ial/image/upload', {
                method: 'POST',
                body: formData
            });

            if (!resCloudinary.ok) {
                const errData = await resCloudinary.json();
                throw new Error(errData.error?.message || "Erro no upload da imagem");
            }

            const dataCloudinary = await resCloudinary.json();
            urlImagem = dataCloudinary.secure_url;
        } else {
            // Caso 2: O usuário NÃO trocou a imagem (mantém a atual)
            const snapshot = await get(ref(db, `produtos-da-loja/${id}`));
            urlImagem = snapshot.val().imagem;
        }

        await set(ref(db, `produtos-da-loja/${id}`), {
            nome,
            preco,
            descricao,
            categoria,
            imagem: urlImagem,
            data: new Date().toLocaleDateString('pt-BR')
        });
        
        finalizarEdicao(btn);
    } catch (error) {
        showToast("Erro ao Salvar: " + error.message, "error");
        btn.disabled = false;
        btn.innerText = 'Salvar Alterações 🌿';
    }
};

// Função auxiliar para fechar o painel e resetar o botão
function finalizarEdicao(btn) {
    // alert('Produto atualizado com sucesso! 🌿');
    showToast("Produto atualizado com sucesso!", "success");
    window.fecharEdicao(); // Chama a função global de fechar
    btn.disabled = false;
    btn.innerText = 'Salvar Alterações 🌿';
}

// ==========================================================
// 6. MENSAGENS DE CONTATO
// ==========================================================
let todasMensagens = {};
let filtroAtual = 'todas';

function carregarMensagens() {
    const msgRef = ref(db, 'mensagens-contato');

    onValue(msgRef, (snapshot) => {
        const lista = document.getElementById('lista-mensagens');
        if (!lista) return;

        lista.replaceChildren();

        if (!snapshot.exists()) {
            const pEmpty = document.createElement('p');
            pEmpty.className = 'msg-vazia';
            pEmpty.textContent = 'Nenhuma mensagem ainda. 📭';
            lista.appendChild(pEmpty);
            return;
        }

        todasMensagens = snapshot.val();
        renderizarMensagens();
    });
}

function renderizarMensagens() {
    const lista = document.getElementById('lista-mensagens');
    if (!lista) return;

    lista.replaceChildren();
    const ids = Object.keys(todasMensagens).reverse();
    let count = 0;

    ids.forEach(id => {
        const msg = todasMensagens[id];

        if (filtroAtual === 'nao-lidas' && msg.lida) return;
        if (filtroAtual === 'lidas' && !msg.lida) return;

        count++;
        
        const cardDiv = document.createElement('div');
        cardDiv.className = `msg-card ${msg.lida ? '' : 'nao-lida'}`;
        cardDiv.id = `msg-${id}`;

        const headerDiv = document.createElement('div');
        headerDiv.className = 'msg-header';

        const esquerdaDiv = document.createElement('div');
        esquerdaDiv.className = 'msg-header-esquerda';

        const h4Nome = document.createElement('h4');
        h4Nome.textContent = msg.nome;

        const spanEmail = document.createElement('span');
        spanEmail.textContent = msg.email;

        esquerdaDiv.appendChild(h4Nome);
        esquerdaDiv.appendChild(spanEmail);

        const spanAssunto = document.createElement('span');
        spanAssunto.className = 'msg-assunto';
        spanAssunto.textContent = msg.assunto;

        headerDiv.appendChild(esquerdaDiv);
        headerDiv.appendChild(spanAssunto);

        const textoDiv = document.createElement('div');
        textoDiv.className = 'msg-texto';
        textoDiv.textContent = msg.mensagem;

        const footerDiv = document.createElement('div');
        footerDiv.className = 'msg-footer';

        const dataSpan = document.createElement('span');
        dataSpan.className = 'msg-data';
        dataSpan.textContent = `📅 ${msg.data} às ${msg.hora}`;

        const acoesDiv = document.createElement('div');
        acoesDiv.className = 'msg-acoes';

        if (!msg.lida) {
            const btnLida = document.createElement('button');
            btnLida.className = 'btn-msg-lida';
            btnLida.textContent = '✓ Marcar como lida';
            btnLida.onclick = () => window.marcarLida(id);
            acoesDiv.appendChild(btnLida);
        } else {
            const spanLida = document.createElement('span');
            spanLida.style.fontSize = '0.8rem';
            spanLida.style.color = '#aaa';
            spanLida.textContent = '✓ Lida';
            acoesDiv.appendChild(spanLida);
        }

        const btnExcluir = document.createElement('button');
        btnExcluir.className = 'btn-msg-excluir';
        btnExcluir.textContent = '🗑️ Excluir';
        btnExcluir.onclick = () => window.excluirMensagem(id);
        acoesDiv.appendChild(btnExcluir);

        footerDiv.appendChild(dataSpan);
        footerDiv.appendChild(acoesDiv);

        cardDiv.appendChild(headerDiv);
        cardDiv.appendChild(textoDiv);
        cardDiv.appendChild(footerDiv);

        lista.appendChild(cardDiv);
    });

    if (count === 0) {
        const pEmpty = document.createElement('p');
        pEmpty.className = 'msg-vazia';
        pEmpty.textContent = 'Nenhuma mensagem nesta categoria. 📭';
        lista.appendChild(pEmpty);
    }
}

window.filtrarMensagens = function(filtro) {
    filtroAtual = filtro;

    document.querySelectorAll('.msg-filtro-btn').forEach(btn => {
        btn.classList.remove('ativo');
    });
    event.target.classList.add('ativo');

    renderizarMensagens();
};

window.marcarLida = async function(id) {
    await set(ref(db, `mensagens-contato/${id}/lida`), true);
};

window.excluirMensagem = function(id) {
    if (confirm("Excluir esta mensagem?")) {
        remove(ref(db, `mensagens-contato/${id}`));
    }
};