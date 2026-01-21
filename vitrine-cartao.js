import { db } from './config.js';
import { doc, getDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const params = new URLSearchParams(window.location.search);
const lojistaId = params.get('lojista') || params.get('seller');
const modo = params.get('modo') || 'produto';
const activeProductId = params.get('product');

let itemAtualConfig = null;
let lojistaInfoCache = null;
window.tamanhoSelecionadoAtual = null;

function otimizarURL(url, width = 400) {
    if (!url || typeof url !== 'string') return url || "https://via.placeholder.com/300";
    if (!url.includes('cloudinary.com')) return url;
    return url.replace(/\/upload\/(.*?)(\/v\d+\/)/, `/upload/f_auto,q_auto:eco,w_${width},c_limit$2`);
}

async function init() {
    if (!lojistaId) {
        document.getElementById('productDetail').innerHTML = "<p style='padding:40px; text-align:center;'>Lojista não identificado.</p>";
        return;
    }
    if (modo === 'gourmet') document.body.classList.add('gourmet-mode');
    await carregarDadosEProdutos();
    if (window.atualizarIconeCarrinho) window.atualizarIconeCarrinho();
}

async function carregarDadosEProdutos() {
    const mainContainer = document.getElementById('productDetail');
    try {
        const userDoc = await getDoc(doc(db, "usuarios", lojistaId));
        if (userDoc.exists()) {
            lojistaInfoCache = userDoc.data();
            lojistaInfoCache.id = lojistaId;
            const nome = (modo === 'gourmet' ? lojistaInfoCache.nomeLojaComida : lojistaInfoCache.nomeLojaGeral) || lojistaInfoCache.nomeLoja || "Loja Oficial";
            const foto = (modo === 'gourmet' ? lojistaInfoCache.fotoPerfilComida : lojistaInfoCache.fotoPerfilGeral) || lojistaInfoCache.fotoPerfil || "https://via.placeholder.com/100";
            document.getElementById('nomeLojista').innerText = nome;
            document.getElementById('fotoLojista').src = otimizarURL(foto, 200);
            
            if(modo === 'gourmet' && lojistaInfoCache.montarAtivo) {
                const barM = document.getElementById('barMontar');
                if(barM) {
                    barM.style.display = 'flex';
                    document.getElementById('txtBarMontar').innerText = lojistaInfoCache.montarTitulo || 'MONTAR MEU PEDIDO';
                }
            }
        }

        const snap = await getDocs(collection(db, "produtos"));
        let htmlDestaque = "";
        let htmlGridLojista = "";

        snap.forEach(d => {
            const p = d.data();
            if (p.owner !== lojistaId) return;
            const fotos = Array.isArray(p.foto) ? p.foto : [p.foto];
            const imgCapa = otimizarURL(fotos[0] || "https://via.placeholder.com/300", 600);
            const temConfig = p.categoria === 'Comida' && ((p.variacoes && p.variacoes.length > 0) || (p.adicionais && p.adicionais.length > 0));

            const funcAddDiretoGeral = `(() => {
                const id = '${d.id}'; const nome = '${p.nome.replace(/'/g, "\\'")}'; const preco = '${p.preco}';
                const owner = '${p.owner}'; const whatsapp = '${p.whatsapp}'; const img = '${imgCapa}'; const tipo = '${p.tipoProduto || ""}';
                if(tipo === 'roupa') {
                    if(!window.tamanhoSelecionadoAtual) { alert('Por favor, selecione um tamanho.'); return; }
                    window.adicionarAoCarrinho(id, nome + ' (Tam: ' + window.tamanhoSelecionadoAtual + ')', preco, owner, whatsapp, img);
                } else { window.adicionarAoCarrinho(id, nome, preco, owner, whatsapp, img); }
            })()`;
            
            const funcAddConfig = `window.abrirConfigComida('${d.id}', false)`;
            const funcAddDiretoSimples = `window.adicionarAoCarrinho('${d.id}', '${p.nome.replace(/'/g, "\\'")}', '${p.preco}', '${p.owner}', '${p.whatsapp}', '${imgCapa}')`;

            if (d.id === activeProductId) {
                if (modo === 'gourmet') {
                    htmlDestaque = `
                        <div class="gourmet-card-container" style="padding:12px;">
                            <div class="gourmet-image-wrapper" style="width:100%; aspect-ratio:1.2/1; border-radius:12px; overflow:hidden; margin-bottom:12px;">
                                <div id="slider-main" style="display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;">
                                    ${fotos.map(url => `<img src="${otimizarURL(url, 800)}" style="width:100%; aspect-ratio:1.2/1; object-fit:cover; flex-shrink:0; scroll-snap-align:start;">`).join('')}
                                </div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                                <h1 style="font-size:20px; font-weight:800; margin:0; color:#2d2d2d;">${p.nome}</h1>
                                <span style="font-size:18px; font-weight:700; color:#ea1d2c;">R$ ${p.preco}</span>
                            </div>
                            <p style="font-size:14px; color:#666; line-height:1.4; margin-bottom:15px;">${p.descricao || ''}</p>
                            <div class="gourmet-only" style="display: block; margin-bottom:15px;">
                                <label class="obs-label" style="font-size: 13px; font-weight: 600; color: #444; margin-bottom: 6px; display: block;">Alguma observação?</label>
                                <textarea id="gourmet-obs-main" class="obs-box" placeholder="Ex: Sem cebola, bem passado..."></textarea>
                            </div>
                            <button onclick="${temConfig ? funcAddConfig : `(() => {
                                const obs = document.getElementById('gourmet-obs-main') ? document.getElementById('gourmet-obs-main').value : '';
                                let nomeFinal = '${p.nome.replace(/'/g, "\\'")}';
                                if(obs) nomeFinal += ' [Obs: ' + obs + ']';
                                window.adicionarAoCarrinho('${d.id}', nomeFinal, '${p.preco}', '${p.owner}', '${p.whatsapp}', '${imgCapa}');
                            })()`}" class="btn-gourmet-action">
                                <i class="fas fa-shopping-basket"></i> ADICIONAR AO CARRINHO
                            </button>
                        </div><div class="config-section-title">Mais itens desta loja</div>`;
                } else {
                    let htmlRoupa = "";
                    if(p.tipoProduto === 'roupa') {
                        let opcoes = p.tamanhosDisponiveis || (p.numeracoes ? p.numeracoes.split(',').map(s => s.trim()) : []);
                        if(opcoes.length > 0) htmlRoupa = `<div class="tamanho-container"><span class="tamanho-label">Selecione o Tamanho:</span><div class="tamanho-grid">${opcoes.map(t => `<button class="btn-tamanho" onclick="window.selecionarTamanho(this, '${t}')">${t}</button>`).join('')}</div></div>`;
                    }
                    htmlDestaque = `
                        <div style="background:#fff; padding-bottom:20px;">
                            <div style="width:100vw; aspect-ratio:1/1; position:relative; overflow:hidden;">
                                <div id="slider-main" style="display:flex; overflow-x:auto; scroll-snap-type:x mandatory; scrollbar-width:none;">
                                    ${fotos.map(url => `<img src="${otimizarURL(url, 800)}" style="width:100vw; height:100vw; object-fit:cover; flex-shrink:0; scroll-snap-align:start;">`).join('')}
                                </div>
                            </div>
                            <div style="padding:20px;">
                                <div style="color:#ee4d2d; font-size:24px; font-weight:700;">R$ ${p.preco}</div>
                                <h1 style="font-size:18px; font-weight:400; color:#222; margin:10px 0;">${p.nome}</h1>
                                ${htmlRoupa}
                                <button onclick="${funcAddDiretoGeral}" class="btn-gourmet-action" style="background:#ee4d2d;"><i class="fas fa-cart-plus"></i> ADICIONAR AO CARRINHO</button>
                            </div>
                        </div><div class="config-section-title">Mais desta loja</div>`;
                }
            } else {
                htmlGridLojista += `
                    <div class="config-item" onclick="window.location.search = '?seller=${p.owner}&product=${d.id}&modo=${modo}'">
                        <div class="config-info">
                            <span class="config-name">${p.nome}</span>
                            <span class="config-price">R$ ${p.preco}</span>
                        </div>
                        <img src="${imgCapa}" style="width:60px; height:60px; border-radius:8px; object-fit:cover;">
                    </div>`;
            }
        });
        mainContainer.innerHTML = htmlDestaque + htmlGridLojista;
    } catch (e) { console.error(e); }
}

window.abrirConfigComida = async (id, isMontarGlobal = false) => {
    const modal = document.getElementById('modalComida');
    const content = document.getElementById('modalContent');
    const obsContainer = document.getElementById('obs-container-modal');
    
    if (isMontarGlobal) {
        itemAtualConfig = { ...lojistaInfoCache, isMontarGlobal: true, nome: lojistaInfoCache.montarTitulo || 'Pedido Montado', preco: "0,00", foto: lojistaInfoCache.fotoPerfilComida };
    } else {
        const d = await getDoc(doc(db, "produtos", id));
        if (!d.exists()) return;
        itemAtualConfig = { ...d.data(), id: d.id };
    }

    document.getElementById('modalNome').innerText = itemAtualConfig.nome;
    if(obsContainer) obsContainer.style.display = 'block';
    
    let html = "";
    if (itemAtualConfig.variacoes && itemAtualConfig.variacoes.length > 0) {
        html += `<div class="config-section-title">Escolha uma opção</div>`;
        itemAtualConfig.variacoes.forEach((v, idx) => {
            html += `
                <label class="config-item">
                    <div class="config-info"><span class="config-name">${v.nome}</span><span class="config-price">+ R$ ${v.preco}</span></div>
                    <input type="radio" name="variacao" value="${idx}" onchange="window.atualizarPrecoConfig()" ${idx === 0 ? 'checked' : ''}>
                </label>`;
        });
    }

    if (itemAtualConfig.adicionais && itemAtualConfig.adicionais.length > 0) {
        html += `<div class="config-section-title">Adicionais</div>`;
        itemAtualConfig.adicionais.forEach((a, idx) => {
            html += `
                <label class="config-item">
                    <div class="config-info"><span class="config-name">${a.nome}</span><span class="config-price">+ R$ ${a.preco}</span></div>
                    <input type="checkbox" name="adicional" value="${idx}" onchange="window.atualizarPrecoConfig()">
                </label>`;
        });
    }

    content.innerHTML = html;
    modal.classList.add('active');
    document.getElementById('overlayComida').style.display = 'block';
    window.atualizarPrecoConfig();
    if(window.atualizarIconeCarrinho) window.atualizarIconeCarrinho();
};

window.atualizarPrecoConfig = () => {
    let total = parseFloat(itemAtualConfig.preco.replace(',', '.'));
    const varSelected = document.querySelector('input[name="variacao"]:checked');
    if (varSelected) total += parseFloat(itemAtualConfig.variacoes[varSelected.value].preco.replace(',', '.'));
    
    document.querySelectorAll('input[name="adicional"]:checked').forEach(cb => {
        total += parseFloat(itemAtualConfig.adicionais[cb.value].preco.replace(',', '.'));
    });
    
    const btn = document.getElementById('btnConfirmarConfig');
    btn.innerText = `ADICIONAR R$ ${total.toFixed(2).replace('.', ',')}`;
    btn.onclick = () => {
        let nomeFinal = itemAtualConfig.nome;
        if (varSelected) nomeFinal += ` (${itemAtualConfig.variacoes[varSelected.value].nome})`;
        
        let extras = [];
        document.querySelectorAll('input[name="adicional"]:checked').forEach(cb => {
            extras.push(itemAtualConfig.adicionais[cb.value].nome);
        });
        
        if (extras.length > 0) {
            nomeFinal += itemAtualConfig.isMontarGlobal ? ` [Montagem: ${extras.join(', ')}]` : ` + ${extras.join(', ')}`;
        }
        
        const obs = document.getElementById('gourmet-obs').value;
        if (obs) nomeFinal += ` [Obs: ${obs}]`;
        
        const img = otimizarURL(itemAtualConfig.foto || (itemAtualConfig.fotos && itemAtualConfig.fotos[0]) || "", 300);
        
        window.adicionarAoCarrinho(
            itemAtualConfig.id || 'montar_global', 
            nomeFinal, 
            total.toFixed(2).replace('.', ','), 
            itemAtualConfig.owner || itemAtualConfig.id, 
            itemAtualConfig.whatsapp, 
            img
        );
        window.fecharModalComida();
    };
};

init();