// chat-suporte.js

document.addEventListener("DOMContentLoaded", () => {

    // 1. Injeta o CSS do Chat na página
    const link = document.createElement('link');
    link.rel  = 'stylesheet';
    // Detecta a profundidade da página para montar o caminho correto até /css/
    const isInsideSubfolder = window.location.pathname.includes('/pages/') ||
                              window.location.pathname.includes('/admin/');
    link.href = isInsideSubfolder ? '../css/chat-suporte.css' : 'css/chat-suporte.css';
    document.head.appendChild(link);

    // 2. Estrutura HTML do Widget
    const chatHTML = `
        <!-- Botão Flutuante -->
        <button id="chat-toggle-btn" class="chat-widget-btn" title="Precisa de Ajuda?">
            <i class="fa-solid fa-message"></i>
            <span class="badge-noti"></span>
        </button>

        <!-- Janela do Chat -->
        <div id="chat-window" class="chat-window">
            <div class="chat-header">
                <div class="chat-header-info">
                    <div class="chat-avatar"><i class="fa-solid fa-leaf"></i></div>
                    <div>
                        <h3>Assistente Green Space</h3>
                        <span>Respostas imediatas</span>
                    </div>
                </div>
                <button id="chat-close-btn" class="chat-close-btn"><i class="fa-solid fa-xmark"></i></button>
            </div>
            
            <div id="chat-messages" class="chat-messages">
                <div class="chat-msg bot">Olá! 🌿 Sou a assistente virtual da Green Space. Como posso te ajudar a cultivar o seu espaço hoje?</div>
            </div>
            
            <div id="chat-typing" class="chat-typing">...</div>

            <div class="chat-suggestions" id="chat-suggestions">
                <button class="chat-suggestion-btn">Como cancelar pedido?</button>
                <button class="chat-suggestion-btn">Têm frete grátis?</button>
                <button class="chat-suggestion-btn">Dicas de como plantar?</button>
                <button class="chat-suggestion-btn">Falar com humano</button>
            </div>

            <div class="chat-input-area">
                <input type="text" id="chat-input" placeholder="Digite sua dúvida..." autocomplete="off">
                <button id="chat-send-btn" class="chat-send-btn"><i class="fa-solid fa-paper-plane"></i></button>
            </div>
        </div>
    `;

    // 3. Adiciona o HTML ao final do Body
    const chatContainer = document.createElement('div');
    const parser = new DOMParser();
    const doc = parser.parseFromString(chatHTML, 'text/html');
    while (doc.body.firstChild) {
        chatContainer.appendChild(doc.body.firstChild);
    }
    document.body.appendChild(chatContainer);

    // 4. Elementos da Interface
    const toggleBtn = document.getElementById('chat-toggle-btn');
    const closeBtn = document.getElementById('chat-close-btn');
    const chatWindow = document.getElementById('chat-window');
    const chatMessages = document.getElementById('chat-messages');
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send-btn');
    const typingIndicator = document.getElementById('chat-typing');
    const suggestionsDiv = document.getElementById('chat-suggestions');

    // 5. Lógica de Abrir/Fechar
    toggleBtn.addEventListener('click', () => {
        chatWindow.classList.add('open');
        toggleBtn.style.transform = 'scale(0)'; // Esconde o botão temporariamente
    });

    closeBtn.addEventListener('click', () => {
        chatWindow.classList.remove('open');
        toggleBtn.style.transform = 'scale(1)'; // Mostra de volta
    });

    // 6. Base de Conhecimento (FAQ Simulado)
    const faqDB = [
        {
            keywords: ["cancelar", "cancelamento", "devolver", "devolucao"],
            resposta: "Para cancelar um pedido, por favor acesse a aba 'Meus Pedidos', clique no pedido desejado e selecione a opção cancelar. Caso já tenha sido enviado, você tem até 7 dias para devolução após a entrega."
        },
        {
            keywords: ["frete", "entrega", "prazo", "envio", "gratis", "grátis"],
            resposta: "O frete é grátis para todo o Brasil em compras acima de R$ 250! Para compras menores, o valor é calculado no carrinho com base no seu CEP. A entrega ocorre de 3 a 10 dias úteis."
        },
        {
            keywords: ["plantar", "cuidar", "rega", "regar", "sol", "dica", "dicas"],
            resposta: "Nós enviamos um manual completo junto com a sua horta! Mas uma dica de ouro é: hortaliças gostam de sol (pelo menos 4h por dia) e terra úmida, mas nunca encharcada. Sempre verifique o solo com o dedo antes de regar. 🪴"
        },
        {
            keywords: ["humano", "atendente", "falar", "contato", "telefone", "whatsapp"],
            resposta: "Você pode falar diretamente com nossa equipe pelo WhatsApp (11) 98765-4321 ou pelo nosso formulário de contato. <br><br> <a href='index.html#contato' style='color: var(--verde-principal); font-weight:bold;'>Ir para Contato</a>",
            hideSuggestions: true // Se pedir humano, podemos ocultar os atalhos
        },
        {
            keywords: ["pagamento", "cartao", "pix", "boleto", "pagar"],
            resposta: "Aceitamos pagamentos via PIX (com 5% de desconto!), Cartão de Crédito em até 12x sem juros e Boleto Bancário."
        }
    ];

    // 7. Lógica de Envio e Resposta
    function addUserMessage(text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'chat-msg user';
        msgDiv.innerText = text;
        chatMessages.appendChild(msgDiv);
        scrollToBottom();
        saveHistory();
    }

    function addBotMessage(html) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'chat-msg bot';
        
        const parser = new DOMParser();
        const parsed = parser.parseFromString(html, 'text/html');
        while (parsed.body.firstChild) {
            msgDiv.appendChild(parsed.body.firstChild);
        }
        
        chatMessages.appendChild(msgDiv);
        scrollToBottom();
        saveHistory();
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function processUserMessage(text) {
        addUserMessage(text);
        chatInput.value = '';
        
        // Exibe "digitando..."
        typingIndicator.style.display = 'block';
        chatMessages.appendChild(typingIndicator); // move pro final
        scrollToBottom();

        setTimeout(() => {
            typingIndicator.style.display = 'none';
            
            const lowerText = text.toLowerCase();
            let foundAnswer = false;

            for (const item of faqDB) {
                if (item.keywords.some(kw => lowerText.includes(kw))) {
                    addBotMessage(item.resposta);
                    foundAnswer = true;
                    if(item.hideSuggestions) suggestionsDiv.style.display = 'none';
                    break;
                }
            }

            if (!foundAnswer) {
                addBotMessage("Desculpe, não entendi muito bem. Você pode tentar perguntar sobre prazos, cancelamentos, dicas de plantio, ou pedir para 'Falar com um humano'.");
            }
        }, 800 + Math.random() * 1000); // Delay simulado entre 0.8s e 1.8s
    }

    // Eventos de envio
    sendBtn.addEventListener('click', () => {
        const text = chatInput.value.trim();
        if (text) processUserMessage(text);
    });

    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const text = chatInput.value.trim();
            if (text) processUserMessage(text);
        }
    });

    // Eventos dos botões de sugestão
    document.querySelectorAll('.chat-suggestion-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            processUserMessage(e.target.innerText);
        });
    });

    // 8. Histórico (SessionStorage)
    function saveHistory() {
        // Ignora a mensagem de "digitando..."
        const messages = Array.from(chatMessages.querySelectorAll('.chat-msg')).map(msg => {
            const isUser = msg.classList.contains('user');
            return {
                type: isUser ? 'user' : 'bot',
                content: isUser ? msg.textContent : msg.innerHTML
            };
        });
        sessionStorage.setItem('chatHistory', JSON.stringify(messages));
    }

    function loadHistory() {
        const historyData = sessionStorage.getItem('chatHistory');
        if (historyData) {
            const messages = JSON.parse(historyData);
            if(messages.length > 1) { // Se tem mais que a mensagem inicial
                chatMessages.replaceChildren(); // Limpa pra não duplicar
                messages.forEach(msg => {
                    const msgDiv = document.createElement('div');
                    msgDiv.className = `chat-msg ${msg.type}`;
                    
                    if (msg.type === 'user') {
                        msgDiv.textContent = msg.content;
                    } else {
                        const parser = new DOMParser();
                        const parsed = parser.parseFromString(msg.content, 'text/html');
                        while (parsed.body.firstChild) {
                            msgDiv.appendChild(parsed.body.firstChild);
                        }
                    }
                    chatMessages.appendChild(msgDiv);
                });
                scrollToBottom();
            }
        }
    }

    // Carrega histórico ao abrir
    loadHistory();

});
