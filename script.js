// BANCO DE DADOS LOCAL
let appData = {
    epis: JSON.parse(localStorage.getItem('br_epis_v3') || '[]'),
    produtos: JSON.parse(localStorage.getItem('br_prods_v3') || '[]'),
    movimentacoes: JSON.parse(localStorage.getItem('br_movs_v3') || '[]'),
    notasFiscais: JSON.parse(localStorage.getItem('br_nf_v3') || '[]'),
    theme: localStorage.getItem('br_theme') || 'light'
};

// INICIALIZAÇÃO
document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.setAttribute('data-theme', appData.theme);
    refreshUI();
    setInterval(() => {
        document.getElementById('live-clock').innerText = new Date().toLocaleString('pt-br');
    }, 1000);
});

// NAVEGAÇÃO E TEMA
function toggleTheme() {
    appData.theme = appData.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', appData.theme);
    localStorage.setItem('br_theme', appData.theme);
}

function showSection(id) {
    document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.getElementById(id).style.display = 'block';
    event.currentTarget.classList.add('active');
    if(id === 'dash-view') refreshCharts();
}

// PERSISTÊNCIA
function sync() {
    localStorage.setItem('br_epis_v3', JSON.stringify(appData.epis));
    localStorage.setItem('br_prods_v3', JSON.stringify(appData.produtos));
    localStorage.setItem('br_movs_v3', JSON.stringify(appData.movimentacoes));
    localStorage.setItem('br_nf_v3', JSON.stringify(appData.notasFiscais));
    refreshUI();
}

// --- LOGICA DE MOVIMENTAÇÃO (AJUSTES PEDIDOS) ---

function toggleMovInput() {
    const isAvulso = document.getElementById('mov-check-tipo').value === 'avulso';
    document.getElementById('mov-prod-id').style.display = isAvulso ? 'none' : 'block';
    document.getElementById('mov-item-avulso').style.display = isAvulso ? 'block' : 'none';
    document.getElementById('tip-descartavel').style.display = 'none';
}

function checkItemType() {
    const pId = document.getElementById('mov-prod-id').value;
    const p = appData.produtos.find(x => x.id == pId);
    if(p && p.tipo === 'Descartável') {
        document.getElementById('tip-descartavel').style.display = 'block';
    } else {
        document.getElementById('tip-descartavel').style.display = 'none';
    }
}

function registrarMovimentacao() {
    const isAvulso = document.getElementById('mov-check-tipo').value === 'avulso';
    const operacao = document.getElementById('mov-operacao').value;
    const qtd = parseFloat(document.getElementById('mov-qtd').value);
    let resp = document.getElementById('mov-resp').value;
    let itemNome = "";
    let prodId = null;

    if(isAvulso) {
        itemNome = document.getElementById('mov-item-avulso').value;
        if(!itemNome || !qtd) return alert("Preencha item e quantidade!");
    } else {
        prodId = document.getElementById('mov-prod-id').value;
        const p = appData.produtos.find(x => x.id == prodId);
        if(!p || !qtd) return alert("Selecione o item e a quantidade!");
        
        // Se for descartável, nome do responsável não é obrigatório
        if(p.tipo !== 'Descartável' && !resp) return alert("Itens permanentes exigem nome do responsável!");
        
        itemNome = p.desc;
        
        // Atualiza saldo se for item do inventário
        if(operacao === 'saida') {
            if(p.qtd < qtd) return alert("Saldo insuficiente no inventário!");
            p.qtd -= qtd;
        } else {
            p.qtd += qtd;
        }
    }

    // Criar registro de movimento
    const novoMov = {
        id: Date.now(),
        data: new Date().toLocaleString(),
        item: itemNome,
        prodId: prodId,
        tipo: operacao,
        qtd: qtd,
        resp: resp || "N/A",
        devolvido: false,
        isAvulso: isAvulso
    };

    appData.movimentacoes.push(novoMov);
    sync();
    
    // Limpar campos
    document.getElementById('mov-qtd').value = "";
    document.getElementById('mov-resp').value = "";
    document.getElementById('mov-item-avulso').value = "";
}

function devolverItem(movId) {
    const mov = appData.movimentacoes.find(m => m.id == movId);
    if(!mov) return;

    // Se for item de inventário, o saldo volta
    if(mov.prodId) {
        const p = appData.produtos.find(x => x.id == mov.prodId);
        if(p) p.qtd += mov.qtd;
    }

    mov.devolvido = true;
    
    // Gera uma nova entrada no histórico para registrar a devolução
    appData.movimentacoes.push({
        id: Date.now(),
        data: new Date().toLocaleString(),
        item: `DEVOLUÇÃO: ${mov.item}`,
        tipo: 'entrada',
        qtd: mov.qtd,
        resp: mov.resp,
        devolvido: true,
        isAvulso: mov.isAvulso
    });

    sync();
}

// --- RENDERIZAÇÃO DAS TABELAS ---

function renderMovimentacoes() {
    const tbody = document.querySelector('#table-movs tbody');
    tbody.innerHTML = '';
    
    appData.movimentacoes.slice().reverse().forEach(m => {
        // Lógica para mostrar botão de devolução
        let acaoHtml = "-";
        if(m.tipo === 'saida' && !m.devolvido) {
            // Só mostra botão se não for avulso e não for descartável (ou se o usuário quiser controlar avulso tbm)
            const p = appData.produtos.find(x => x.id == m.prodId);
            if(!p || p.tipo === 'Permanente' || m.isAvulso) {
                acaoHtml = `<button class="btn-return" onclick="devolverItem(${m.id})">Dar Baixa/Devolver</button>`;
            }
        } else if(m.devolvido) {
            acaoHtml = `<span style="color:var(--success); font-weight:700">🔄 Finalizado</span>`;
        }

        tbody.innerHTML += `
            <tr>
                <td style="font-size:12px">${m.data}</td>
                <td><b>${m.item}</b> ${m.isAvulso ? '<small>(Avulso)</small>' : ''}</td>
                <td style="color:${m.tipo === 'entrada' ? 'var(--success)' : 'var(--danger)'}; font-weight:700">
                    ${m.tipo.toUpperCase()}
                </td>
                <td>${m.qtd}</td>
                <td>${m.resp}</td>
                <td>${acaoHtml}</td>
            </tr>
        `;
    });
}

function renderProdutos() {
    const tbody = document.querySelector('#table-produtos tbody');
    tbody.innerHTML = '';
    appData.produtos.forEach(p => {
        const subtotal = p.qtd * p.valorUnit;
        tbody.innerHTML += `
            <tr>
                <td><strong>${p.desc}</strong></td>
                <td><span class="badge-info" style="background:${p.tipo === 'Permanente' ? 'var(--purple)' : 'var(--text-secondary)'}">${p.tipo}</span></td>
                <td>${p.qtd}</td>
                <td>R$ ${p.valorUnit.toFixed(2)}</td>
                <td>R$ ${subtotal.toFixed(2)}</td>
                <td><button class="btn-text" onclick="deleteProd(${p.id})">🗑️ Deletar</button></td>
            </tr>`;
    });
}

// --- EXCEL E FINANCEIRO ---

function exportarParaExcel() {
    if(appData.notasFiscais.length === 0) return alert("Não há dados na nota fiscal!");
    const ws = XLSX.utils.json_to_sheet(appData.notasFiscais);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Faturamento");
    XLSX.writeFile(wb, (document.getElementById('nf-filename').value || "Export_Brunico") + ".xlsx");
}

function saveProduto() {
    const p = {
        id: Date.now(),
        desc: document.getElementById('inp-prod-desc').value,
        tipo: document.getElementById('inp-prod-tipo').value,
        valorUnit: parseFloat(document.getElementById('inp-prod-val').value) || 0,
        qtd: parseFloat(document.getElementById('inp-prod-qtd').value) || 0
    };
    if(!p.desc) return;
    appData.produtos.push(p);
    sync();
    closeModal('modal-prod');
}

// --- REFRESH GERAL ---
function refreshUI() {
    renderProdutos();
    renderMovimentacoes();
    renderEPIs();
    renderNF();

    // Atualiza Selects
    const selMov = document.getElementById('mov-prod-id');
    selMov.innerHTML = '<option value="">-- Selecione o Item do Estoque --</option>';
    appData.produtos.forEach(p => selMov.innerHTML += `<option value="${p.id}">${p.desc} (Saldo: ${p.qtd})</option>`);

    // Dash Cards
    const fin = appData.produtos.reduce((acc, p) => acc + (p.qtd * p.valorUnit), 0);
    document.getElementById('total-financeiro').innerText = `R$ ${fin.toLocaleString('pt-br')}`;
    document.getElementById('count-epi-total').innerText = appData.epis.length;
    document.getElementById('count-prod-total').innerText = appData.produtos.length;
    
    refreshCharts();
}

// Restante das funções de suporte (EPI, Modal, NF) seguem o padrão anterior
function openModal(id) { document.getElementById(id).style.display = 'block'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }
function saveEPI() {
    const epi = { id: Date.now(), desc: document.getElementById('inp-epi-desc').value, ca: document.getElementById('inp-epi-ca').value, val: document.getElementById('inp-epi-val').value };
    appData.epis.push(epi); sync(); closeModal('modal-epi');
}
function renderEPIs() {
    const tbody = document.querySelector('#table-epis tbody'); tbody.innerHTML = '';
    appData.epis.forEach(e => {
        const isV = new Date(e.val) < new Date();
        tbody.innerHTML += `<tr><td>${e.desc}</td><td>${e.ca}</td><td>${e.val}</td><td style="color:${isV?'red':'green'}">${isV?'VENCIDO':'OK'}</td><td><button onclick="deleteEpi(${e.id})">🗑️</button></td></tr>`;
    });
}
function deleteProd(id) { appData.produtos = appData.produtos.filter(p => p.id != id); sync(); }
function deleteEpi(id) { appData.epis = appData.epis.filter(e => e.id != id); sync(); }
function addNFItem() {
    appData.notasFiscais.push({ desc: document.getElementById('nf-desc').value, qtd: parseFloat(document.getElementById('nf-un-qtd').value), val: parseFloat(document.getElementById('nf-un-val').value) });
    sync();
}
function renderNF() {
    const tbody = document.querySelector('#table-nf tbody'); tbody.innerHTML = '';
    appData.notasFiscais.forEach((n, i) => {
        tbody.innerHTML += `<tr><td>${n.desc}</td><td>${n.qtd}</td><td>R$ ${n.val}</td><td>R$ ${n.qtd*n.val}</td><td><button onclick="delNF(${i})">❌</button></td></tr>`;
    });
}
function delNF(i) { appData.notasFiscais.splice(i, 1); sync(); }
function limparNF() { appData.notasFiscais = []; sync(); }

let epiChart, estChart;
function refreshCharts() {
    const ctxEpi = document.getElementById('chartEpi').getContext('2d');
    if(epiChart) epiChart.destroy();
    epiChart = new Chart(ctxEpi, { type: 'doughnut', data: { labels: ['Vencidos', 'Ok'], datasets: [{ data: [appData.epis.filter(e => new Date(e.val) < new Date()).length, appData.epis.length], backgroundColor: ['#ef4444', '#22c55e'] }] }, options: { maintainAspectRatio: false } });

    const ctxEst = document.getElementById('chartEstoque').getContext('2d');
    if(estChart) estChart.destroy();
    estChart = new Chart(ctxEst, { type: 'bar', data: { labels: appData.produtos.map(p => p.desc), datasets: [{ label: 'Qtd', data: appData.produtos.map(p => p.qtd), backgroundColor: '#3b82f6' }] }, options: { indexAxis: 'y', maintainAspectRatio: false } });
}