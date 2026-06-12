// toast.js - Sistema de notificações reutilizável
export function showToast(mensagem, tipo = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;

    const icone = tipo === 'success' ? '✅' : tipo === 'error' ? '❌' : 'ℹ️';

    toast.replaceChildren();

    const textSpan = document.createElement('span');
    textSpan.textContent = `${icone} ${mensagem}`;

    const closeSpan = document.createElement('span');
    closeSpan.style.marginLeft = '15px';
    closeSpan.style.fontSize = '12px';
    closeSpan.style.opacity = '0.7';
    closeSpan.style.flexShrink = '0';
    closeSpan.textContent = '✕';

    toast.appendChild(textSpan);
    toast.appendChild(closeSpan);

    container.appendChild(toast);

    const autoRemove = setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => toast.remove());
    }, 4000);

    toast.onclick = () => {
        clearTimeout(autoRemove);
        toast.remove();
    };
}