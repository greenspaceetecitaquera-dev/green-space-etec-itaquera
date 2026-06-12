// ==========================================================
// 1. IMPORTAÇÕES E CONFIGURAÇÃO DO FIREBASE
// ==========================================================
import { auth, db } from "./config/firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { ref, set, onValue, remove, get, push } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

//Importação do sistema de notificações
import { showToast } from "./components/toast.js";

// declaração do carrinho:
let carrinho = JSON.parse(localStorage.getItem('carrinho')) || [];

// Cache em memória dos produtos carregados do Firebase (usado pelo autocomplete)
let produtosCache = [];

// ==========================================================
// 2. SISTEMA DE LOGIN (UNIFICADO) Úsuario normal e ADMIN
// ==========================================================

const btnLoginAuth = document.getElementById('btn-login-auth');
const userInfo = document.getElementById('user-info');
const userNameSpan = document.getElementById('user-name');
const btnLogout = document.getElementById('btn-logout');


if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        signOut(auth).then(() => {
            // 1. Mostra a mensagem primeiro
            showToast("Você saiu da conta com sucesso! 🌿", "info");

            // 2. Aguarda 1.5 segundos (tempo suficiente para o usuário ler)
            // antes de recarregar a página
            setTimeout(() => {
                window.location.reload();
            }, 1500); 
        }).catch((error) => {
            showToast("Erro ao sair: " + error.message, "error");
        });
    });
}

onAuthStateChanged(auth, async (user) => {
    const dashboardLink = document.getElementById("dashboard-link");
    const pedidosLink = document.getElementById("pedidos-link");
    const adminLink = document.getElementById("admin-link");

    if (user) {
        // UI de login
        if (btnLoginAuth) btnLoginAuth.style.display = 'none';
        if (userInfo) userInfo.style.display = 'flex';
        if (userNameSpan) {
            userNameSpan.replaceChildren();
            const link = document.createElement('a');
            link.href = "perfil.html";
            link.style.color = "inherit";
            link.style.textDecoration = "none";
            link.title = "Acessar Meu Perfil";
            link.textContent = `Olá, ${user.displayName || user.email.split('@')[0]}`;
            userNameSpan.appendChild(link);
        }

        // Links do nav
        if (dashboardLink) dashboardLink.style.display = 'block';
        if (pedidosLink) pedidosLink.style.display = 'block';
        
        // Verifica se é admin no banco de dados para mostrar o link
        if (adminLink) {
            try {
                const userSnapshot = await get(ref(db, `usuarios/${user.uid}`));
                if (userSnapshot.exists() && userSnapshot.val().isAdmin === true) {
                    adminLink.style.display = 'block';
                } else {
                    adminLink.style.display = 'none';
                }
            } catch (error) {
                console.error("Erro ao verificar permissão de admin", error);
                adminLink.style.display = 'none';
            }
        }

        // Carrega carrinho do Firebase uma vez
        const carrinhoRef = ref(db, 'carrinhos/' + user.uid);
        get(carrinhoRef).then((snapshot) => {
            if (snapshot.exists()) {
                const dados = snapshot.val();
                carrinho = Array.isArray(dados) ? dados : Object.values(dados);
                renderizarCarrinho();
            }
        });

    } else {
        // UI de logout
        if (btnLoginAuth) btnLoginAuth.style.display = 'block';
        if (userInfo) userInfo.style.display = 'none';
        if (dashboardLink) dashboardLink.style.display = 'none';
        if (pedidosLink) pedidosLink.style.display = 'none';
        if (adminLink) adminLink.style.display = 'none';
    }
});
// ==========================================================
// 3. CARROSSEL E FILTROS
// ==========================================================
let slides = document.querySelectorAll('.slide');
let currentSlide = 0;
if (slides.length > 0) {
    setInterval(() => {
        slides[currentSlide].classList.remove('active');
        currentSlide = (currentSlide + 1) % slides.length;
        slides[currentSlide].classList.add('active');
    }, 5000);
}


// ==========================================================
// 4. CONTROLE DO CARRINHO (LÓGICA PRINCIPAL)
// ==========================================================
// movi para o começo da pagina porque a seção 2 ja tenta usar o carrinho
// e essa é a declaração dele:
// let carrinho = JSON.parse(localStorage.getItem('carrinho')) || [];

window.toggleCart = function() {
    const cart = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('cart-overlay');
    if (cart && overlay) {
        cart.classList.toggle('open');
        if (cart.classList.contains('open')) {
            overlay.style.display = 'block';
            setTimeout(() => overlay.classList.add('open'), 10);
        } else {
            overlay.classList.remove('open');
            setTimeout(() => overlay.style.display = 'none', 400);
        }
    }
};

window.adicionarAoCarrinho = function(nome, preco, imagem) {
    const produto = {
        nome: nome,
        preco: preco, // Sem precisar de parseFloat ou replace
        imagem: imagem,
        id: crypto.randomUUID()
    };
    carrinho.push(produto);
    atualizarTudo();
    if (!document.getElementById('cart-sidebar').classList.contains('open')) window.toggleCart();
};

window.removerDoCarrinho = function(index) {
    carrinho.splice(index, 1);
    atualizarTudo();
};

window.limparCarrinho = function() {
    if (carrinho.length === 0) return;

    if (confirm("Deseja limpar todo o carrinho?")) {
        carrinho = [];

        const user = auth.currentUser;
        if (user) {
            remove(ref(db, 'carrinhos/' + user.uid)); //  limpa no Firebase
        }

        atualizarTudo();
    }
};

function atualizarTudo() {
    localStorage.setItem('carrinho', JSON.stringify(carrinho));
    renderizarCarrinho();

    const user = auth.currentUser;
    if (user) {
        salvarCarrinhoFirebase(user.uid); //  salva no Firebase
    }
}
function renderizarCarrinho() {
    const container = document.getElementById('cart-items');
    const totalEl = document.getElementById('total-price');
    if (!container || !totalEl) return;
    

   const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl) {
        cartCountEl.textContent = carrinho.length;
        
        // Se o carrinho estiver vazio, mostra 0 ou esconde
        if (carrinho.length === 0) {
            cartCountEl.style.display = "none";
        } else {
            cartCountEl.style.display = "flex";
        }
    }

    container.replaceChildren();
    
    if (carrinho.length === 0) {
        const pEmpty = document.createElement('p');
        pEmpty.className = 'empty-msg';
        pEmpty.textContent = 'Seu carrinho está vazio.';
        container.appendChild(pEmpty);
    }
    
    let total = 0;

    carrinho.forEach((item, index) => {
        total += item.preco;
        
        const itemDiv = document.createElement('div');
        itemDiv.className = 'cart-item';
        
        const img = document.createElement('img');
        img.src = item.imagem;
        img.style.width = '50px';
        img.style.height = '50px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '5px';
        
        const infoDiv = document.createElement('div');
        infoDiv.className = 'cart-item-info';
        
        const title = document.createElement('h4');
        title.textContent = item.nome;
        
        const price = document.createElement('span');
        price.textContent = `R$ ${item.preco.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
        
        infoDiv.appendChild(title);
        infoDiv.appendChild(price);
        
        const btnRemove = document.createElement('button');
        btnRemove.className = 'btn-remove';
        btnRemove.textContent = '✕';
        btnRemove.onclick = () => window.removerDoCarrinho(index);
        
        itemDiv.appendChild(img);
        itemDiv.appendChild(infoDiv);
        itemDiv.appendChild(btnRemove);
        
        container.appendChild(itemDiv);
    });
    totalEl.textContent = `R$ ${total.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
}

// CARRINHO FIREBASE
function salvarCarrinhoFirebase(userId) {
    set(ref(db, 'carrinhos/' + userId), carrinho);
}

// ==========================================================
// 5. INICIALIZAÇÃO DE EVENTOS
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    renderizarCarrinho(); 

    const btnClose = document.querySelector('.close-cart');
    if (btnClose) btnClose.onclick = () => window.toggleCart();

    const btnClear = document.getElementById('btn-clear-cart');
    if (btnClear) btnClear.onclick = () => window.limparCarrinho();

    const btnFinalizar = document.querySelector('.btn-checkout');
    if (btnFinalizar) {
        btnFinalizar.onclick = () => {
            if (carrinho.length === 0) return showToast("Carrinho Vazio!", "error");
            window.location.href = 'pages/checkout.html';
        };
    }

    // ==========================================================
    // 12. EQUIPE - CARDS ANIMADOS (Movido para cá para garantir que o DOM esteja pronto)
    // ==========================================================
    const equipeCards = document.querySelectorAll('.equipe-card');
    const dotsContainer = document.getElementById('equipe-dots');

    if (equipeCards.length > 0 && dotsContainer) {
        let atual = 0;
        let intervalo;

        // Limpa dots existentes (caso script rode mais de uma vez)
        dotsContainer.replaceChildren();

        // Cria dots
        equipeCards.forEach((_, i) => {
            const dot = document.createElement('button');
            dot.className = 'equipe-dot' + (i === 0 ? ' ativo' : '');
            dot.setAttribute('aria-label', `Ver membro ${i + 1}`);
            dot.addEventListener('click', () => { irPara(i); resetIntervalo(); });
            dotsContainer.appendChild(dot);
        });

        function irPara(index) {
            equipeCards[atual].classList.remove('ativo');
            dotsContainer.children[atual].classList.remove('ativo');
            atual = index;
            equipeCards[atual].classList.add('ativo');
            dotsContainer.children[atual].classList.add('ativo');
        }

        function proximo() {
            irPara((atual + 1) % equipeCards.length);
        }

        function resetIntervalo() {
            clearInterval(intervalo);
            intervalo = setInterval(proximo, 6000);
        }

        // Ativa o primeiro card e inicia o loop
        equipeCards[0].classList.add('ativo');
        intervalo = setInterval(proximo, 6000);
    }
});



// ==========================================================
// 6. UTILITÁRIOS (SCROLL SPY)
// ==========================================================
window.addEventListener('scroll', () => {
    let current = "";
    document.querySelectorAll('section').forEach(s => {
        if (window.pageYOffset >= s.offsetTop - 200) current = s.id;
    });
    document.querySelectorAll('nav ul li a').forEach(l => {
        l.classList.remove("active");
        if (l.getAttribute("href") === `#${current}`) l.classList.add("active");
    });
});

// ==========================================================
// 7. BARRA DE PESQUISA + AUTOCOMPLETE INTELIGENTE
// ==========================================================

const containerBusca = document.getElementById('container-busca');
const secaoProdutos  = document.getElementById('servicos');

// ── Exibe/oculta a barra de busca conforme o scroll ──────
window.addEventListener('scroll', () => {
    if (!containerBusca || !secaoProdutos) return;
    const posicao = secaoProdutos.getBoundingClientRect().top;
    if (posicao < window.innerHeight / 2) {
        containerBusca.classList.remove('hidden');
    } else {
        containerBusca.classList.add('hidden');
        fecharSugestoes(); // Fecha o dropdown ao esconder a barra
    }
});

// ── Engine de Autocomplete ────────────────────────────────
const inputBusca   = document.getElementById('input-busca');
const listaSugests = document.getElementById('sugestoes-busca');

const MAX_SUGESTOES = 6; // Máximo de itens exibidos

/**
 * Fecha e esvazia o dropdown de sugestões.
 */
function fecharSugestoes() {
    if (!listaSugests) return;
    listaSugests.replaceChildren();
    listaSugests.style.display = 'none';
}

/**
 * Cria um item <li> seguro (sem innerHTML) para uma sugestão de produto.
 * @param {Object} produto  - Objeto do cache com nome, preco, imagem, categoria
 * @param {string} termo    - Termo pesquisado (para highlight futuro)
 * @returns {HTMLLIElement}
 */
function criarItemSugestao(produto, termo) {
    const li = document.createElement('li');
    li.className = 'suggestion-item';

    // Ao clicar na linha inteira → abre o Quick View
    li.addEventListener('click', () => {
        fecharSugestoes();
        inputBusca.value = '';
        window.abrirQuickView(
            produto.nome,
            produto.preco,
            produto.imagem,
            produto.descricao,
            produto.categoria
        );
    });

    // ── Thumbnail ──
    const thumb = document.createElement('img');
    thumb.className  = 'suggestion-thumb';
    thumb.src        = produto.imagem;
    thumb.alt        = produto.nome;
    // Fallback de imagem quebrada
    thumb.onerror = () => { thumb.src = 'assets/IMG/logo-green-space.png'; };

    // ── Infos centrais ──
    const info = document.createElement('div');
    info.className = 'suggestion-info';

    const nome = document.createElement('span');
    nome.className   = 'suggestion-nome';
    nome.textContent = produto.nome;

    const preco = document.createElement('span');
    preco.className   = 'suggestion-preco';
    preco.textContent = `R$ ${produto.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const cat = document.createElement('span');
    cat.className   = 'suggestion-cat';
    cat.textContent = produto.categoria || '';

    info.appendChild(nome);
    info.appendChild(preco);
    info.appendChild(cat);

    // ── Ações rápidas ──
    const actions = document.createElement('div');
    actions.className = 'suggestion-actions';

    const btnVer = document.createElement('button');
    btnVer.className   = 'btn-sugestao btn-sugestao-ver';
    btnVer.textContent = '👁️ Ver';
    btnVer.title       = 'Abrir detalhes';
    // stopPropagation para não disparar o click do <li> também
    btnVer.addEventListener('click', (e) => {
        e.stopPropagation();
        fecharSugestoes();
        inputBusca.value = '';
        window.abrirQuickView(
            produto.nome,
            produto.preco,
            produto.imagem,
            produto.descricao,
            produto.categoria
        );
    });

    const btnAdd = document.createElement('button');
    btnAdd.className   = 'btn-sugestao btn-sugestao-add';
    btnAdd.textContent = '🛒';
    btnAdd.title       = 'Adicionar ao carrinho';
    btnAdd.addEventListener('click', (e) => {
        e.stopPropagation();
        window.adicionarAoCarrinho(produto.nome, produto.preco, produto.imagem);
        fecharSugestoes();
        inputBusca.value = '';
    });

    actions.appendChild(btnVer);
    actions.appendChild(btnAdd);

    li.appendChild(thumb);
    li.appendChild(info);
    li.appendChild(actions);
    return li;
}

/**
 * Renderiza a lista de sugestões para o termo digitado.
 */
function renderizarSugestoes(termo) {
    if (!listaSugests) return;

    const termoLower = termo.trim().toLowerCase();

    // Se o campo estiver vazio, fecha o dropdown
    if (termoLower.length === 0) {
        fecharSugestoes();
        return;
    }

    const resultados = produtosCache.filter(p =>
        p.nome.toLowerCase().includes(termoLower) ||
        (p.categoria && p.categoria.toLowerCase().includes(termoLower))
    ).slice(0, MAX_SUGESTOES);

    listaSugests.replaceChildren(); // Limpa de forma segura

    if (resultados.length === 0) {
        // Estado: nenhum resultado
        const li = document.createElement('li');
        li.className   = 'suggestion-empty';
        li.textContent = `Nenhum produto encontrado para "${termoLower}" 🌿`;
        listaSugests.appendChild(li);
    } else {
        resultados.forEach(produto => {
            listaSugests.appendChild(criarItemSugestao(produto, termoLower));
        });

        // Footer informativo
        const footer = document.createElement('li');
        footer.className   = 'suggestion-footer';
        footer.textContent = resultados.length === MAX_SUGESTOES
            ? `Mostrando os ${MAX_SUGESTOES} primeiros resultados`
            : `${resultados.length} resultado(s) encontrado(s)`;
        listaSugests.appendChild(footer);
    }

    listaSugests.style.display = 'block';
}

if (inputBusca && listaSugests) {
    // Digitar → atualiza sugestões E filtra os cards da vitrine
    inputBusca.addEventListener('input', () => {
        const termo = inputBusca.value;
        renderizarSugestoes(termo);

        // Mantém o filtro visual dos cards da vitrine
        const termoLower = termo.toLowerCase();
        document.querySelectorAll('.product-card').forEach(card => {
            const h3 = card.querySelector('h3');
            const nomeCard = h3 ? h3.textContent.toLowerCase() : '';
            card.style.display = nomeCard.includes(termoLower) ? 'flex' : 'none';
        });
    });

    // Fechar ao pressionar Escape
    inputBusca.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            fecharSugestoes();
            inputBusca.blur();
        }
    });

    // Fechar ao clicar fora da barra de busca
    document.addEventListener('click', (e) => {
        if (!containerBusca.contains(e.target)) {
            fecharSugestoes();
        }
    });
}

// ==========================================================
// 8. Renderizar produtos (VERSÃO SEGURA)
// ==========================================================
const productGrid = document.getElementById('product-grid');

function carregarProdutos() {
    if (!productGrid) return;
    
    get(ref(db, 'produtos-da-loja')).then((snapshot) => {
        productGrid.replaceChildren();
        produtosCache = []; // Limpa o cache antes de repopular

        if (snapshot.exists()) {
            snapshot.forEach((childSnapshot) => {
                const produto = childSnapshot.val();

                // ── Popula o cache para o autocomplete ──
                produtosCache.push({
                    nome:      produto.nome,
                    preco:     produto.preco,
                    imagem:    produto.imagem,
                    descricao: produto.descricao,
                    categoria: produto.categoria
                });
                
                const cardDiv = document.createElement('div');
                cardDiv.className = 'product-card';
                cardDiv.setAttribute('data-category', produto.categoria);
                
                const thumbDiv = document.createElement('div');
                thumbDiv.className = 'product-thumb';
                
                const img = document.createElement('img');
                img.src = produto.imagem;
                img.alt = produto.nome;
                thumbDiv.appendChild(img);
                
                const detailsDiv = document.createElement('div');
                detailsDiv.className = 'product-details';
                
                const title = document.createElement('h3');
                title.textContent = produto.nome;
                
                const desc = document.createElement('p');
                desc.textContent = produto.descricao;
                
                const actionDiv = document.createElement('div');
                actionDiv.className = 'product-price-action';
                
                const price = document.createElement('span');
                price.className = 'price';
                price.textContent = `R$ ${produto.preco.toFixed(2).replace('.', ',')}`;
                
                const buttonsDiv = document.createElement('div');
                buttonsDiv.style.display = 'flex';
                buttonsDiv.style.gap = '8px';
                
                const btnQuickView = document.createElement('button');
                btnQuickView.className = 'btn-quickview-card';
                btnQuickView.onclick = () => window.abrirQuickView(produto.nome, produto.preco, produto.imagem, produto.descricao, produto.categoria);
                btnQuickView.textContent = '👁️ Detalhes';
                
                const btnBuy = document.createElement('button');
                btnBuy.className = 'btn-buy-icon';
                btnBuy.onclick = () => window.adicionarAoCarrinho(produto.nome, produto.preco, produto.imagem);
                btnBuy.textContent = '🛒 Adicionar';
                
                buttonsDiv.appendChild(btnQuickView);
                buttonsDiv.appendChild(btnBuy);
                
                actionDiv.appendChild(price);
                actionDiv.appendChild(buttonsDiv);
                
                detailsDiv.appendChild(title);
                detailsDiv.appendChild(desc);
                detailsDiv.appendChild(actionDiv);
                
                cardDiv.appendChild(thumbDiv);
                cardDiv.appendChild(detailsDiv);
                
                productGrid.appendChild(cardDiv);
            });
        } else {
            const pEmpty = document.createElement('p');
            pEmpty.textContent = "Nenhum produto encontrado. 🌿";
            productGrid.appendChild(pEmpty);
        }
    }).catch((error) => {
        showToast("Erro ao carregar produtos: " + error, "error");
        productGrid.replaceChildren();
        const pError = document.createElement('p');
        pError.textContent = "Erro ao carregar vitrine. Verifique sua conexão.";
        productGrid.appendChild(pError);
    });
}

// Chama a função de carregar assim que o script rodar
carregarProdutos();

// FUNÇÃO PARA O FILTRO CONTINUAR FUNCIONANDO
window.filterProducts = function(categoria) {
    const cards = document.querySelectorAll('.product-card');
    const buttons = document.querySelectorAll('.filter-btn');

    // Ajusta as classes ativas nos botões
    buttons.forEach(btn => {
        btn.classList.remove('active');
        if(btn.innerText.toLowerCase() === categoria.toLowerCase() || (categoria === 'todos' && btn.innerText === 'Todos')) {
            btn.classList.add('active');
        }
    });

    // Filtra os cards
    cards.forEach(card => {
        if (categoria === 'todos' || card.getAttribute('data-category') === categoria) {
            card.style.display = "block";
        } else {
            card.style.display = "none";
        }
    });
};

// ==========================================================
// 10. FORMULÁRIO DE CONTATO - SALVAR NO FIREBASE
// ==========================================================

const formContato = document.querySelector('.modern-form');

if (formContato) {
    formContato.addEventListener('submit', async (e) => {
        e.preventDefault();

        const btnEnviar = formContato.querySelector('button');
        btnEnviar.disabled = true;
        btnEnviar.innerText = "Enviando...";

        const novaMsg = {
            nome: formContato.querySelector('input[type="text"]').value,
            email: formContato.querySelector('input[type="email"]').value,
            assunto: formContato.querySelector('select').value,
            mensagem: formContato.querySelector('textarea').value,
            data: new Date().toLocaleDateString('pt-BR'),
            hora: new Date().toLocaleTimeString('pt-BR'),
            lida: false
        };

        try {
            await push(ref(db, 'mensagens-contato'), novaMsg);
            //alert("Mensagem enviada com sucesso! Em breve entraremos em contato. 🌿");
            showToast("Mensagem enviada com sucesso! Em breve entraremos em contato.", "success");
            formContato.reset();
        } catch (error) {
            //alert("Erro ao enviar mensagem: " + error.message);
            showToast("Erro ao enviar mensagem: " + error.message, "error");
        } finally {
            btnEnviar.disabled = false;
            btnEnviar.innerText = "Enviar Mensagem 🌿";
        }
    });
}

// ==========================================================
// 11. DEPOIMENTOS - LOOP INFINITO
// ==========================================================
document.querySelectorAll('.testimonials-col').forEach(col => {
    const children = Array.from(col.children);
    children.forEach(child => {
        col.appendChild(child.cloneNode(true));
    });
});

// (Seção 12 - carousel de equipe movido para o DOMContentLoaded acima)

// ==========================================================
// 13. MENU HAMBURGUER MOBILE
// ==========================================================
window.toggleMenu = function() {
    const nav = document.querySelector('nav ul');
    const btn = document.getElementById('menu-hamburguer');
    nav.classList.toggle('aberto');
    btn.classList.toggle('aberto');
}

// fecha o menu ao clicar em um link
document.querySelectorAll('nav ul li a').forEach(link => {
    link.addEventListener('click', () => {
        document.querySelector('nav ul').classList.remove('aberto');
        document.getElementById('menu-hamburguer').classList.remove('aberto');
    });
});

// ==========================================================
// 14. BANCO DE DADOS DE CULTIVO E LÓGICA DE QUICK VIEW
// ==========================================================
const CULTIVO_DB = {
    alface: {
        sol: "☀️ Sol Amena (4h/dia)",
        rega: "💧 Regular/Diária",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Jan, Mar, Abr",
        dica: "Prefere climas amenos. Evite sol muito forte nas horas mais quentes para não queimar as folhas."
    },
    cenoura: {
        sol: "☀️ Sol Pleno (6h/dia)",
        rega: "💧 Regular",
        dificuldade: "🌱 Médio",
        epoca: "📅 Jan, Abr",
        dica: "Exige solo profundo, bem fofo e livre de pedrinhas para que a raiz cresça reta e forte."
    },
    tomate: {
        sol: "☀️ Sol Pleno (6h+/dia)",
        rega: "💧 Frequente",
        dificuldade: "🌱 Médio",
        epoca: "📅 Fevereiro",
        dica: "Precisa de muita luz direta e de um tutor ou estaca para apoiar o crescimento dos ramos."
    },
    rabanete: {
        sol: "☀️ Sol Pleno / Parcial",
        rega: "💧 Frequente",
        dificuldade: "🌱 Muito Fácil",
        epoca: "📅 Fevereiro",
        dica: "Uma das culturas mais rápidas! Em 25 a 30 dias já está pronto para colher."
    },
    espinafre: {
        sol: "☀️ Meia-Sombra",
        rega: "💧 Frequente",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Março",
        dica: "Desenvolve-se muito bem em locais mais frescos e com sombra parcial nas horas mais quentes."
    },
    cebolinha: {
        sol: "☀️ Sol Pleno / Parcial",
        rega: "💧 Regular",
        dificuldade: "🌱 Muito Fácil",
        epoca: "📅 Março",
        dica: "Super resistente! Pode colher cortando as folhas externas e ela continuará brotando."
    },
    couve: {
        sol: "☀️ Sol Pleno / Parcial",
        rega: "💧 Regular",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Abril",
        dica: "Gosta de solo rico em matéria orgânica. Remova as folhas inferiores conforme cresce."
    },
    beterraba: {
        sol: "☀️ Sol Parcial",
        rega: "💧 Regular",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Abril",
        dica: "Mantenha a rega uniforme para evitar que a beterraba rache ou fique fibrosa."
    },
    ervilha: {
        sol: "☀️ Sol Parcial",
        rega: "💧 Regular",
        dificuldade: "🌱 Médio",
        epoca: "📅 Maio",
        dica: "Planta trepadeira, coloque galhos ou treliças para ajudá-la a subir."
    },
    agriao: {
        sol: "☀️ Sol Parcial",
        rega: "💧 Abundante",
        dificuldade: "🌱 Médio",
        epoca: "📅 Junho",
        dica: "Ama umidade constante. O solo deve estar sempre muito bem encharcado."
    },
    salsinha: {
        sol: "☀️ Meia-Sombra / Sol",
        rega: "💧 Regular",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Julho",
        dica: "A germinação das sementes é lenta (até 3 semanas). Mantenha a terra úmida até brotar."
    },
    manjericão: {
        sol: "☀️ Sol Pleno (6h+/dia)",
        rega: "💧 Regular (Evite encharcar)",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Ago, Dez",
        dica: "Ama calor e luz direta. Faça a poda das flores para incentivar o crescimento de novas folhas aromáticas."
    },
    pimentão: {
        sol: "☀️ Sol Pleno",
        rega: "💧 Regular",
        dificuldade: "🌱 Médio",
        epoca: "📅 Setembro",
        dica: "Necessita de calor para se desenvolver bem e solo bem drenado."
    },
    abobrinha: {
        sol: "☀️ Sol Pleno",
        rega: "💧 Regular",
        dificuldade: "🌱 Médio",
        epoca: "📅 Outubro",
        dica: "Cresce rapidamente e precisa de vasos grandes (mínimo 15L) devido ao tamanho das folhas."
    },
    hortelã: {
        sol: "☀️ Meia-Sombra / Sol",
        rega: "💧 Frequente",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Outubro",
        dica: "Recomendado plantar em vaso isolado, pois suas raízes são invasivas e dominam o espaço rapidamente."
    },
    melancia: {
        sol: "☀️ Sol Pleno",
        rega: "💧 Frequente",
        dificuldade: "🌱 Difícil",
        epoca: "📅 Novembro",
        dica: "Exige muito espaço, regas regulares e solo fértil com excelente drenagem."
    },
    quiabo: {
        sol: "☀️ Sol Pleno",
        rega: "💧 Regular",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Dezembro",
        dica: "Adapta-se incrivelmente bem ao calor forte do verão e produz por vários meses."
    }
};

function obterInfoCultivo(nomeProduto) {
    const nomeMinusculo = nomeProduto.toLowerCase();
    
    for (const chave in CULTIVO_DB) {
        if (nomeMinusculo.includes(chave)) {
            return CULTIVO_DB[chave];
        }
    }
    
    return {
        sol: "☀️ Luz Indireta / Parcial",
        rega: "💧 Regular (Solo Úmido)",
        dificuldade: "🌱 Fácil",
        epoca: "📅 Ano Inteiro 🌿",
        dica: "Mantenha em local bem iluminado, regue sem encharcar e curta o desenvolvimento do seu refúgio verde!"
    };
}

window.abrirQuickView = function(nome, preco, imagem, descricao, categoria) {
    let overlay = document.getElementById('quickview-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'quickview-overlay';
        overlay.className = 'quickview-overlay';
        
        overlay.onclick = (e) => {
            if (e.target === overlay) window.fecharQuickView();
        };
        
        document.body.appendChild(overlay);
    }
    
    const cultivo = obterInfoCultivo(nome);
    
    overlay.replaceChildren();
    
    const modalDiv = document.createElement('div');
    modalDiv.className = 'quickview-modal';
    
    const btnClose = document.createElement('button');
    btnClose.className = 'quickview-close';
    btnClose.textContent = '✕';
    btnClose.onclick = window.fecharQuickView;
    modalDiv.appendChild(btnClose);
    
    const imgCol = document.createElement('div');
    imgCol.className = 'quickview-img-col';
    const img = document.createElement('img');
    img.src = imagem;
    img.alt = nome;
    imgCol.appendChild(img);
    modalDiv.appendChild(imgCol);
    
    const detailsCol = document.createElement('div');
    detailsCol.className = 'quickview-details-col';
    
    const h2Title = document.createElement('h2');
    h2Title.textContent = nome;
    
    const spanPrice = document.createElement('span');
    spanPrice.className = 'quickview-price';
    spanPrice.textContent = `R$ ${preco.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
    
    const pDesc = document.createElement('p');
    pDesc.textContent = descricao;
    
    const cultivoTitle = document.createElement('div');
    cultivoTitle.className = 'quickview-cultivo-title';
    cultivoTitle.innerHTML = '🌿 Ficha Técnica de Cultivo';
    
    const cultivoGrid = document.createElement('div');
    cultivoGrid.className = 'quickview-cultivo-grid';
    
    const badgeSol = document.createElement('div');
    badgeSol.className = 'quickview-badge';
    badgeSol.innerHTML = `<i class="fa-solid fa-sun"></i> <span>${cultivo.sol}</span>`;
    
    const badgeRega = document.createElement('div');
    badgeRega.className = 'quickview-badge';
    badgeRega.innerHTML = `<i class="fa-solid fa-droplet"></i> <span>${cultivo.rega}</span>`;
    
    const badgeDiff = document.createElement('div');
    badgeDiff.className = 'quickview-badge';
    badgeDiff.innerHTML = `<i class="fa-solid fa-seedling"></i> <span>${cultivo.dificuldade}</span>`;
    
    const badgeEpoca = document.createElement('div');
    badgeEpoca.className = 'quickview-badge';
    badgeEpoca.innerHTML = `<i class="fa-solid fa-calendar-days"></i> <span>${cultivo.epoca}</span>`;
    
    cultivoGrid.appendChild(badgeSol);
    cultivoGrid.appendChild(badgeRega);
    cultivoGrid.appendChild(badgeDiff);
    cultivoGrid.appendChild(badgeEpoca);
    
    const pDica = document.createElement('p');
    pDica.style.fontStyle = 'italic';
    pDica.style.fontSize = '0.85rem';
    pDica.style.color = '#33691e';
    pDica.style.background = '#f1f8e9';
    pDica.style.padding = '10px 15px';
    pDica.style.borderLeft = '3px solid #2e7d32';
    pDica.style.borderRadius = '4px';
    pDica.style.marginTop = '15px';
    pDica.style.marginBottom = '20px';
    pDica.textContent = `Dica de cultivo: ${cultivo.dica}`;
    
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'quickview-actions';
    
    const btnAdd = document.createElement('button');
    btnAdd.className = 'quickview-btn-add';
    btnAdd.textContent = '🛒 Adicionar ao Carrinho';
    btnAdd.onclick = () => {
        window.adicionarAoCarrinho(nome, preco, imagem);
        window.fecharQuickView();
    };
    
    actionsDiv.appendChild(btnAdd);
    
    detailsCol.appendChild(h2Title);
    detailsCol.appendChild(spanPrice);
    detailsCol.appendChild(pDesc);
    detailsCol.appendChild(cultivoTitle);
    detailsCol.appendChild(cultivoGrid);
    detailsCol.appendChild(pDica);
    detailsCol.appendChild(actionsDiv);
    
    modalDiv.appendChild(detailsCol);
    
    overlay.appendChild(modalDiv);
    
    document.body.style.overflow = 'hidden';
    overlay.style.display = 'flex';
    setTimeout(() => {
        overlay.classList.add('open');
    }, 10);
};

window.fecharQuickView = function() {
    const overlay = document.getElementById('quickview-overlay');
    if (overlay) {
        overlay.classList.remove('open');
        document.body.style.overflow = '';
        setTimeout(() => {
            overlay.style.display = 'none';
        }, 300);
    }
};