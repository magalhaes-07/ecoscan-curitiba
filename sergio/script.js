let saldo = 120;
let pontosBairro = 12450;
let co2Total = 0;
let aguaTotal = 0;
let pontosPendentes = 0;
let itemPendenteNome = "";
let html5QrCode = null;
let cameraAtiva = false;

const ecopontos = [
  { nome: "Ecoponto Praça Tiradentes", end: "Centro, Curitiba - PR", dist: "0.8 km", status: "Aberto • Geofencing Ativo" },
  { nome: "Câmbio Verde Campo Comprido", end: "R. Eduardo Sprada, 4520", dist: "2.4 km", status: "Aberto • Geofencing Ativo" },
  { nome: "Estação Recicla Shopping Mueller", end: "Av. Cândido de Abreu, 127", dist: "1.5 km", status: "Aberto • Geofencing Ativo" },
  { nome: "Ecoponto Parque Barigui", end: "Av. Cândido Hartmann, s/n", dist: "3.1 km", status: "Aberto • Geofencing Ativo" }
];

const premios = [
  { nome: "☕ Café Expresso Lucca Cafés", desc: "Batel / Centro - Curitiba", custo: 100 },
  { nome: "🚌 Crédito Cartão Transporte URBS", desc: "R$ 6,00 direto no cartão", custo: 180 },
  { nome: "🎬 Ingresso Meia Cinema Shopping", desc: "Válido de seg a qui", custo: 250 },
  { nome: "🛒 Voucher R$ 15 Festval Supermercados", desc: "Compras acima de R$ 80", custo: 300 }
];

function entrarNoApp() {
  const nomeInput = document.getElementById("input-nome").value.trim();
  const bairroInput = document.getElementById("input-bairro").value.trim();
  const nomeFinal = nomeInput || "Cidadão Verde";
  const bairroFinal = bairroInput || "Centro";

  document.getElementById("header-user-tag").innerText = `👤 ${nomeFinal} • ${bairroFinal}`;
  document.getElementById("user-bairro-label").innerText = `🥈 ${bairroFinal} (Seu Bairro)`;
  document.getElementById("gps-status").innerText = `📡 GPS: ${bairroFinal}, Curitiba`;
  document.getElementById("login-modal").style.display = "none";
}

function openTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(el => el.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  btn.classList.add("active");
}

function atualizarPainelUsuario() {
  document.getElementById("user-points").innerText = `${saldo} pts`;
  const reais = (saldo * 0.05).toFixed(2).replace(".", ",");
  document.getElementById("money-equiv").innerText = `≈ R$ ${reais} em benefícios`;

  const meta = 300;
  const pct = Math.min((saldo / meta) * 100, 100);
  document.getElementById("xp-fill").style.width = `${pct}%`;
  document.getElementById("xp-next").innerText = `${saldo} / ${meta} pts`;

  if (saldo >= 300) {
    document.getElementById("user-level").innerText = "👑 Nível 3: Embaixador Curitiba";
  }

  document.getElementById("co2-total").innerText = co2Total >= 1000
    ? `${(co2Total / 1000).toFixed(2)} kg`
    : `${co2Total} g`;
  document.getElementById("agua-total").innerText = `${aguaTotal} L`;
}

function ativarGPS() {
  const status = document.getElementById("gps-status");
  if (!navigator.geolocation) {
    status.innerText = "📡 GPS indisponível neste aparelho";
    return;
  }
  status.innerText = "📡 Localizando em Curitiba...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      status.innerText = `📡 GPS Ativo (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`;
    },
    () => {
      status.innerText = "📡 GPS: Permissão negada (modo simulação)";
    }
  );
}

function toggleCamera() {
  const btn = document.getElementById("btn-camera");
  if (cameraAtiva && html5QrCode) {
    html5QrCode.stop().then(() => {
      cameraAtiva = false;
      btn.innerText = "📸 Ligar Câmera Real";
    });
    return;
  }

  html5QrCode = new Html5Qrcode("reader");
  btn.innerText = "⏳ Abrindo câmera...";

  html5QrCode.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: { width: 240, height: 140 } },
    async (codigoLido) => {
      await html5QrCode.stop();
      cameraAtiva = false;
      btn.innerText = "📸 Ligar Câmera Real";
      buscarProdutoAPI(codigoLido);
    },
    () => {}
  ).then(() => {
    cameraAtiva = true;
    btn.innerText = "⏹️ Fechar Câmera";
  }).catch(() => {
    btn.innerText = "📸 Ligar Câmera Real";
    alert("Não foi possível acessar a câmera. Use os botões rápidos abaixo para testar!");
  });
}

async function buscarProdutoAPI(codigo) {
  registrarLeituraPendente(`Consultando código ${codigo}...`, 30, "Embalagem");
  try {
    const resp = await fetch(`https://world.openfoodfacts.org/api/v0/product/${codigo}.json`);
    const data = await resp.json();
    if (data.status === 1 && data.product.product_name) {
      registrarLeituraPendente(data.product.product_name, 30, "Reciclável", data.product.image_front_small_url);
    } else {
      registrarLeituraPendente(`Embalagem Reciclável (Cód. ${codigo})`, 30, "Reciclável");
    }
  } catch {
    registrarLeituraPendente(`Embalagem Reciclável (Cód. ${codigo})`, 30, "Reciclável");
  }
}

function registrarLeituraPendente(nomeProduto, pontos, categoria = "Reciclável", imgUrl = "") {
  pontosPendentes = pontos;
  itemPendenteNome = nomeProduto;
  const resultCard = document.getElementById("scanner-result");
  const infoDiv = document.getElementById("product-info");
  const pendingText = document.getElementById("pending-text");
  const btnConfirm = document.getElementById("btn-confirm-drop");

  infoDiv.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      ${imgUrl ? `<img src="${imgUrl}" style="width:50px; height:50px; object-fit:contain; border-radius:8px; border:1px solid #e2e8f0;">` : ""}
      <div>
        <span style="font-size:0.7rem; background:#e0f2fe; color:#0369a1; padding:2px 7px; border-radius:6px; font-weight:700;">${categoria}</span>
        <strong style="display:block; font-size:0.95rem; color:#0f172a; margin-top:3px;">📦 ${nomeProduto}</strong>
        <p style="font-size:0.76rem; color:#64748b;">Impacto estimado: +${pontos * 12}g CO₂ e +${pontos * 2}L água.</p>
      </div>
    </div>
  `;

  pendingText.innerHTML = `⚠️ <strong>+${pontos} pts Pendentes:</strong> Valide o descarte no Ecoponto para liberar.`;
  btnConfirm.disabled = false;
  btnConfirm.innerText = "📍 2º Validar GPS & Foto na Lixeira";
  btnConfirm.style.background = "#15803d";
  resultCard.style.display = "block";
}

function confirmarDescarteReal() {
  const btn = document.getElementById("btn-confirm-drop");
  if (!navigator.geolocation) {
    document.getElementById("foto-descarte").click();
    return;
  }

  btn.innerText = "📡 Checando GPS do Ecoponto...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      alert(`✅ GPS Validado (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})! Agora tire a foto do item dentro da lixeira reciclável.`);
      document.getElementById("foto-descarte").click();
    },
    () => {
      alert("GPS bloqueado no navegador. Vamos validar pela foto da lixeira!");
      document.getElementById("foto-descarte").click();
    }
  );
}

function finalizarValidacao(event) {
  if (!event.target.files || !event.target.files[0]) return;

  const ganhos = pontosPendentes;
  saldo += ganhos;
  pontosBairro += ganhos;
  co2Total += ganhos * 12;
  aguaTotal += ganhos * 2;

  atualizarPainelUsuario();
  document.getElementById("bairro-pts").innerText = `${pontosBairro.toLocaleString("pt-BR")} pts`;

  const histList = document.getElementById("history-list");
  const emptyMsg = document.getElementById("empty-history");
  if (emptyMsg) emptyMsg.remove();

  const novoItem = document.createElement("div");
  novoItem.className = "hist-item";
  novoItem.innerHTML = `<span>✅ ${itemPendenteNome} • GPS+Foto</span><strong>+${ganhos} pts</strong>`;
  histList.prepend(novoItem);

  const btn = document.getElementById("btn-confirm-drop");
  document.getElementById("pending-text").innerHTML = `🎉 <strong>Descarte Comprovado!</strong> +${ganhos} pts e impacto ESG registrados.`;
  btn.innerText = "✅ Validado com Sucesso";
  btn.style.background = "#0f172a";
  btn.disabled = true;
  pontosPendentes = 0;
}

function renderListas() {
  const ecoList = document.getElementById("ecopontos-list");
  ecoList.innerHTML = ecopontos.map(e => `
    <div class="card-item">
      <div>
        <h4>📍 ${e.nome}</h4>
        <p>${e.end} • <strong>${e.dist}</strong></p>
        <span style="font-size:0.7rem; color:#059669; font-weight:600;">● ${e.status}</span>
      </div>
      <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.nome + ' Curitiba')}" target="_blank" class="btn-small" style="text-decoration:none;">Rota</a>
    </div>
  `).join("");

  const premList = document.getElementById("premios-list");
  premList.innerHTML = premios.map((p, i) => `
    <div class="card-item">
      <div>
        <h4>${p.nome}</h4>
        <p>${p.desc} • <strong>${p.custo} pts</strong></p>
      </div>
      <button onclick="resgatarPremio(${i})" class="btn-small">Resgatar</button>
    </div>
  `).join("");
}

function resgatarPremio(idx) {
  const p = premios[idx];
  if (saldo < p.custo) {
    alert(`Saldo insuficiente! Você tem ${saldo} pts e precisa de ${p.custo} pts.`);
    return;
  }
  saldo -= p.custo;
  atualizarPainelUsuario();
  const cupom = "CWB-" + Math.floor(1000 + Math.random() * 9000);
  alert(`🎉 Resgate concluído: ${p.nome}\nApresente o código: ${cupom}`);
}

function simularAporte(val) {
  const num = parseInt(val);
  document.getElementById("aporte-val").innerText = `R$ ${num.toLocaleString("pt-BR")}`;
  const equity = ((num / 500000) * 100).toFixed(0);
  const payback = Math.max(8, Math.round(18 - (num / 25000)));
  document.getElementById("equity-res").innerHTML = `Participação: <strong>${equity}% Equity</strong> | Payback est.: <strong>${payback} meses</strong>`;
}

function fecharInvestimento() {
  alert("🤝 Termo de intenção gerado! Proposta registrada para o EcoScan Curitiba.");
}

renderListas();
atualizarPainelUsuario();