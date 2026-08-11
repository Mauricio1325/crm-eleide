/* =========================================================
   Rota de Prospecção — app.js
   Integração com Firebase (Authentication + Firestore)
   Usa o SDK "compat" do Firebase (carregado via <script> no index.html),
   então as variáveis abaixo já estão disponíveis globalmente.
   =========================================================

   HISTÓRICO DE VERSÕES
   ---------------------------------------------------------
   Versão 1.18 — Status da Empresa passou a ter 4 opções fixas
                 (Prospectando, Em Negociação, Cliente, Arquivado),
                 sem possibilidade de criar/editar/excluir opções.
                 Migração automática (executada uma única vez por
                 usuário) converte os status antigos para os novos
                 e registra no console quantas empresas foram
                 migradas. Pipeline agora tem 4 colunas. No Painel,
                 "Clientes ativos" virou "Clientes" e o cartão
                 "Fechados (ganho)" foi substituído por "Em
                 Negociação". Cores dos status atualizadas.
   Versão 1.17 — Responsividade Mobile (Etapa 1 de 3): menu
                 lateral agora vira uma gaveta no celular/tablet
                 (botão ☰, fecha sozinho ao escolher uma opção ou
                 ao tocar fora dele). Fundamentos de layout para
                 telas pequenas (breakpoints 1024px/768px/480px),
                 eliminando rolagem horizontal. Desktop permanece
                 idêntico. Próximas etapas: formulários/modais/
                 Empresas, depois Painel/Pipeline/Relatórios.
   Versão 1.16 — Corrigido o "Ligações de hoje" do Painel, que
                 podia mostrar 0 mesmo com ligações registradas.
                 A causa era um bug de fuso horário: o sistema
                 calculava "hoje" usando horário de Brasília (ou
                 o fuso do seu computador) em algumas partes do
                 código, mas usando UTC em outras — à noite (a
                 partir de ~21h, dependendo do fuso), o UTC já
                 tinha virado o dia seguinte, e "hoje" nunca
                 batia com nada. Agora todo o sistema usa
                 consistentemente o fuso local em qualquer
                 cálculo de "hoje"/data.
   Versão 1.15 — Máscara de telefone com exemplo genérico de
                 DDD "(99) 99999-9999" em vez de um DDD fixo.
                 Novo resultado de contato "Telefone Errado".
                 Novo resumo "Ligações de hoje" no Painel,
                 mostrando o total de ligações do dia e a
                 contagem por resultado (errados, sem resposta,
                 sem interesse, reagendados, etc). Filtro "Hoje"
                 adicionado também nos Relatórios.
   Versão 1.14 — Proteção extra: o admin nunca é bloqueado pela
                 checagem de suspensão (mesmo que seu e-mail
                 acabe marcado como suspenso por engano). Tema
                 Claro/Escuro: botão no rodapé do menu lateral,
                 escolha salva no navegador e aplicada
                 automaticamente na próxima vez que abrir o
                 sistema. Agendamento em lote na aba Empresas:
                 filtro "Sem próxima ação" para achar rápido quem
                 ainda não tem ligação marcada, checkbox em cada
                 linha da tabela pra selecionar manualmente, e um
                 botão pra marcar a data de ligação de todos os
                 selecionados de uma vez.
   Versão 1.13 — Bloqueio por Inadimplência: adicionado o botão
                 "Gerenciar Usuários" na visão do Administrador,
                 permitindo alternar o status de cada cliente
                 entre "Ativo" e "Suspenso". Usuários suspensos
                 são bloqueados no momento do login e recebem
                 uma tela de aviso, impedindo o acesso ao CRM.
   Versão 1.12 — Modo Administrador (Superadmin / Simular
                 Usuário): o e-mail definido em ADMIN_EMAIL vê
                 uma barra no topo com um seletor de usuários
                 (alimentado por um diretório próprio no
                 Firestore, criado a cada login) e pode "ver
                 como" qualquer um deles — a partir daí, tudo
                 que for cadastrado, editado, excluído ou
                 importado de planilha grava na conta desse
                 usuário, não na do admin, até clicar em "Sair
                 do Modo Simulação". IMPORTANTE: isso exige
                 atualizar as Regras de Segurança do Firestore
                 (veja instruções separadas) — sem isso, o
                 Firestore recusa o acesso do admin aos dados de
                 outros usuários mesmo com a tela liberando.
   Versão 1.11 — A lista de contatos já registrados no Histórico
                 agora fica oculta por padrão, com um "Ver/Ocultar
                 contatos já registrados" pra abrir só quando
                 precisar (fica mais limpo); cartões de indicadores
                 e tickets do Painel agora consideram só o
                 histórico MAIS RECENTE de cada empresa — se esse
                 último contato não tiver próxima ação pendente, a
                 empresa não aparece mais espalhada em vários
                 cartões de dias diferentes por causa de contatos
                 antigos já superados; a coluna "Próxima ação" da
                 tabela de empresas agora sempre mostra a última
                 data/hora registrada no histórico mais recente, em
                 vermelho quando estiver atrasada.
   Versão 1.10 — Data do Contato e Data da Próxima Ação agora
                 incluem hora (ex: 20/07/2026 - 14:30); registros
                 já lançados no histórico podem ser reabertos para
                 edição, incluindo um Status do Contato (Pendente /
                 Concluído / Cancelado) — ao marcar como Concluído
                 ou Cancelado, a empresa deixa de aparecer nos
                 cartões de indicadores e nos tickets de próxima
                 ação; os cartões de indicadores (Empresas, Ações
                 Atrasadas, Ações Hoje, Clientes Ativos, Fechados)
                 agora abrem, ao serem clicados, a relação completa
                 de empresas daquele grupo, em ordem crescente de
                 data/hora; os tickets de próxima ação agora
                 agrupam por dias de atraso/antecedência, listando
                 o nome de todas as empresas de cada grupo (ex:
                 "5 dias atrasado" mostra as 3 empresas nessa
                 situação, em vez de exigir rolagem por cartões
                 individuais).
   Versão 1.09 — Corrigida a causa real de empresas que não
                 abriam ao clicar: empresas cadastradas antes de
                 atualizações que adicionaram novos campos (como
                 os preços por produto) travavam ao abrir, pois
                 faltavam pedaços da estrutura de dados esperada.
                 Agora qualquer empresa, de qualquer época, é
                 "atualizada" automaticamente ao ser carregada.
   Versão 1.08 — Corrigido bug em que empresas com certos
                 caracteres no nome (ex: "&", "|") não abriam
                 ao clicar, no Painel, em Empresas e no Pipeline.
                 O clique agora usa um método mais robusto que
                 funciona com qualquer caractere no nome/id.
   Versão 1.07 — Nicho e Status no Funil agora usam o mesmo
                 componente: uma lista com clique para selecionar
                 e "✕" para excluir cada opção (Origem do Lead
                 também migrada para o mesmo padrão, corrigindo
                 um bug que tinha deixado o gerenciador dela
                 quebrado na versão anterior).
   Versão 1.06 — Nicho com autocompletar (nichos já usados);
                 Concorrentes Diretos e Posição dos Concorrentes
                 unificados em um único campo; máscara automática
                 de telefone (XX) XXXXX-XXXX; preços separados por
                 produto na aba Comercial (GBP com 3 níveis, Site e
                 SEO com valor + mensalidade, Planejamento com
                 valor único); Origem do Lead e Status no Funil
                 agora são listas editáveis (adicionar/remover);
                 campo de Observações em Contato, GBP e Site/SEO;
                 seções da ficha da empresa agora recolhem/expandem.
   Versão 1.05 — Campo "Arquivo/Lista de Origem" (preenchido
                 automaticamente ao importar planilha); links
                 (Site, Google, Instagram, Facebook) agora abrem
                 em nova aba com um clique; opção "Outra origem"
                 no Origem do Lead; busca e filtros (Nicho,
                 Cidade, Produto, Status, Prioridade) também no
                 Painel; lista de empresas com rolagem.
   Versão 1.04 — Modal mais largo (mais colunas visíveis);
                 confirmação antes de fechar a ficha da empresa
                 (Salvar e fechar / Sair sem salvar / Continuar
                 editando); número de versão exibido no rodapé.
   =========================================================== */
const APP_VERSION = '1.18';
const firebaseConfig = {
  apiKey: "AIzaSyDE_9igqRR5tdRU2enQWyyu0C0uJdab5u8",
  authDomain: "rota-de-prospeccao.firebaseapp.com",
  projectId: "rota-de-prospeccao",
  storageBucket: "rota-de-prospeccao.firebasestorage.app",
  messagingSenderId: "382395912076",
  appId: "1:382395912076:web:676ab63dbaf4fcfe8cd0a9"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

let currentUser = null;
let authMode = 'login'; // 'login' | 'signup'

/* ---------------- MODO ADMINISTRADOR (Superadmin / Simular Usuário) ----------------
   ATENÇÃO: troque o e-mail abaixo pelo seu e-mail de administrador antes de publicar.
   Esse e-mail também precisa ser colocado nas Regras de Segurança do Firestore
   (veja as instruções que acompanham esta atualização) — sem isso, o Firestore
   vai recusar as leituras/gravações do admin em contas de outros usuários,
   mesmo que a tela deixe escolher um usuário. A checagem aqui no app.js é só
   pra mostrar/esconder o seletor; quem garante a segurança de verdade é a regra. */
const ADMIN_EMAIL = 'mauricioreis.eu@gmail.com';

let isAdmin = false;
let impersonatedUser = null; // {uid, email} enquanto o admin estiver "vendo como" outro usuário, ou null
let directoryUsers = [];     // [{uid, email}] usuários conhecidos, carregado só para o admin

/* uid/e-mail "efetivos" — é isso que todo o resto do app (Firestore, importação
   de planilha, etc.) deve usar em vez de currentUser.uid diretamente, para que
   o Modo Simulação funcione de forma transparente em qualquer parte do sistema. */
function effectiveUid(){
  if(isAdmin && impersonatedUser) return impersonatedUser.uid;
  return currentUser ? currentUser.uid : null;
}
function effectiveEmail(){
  if(isAdmin && impersonatedUser) return impersonatedUser.email;
  return currentUser ? currentUser.email : null;
}

function resetConfigDefaults(){
  ORIGENS = ['Prospecção Ativa','Indicação','Redes Sociais','Indicação de Contador'];
  NICHOS = [];
}

/* Cria/atualiza um registro em /directory/{uid} com o e-mail do usuário logado.
   O SDK do Firebase no navegador não tem como listar todos os usuários do
   Authentication (isso só existe no Admin SDK, em servidor) — então mantemos
   esse diretório próprio no Firestore, alimentado a cada login, e é dele que
   o seletor do admin lê a lista de usuários. */
async function registerInDirectory(uid, email){
  if(!uid || !email) return;
  try{ await db.collection('directory').doc(uid).set({email:email, updatedAt:new Date().toISOString()}, {merge:true}); }
  catch(e){ console.error(e); }
}

async function loadDirectory(){
  if(!isAdmin) { directoryUsers = []; return; }
  try{
    const snap = await db.collection('directory').get();
    const list = [];
    snap.forEach(doc=>{
      const data = doc.data();
      if(data && data.email && data.email.toLowerCase()!==ADMIN_EMAIL.toLowerCase()){
        list.push({uid:doc.id, email:data.email, status: data.status || 'ativo'});
      }
    });
    list.sort((a,b)=>a.email.localeCompare(b.email));
    directoryUsers = list;
  }catch(e){ console.error(e); directoryUsers = []; }
}

async function startImpersonation(uid){
  if(!isAdmin || !uid) return;
  const target = directoryUsers.find(u=>u.uid===uid);
  if(!target) return;
  impersonatedUser = target;
  resetConfigDefaults();
  renderAdminBar();
  await loadSettings();
  await loadCompaniesFromFirestore();
  showToast('Simulando a visão de '+target.email+'.');
}

function stopImpersonation(){
  impersonatedUser = null;
  resetConfigDefaults();
  renderAdminBar();
  loadSettings().then(loadCompaniesFromFirestore);
  showToast('Você voltou para a sua própria visão de administrador.');
}

function renderAdminBar(){
  const el = document.getElementById('adminBar');
  if(!el) return;
  if(impersonatedUser){
    el.className = 'admin-bar impersonate-banner';
    el.style.display = 'flex';
    el.innerHTML = `<span>⚠️ Simulando visão do usuário: <strong>${escapeHtml(impersonatedUser.email)}</strong> — tudo que for cadastrado ou importado agora vai para a conta dele(a).</span>
      <button type="button" onclick="stopImpersonation()">Sair do Modo Simulação</button>`;
  } else if(isAdmin){
    el.className = 'admin-bar admin-select-bar';
    el.style.display = 'flex';
    el.innerHTML = `<span>Modo Administrador —</span>
      <select id="adminUserSelect">
        <option value="">Ver como... (minha própria conta)</option>
        ${directoryUsers.map(u=>`<option value="${escapeAttr(u.uid)}">${escapeHtml(u.email)}</option>`).join('')}
      </select>
      <button type="button" onclick="openManageUsersModal()" style="margin-left:auto;">Gerenciar Usuários</button>
      ${directoryUsers.length===0?'<span style="opacity:.7;">Nenhum usuário no diretório ainda — cada cliente precisa fazer login pelo menos uma vez.</span>':''}`;
    const sel = document.getElementById('adminUserSelect');
    if(sel) sel.onchange = (e)=>{ if(e.target.value) startImpersonation(e.target.value); };
  } else {
    el.style.display = 'none';
    el.innerHTML = '';
  }
}

function openManageUsersModal() {
  const overlay = document.getElementById('overlay');
  const modal = document.getElementById('modal');
  modal.innerHTML = `
    <div class="modal-head">
      <h2>Gerenciar Usuários</h2>
      <button class="modal-close" onclick="closeModal()">✕</button>
    </div>
    <div class="tab-content" style="max-height: 400px; overflow-y: auto; padding: 20px 24px;">
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr>
            <th style="text-align: left; padding: 10px; border-bottom: 1px solid var(--border);">Usuário</th>
            <th style="text-align: right; padding: 10px; border-bottom: 1px solid var(--border);">Ação</th>
          </tr>
        </thead>
        <tbody>
          ${directoryUsers.map(u => `
            <tr>
              <td style="padding: 10px; border-bottom: 1px solid var(--border);">${escapeHtml(u.email)}</td>
              <td style="padding: 10px; border-bottom: 1px solid var(--border); text-align: right;">
                <button class="btn btn-sm ${u.status === 'suspenso' ? 'btn-danger' : 'btn-primary'}" onclick="toggleUserStatus('${u.uid}', '${u.status || 'ativo'}')">
                  ${u.status === 'suspenso' ? 'Suspenso' : 'Ativo'}
                </button>
              </td>
            </tr>
          `).join('')}
          ${directoryUsers.length === 0 ? '<tr><td colspan="2" style="text-align:center; padding: 20px; color: var(--muted);">Nenhum usuário encontrado.</td></tr>' : ''}
        </tbody>
      </table>
    </div>
  `;
  overlay.classList.add('open');
}

async function toggleUserStatus(uid, currentStatus) {
  if(!isAdmin) return;
  const newStatus = currentStatus === 'suspenso' ? 'ativo' : 'suspenso';
  try {
    await db.collection('directory').doc(uid).set({ status: newStatus }, { merge: true });
    await loadDirectory();
    openManageUsersModal(); 
    showToast('Status atualizado com sucesso.');
  } catch(e) {
    console.error(e);
    showToast('Erro ao atualizar status.');
  }
}


const versionLabelEl = document.getElementById('versionLabel');
if(versionLabelEl) versionLabelEl.textContent = 'Versão ' + APP_VERSION;

/* ---------------- AUTH UI ---------------- */
function toggleAuthMode(){
  authMode = authMode === 'login' ? 'signup' : 'login';
  const title = document.getElementById('loginModeTitle');
  const btn = document.getElementById('loginSubmitBtn');
  const switchText = document.getElementById('loginSwitchText');
  const switchLink = document.getElementById('loginSwitchLink');
  document.getElementById('loginError').classList.remove('show');
  if(authMode === 'signup'){
    title.textContent = 'Criar sua conta';
    btn.textContent = 'Criar conta';
    switchText.textContent = 'Já tem uma conta?';
    switchLink.textContent = 'Entrar';
  } else {
    title.textContent = 'Entrar na sua conta';
    btn.textContent = 'Entrar';
    switchText.textContent = 'Ainda não tem uma conta?';
    switchLink.textContent = 'Criar conta';
  }
}

function showLoginError(msg){
  const el = document.getElementById('loginError');
  el.textContent = msg;
  el.classList.add('show');
}

function firebaseAuthErrorMessage(err){
  const code = err && err.code ? err.code : '';
  const map = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/user-not-found': 'Não existe conta com esse e-mail.',
    'auth/wrong-password': 'Senha incorreta.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um momento e tente novamente.',
  };
  return map[code] || 'Não foi possível concluir. Tente novamente.';
}

function attachAuthFormEvents(){
  const form = document.getElementById('loginForm');
  if(!form) return;
  form.onsubmit = async (e)=>{
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginSubmitBtn');
    document.getElementById('loginError').classList.remove('show');
    btn.disabled = true;
    btn.textContent = authMode==='signup' ? 'Criando conta...' : 'Entrando...';
    try{
      if(authMode === 'signup'){
        await auth.createUserWithEmailAndPassword(email, password);
      } else {
        await auth.signInWithEmailAndPassword(email, password);
      }
      // onAuthStateChanged cuida do resto (mostrar o app e carregar dados)
    }catch(err){
      showLoginError(firebaseAuthErrorMessage(err));
      btn.disabled = false;
      btn.textContent = authMode==='signup' ? 'Criar conta' : 'Entrar';
    }
  };
}

function handleLogout(){
  auth.signOut();
}

auth.onAuthStateChanged(async (user)=>{
  currentUser = user;
  const loginScreen = document.getElementById('loginScreen');
  const appEl = document.getElementById('app');
  const btn = document.getElementById('loginSubmitBtn');
  const suspendedScreen = document.getElementById('suspendedScreen');
  
  if(user){
    loginScreen.style.display = 'none';
    if(suspendedScreen) suspendedScreen.style.display = 'none';
    
    // update directory BEFORE reading status, so new users get added
    await registerInDirectory(user.uid, user.email);

    // Descobrimos se é o admin ANTES de checar suspensão, para nunca bloquear
    // o próprio admin (evita ele se trancar fora por engano).
    isAdmin = (user.email||'').toLowerCase() === ADMIN_EMAIL.toLowerCase();

    // block if suspended — não se aplica ao admin
    if(!isAdmin){
      const docSnap = await db.collection('directory').doc(user.uid).get();
      const data = docSnap.exists ? docSnap.data() : {};
      if(data.status === 'suspenso') {
        if(suspendedScreen) suspendedScreen.style.display = 'flex';
        appEl.classList.remove('ready');
        return;
      }
    }
    
    appEl.classList.add('ready');
    const label = document.getElementById('userEmailLabel');
    if(label) label.textContent = user.email || '';
    if(btn){ btn.disabled = false; btn.textContent = authMode==='signup' ? 'Criar conta' : 'Entrar'; }
    impersonatedUser = null;
    if(isAdmin) await loadDirectory();
    renderAdminBar();
    await loadSettings();
    await loadCompaniesFromFirestore();
  } else {
    isAdmin = false;
    impersonatedUser = null;
    directoryUsers = [];
    renderAdminBar();
    loginScreen.style.display = 'flex';
    appEl.classList.remove('ready');
    if(suspendedScreen) suspendedScreen.style.display = 'none';
  }
});

attachAuthFormEvents();

/* ---------------- STATE & STORAGE ---------------- */
let companies = [];
let currentView = 'dashboard';
let editingId = null;
let searchTerm = '';
let filterStatus = '';
let filterPrio = '';
let filterNicho = '';
let filterCidade = '';
let filterProduto = '';
let filterSemAcao = false;
let selectedForSchedule = new Set();

/* Status da Empresa (v1.18): lista FIXA — não é mais configurável pelo
   usuário (sem criar/editar/excluir opções). Qualquer alteração aqui
   precisa vir acompanhada de ajuste no mapeamento de migração abaixo. */
const STATUS_OPTS = ['Prospectando','Em Negociação','Cliente','Arquivado'];
const STATUS_CLASS = {'Prospectando':'pill-prospectando','Em Negociação':'pill-negociacao','Cliente':'pill-cliente','Arquivado':'pill-arquivado'};

/* Mapeamento de migração dos status antigos (versões ≤1.17) para os
   4 status fixos da v1.18. Qualquer status não mapeado cai em
   "Prospectando" (fallback). */
const STATUS_MIGRATION_MAP = {
  'Lead':'Prospectando',
  'Contato Feito':'Prospectando',
  'Diagnóstico':'Prospectando',
  'Proposta Enviada':'Em Negociação',
  'Negociação':'Em Negociação',
  'Fechado Ganho':'Cliente',
  'Cliente Ativo':'Cliente',
  'Fechado Perdido':'Arquivado'
};
function migrateStatusValue(old){
  if(STATUS_OPTS.includes(old)) return old; // já está em um dos 4 status atuais
  return STATUS_MIGRATION_MAP[old] || 'Prospectando';
}
const PRODUTOS = ['Perfil Google (GBP)','Criação de Site','SEO','Planejamento Estratégico'];
const TIPOS_PROSPECCAO = ['Ligação','WhatsApp','E-mail','Visita','Redes Sociais'];
const RESULTADOS = ['Sem resposta','Interessado','Não interessado','Reagendado','Proposta solicitada','Fechado','Telefone Errado'];
const STATUS_CONTATO_OPTS = ['Pendente','Concluído','Cancelado'];
const STATUS_CONTATO_CLASS = {'Pendente':'sc-pendente','Concluído':'sc-concluido','Cancelado':'sc-cancelado'};
let ORIGENS = ['Prospecção Ativa','Indicação','Redes Sociais','Indicação de Contador'];
let NICHOS = [];
const GBP_NIVEIS = ['Nível 1','Nível 2','Nível 3'];

function sortAlpha(arr){ return [...arr].sort((a,b)=>a.localeCompare(b,'pt-BR')); }

/* ---------------- CONFIGURAÇÕES PERSONALIZADAS (Nicho / Origem do Lead / Status no Funil) ---------------- */
async function loadSettings(){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{
    const snap = await db.collection('users').doc(uidAlvo).collection('settings').doc('leadOrigins').get();
    if(snap.exists && Array.isArray(snap.data().list) && snap.data().list.length) ORIGENS = snap.data().list;
  }catch(e){ console.error(e); }
  try{
    const snap3 = await db.collection('users').doc(uidAlvo).collection('settings').doc('nichoOptions').get();
    if(snap3.exists && Array.isArray(snap3.data().list)) NICHOS = snap3.data().list;
  }catch(e){ console.error(e); }
}
async function saveOrigens(){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{ await db.collection('users').doc(uidAlvo).collection('settings').doc('leadOrigins').set({list: ORIGENS}); }
  catch(e){ console.error(e); showToast('Erro ao salvar origens no Firestore.'); }
}
async function saveNichos(){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{ await db.collection('users').doc(uidAlvo).collection('settings').doc('nichoOptions').set({list: NICHOS}); }
  catch(e){ console.error(e); showToast('Erro ao salvar nichos no Firestore.'); }
}

/* ---------------- COMBO PADRÃO (lista com seleção + "✕" para excluir) ----------------
   Usado no campo Nicho (texto livre) e Origem do Lead. O Status no Funil
   NÃO usa mais esse combo a partir da v1.18 — vira um <select> fixo,
   sem opção de criar/editar/excluir (ver paneBasico). */
let openCombo = null; // 'nicho' | 'origem' | null

const COMBO_CONFIG = {
  nicho:  { field:'nicho',       freeText:true,  sort:true,  getList:()=>NICHOS,  setList:(v)=>{NICHOS=v;},  save:saveNichos },
  origem: { field:'origemLead',  freeText:false, sort:true,  getList:()=>ORIGENS, setList:(v)=>{ORIGENS=v;}, save:saveOrigens, extraFixed:'Outro' },
};

function toggleCombo(key){
  captureFormIntoDraft();
  openCombo = (openCombo===key) ? null : key;
  rerenderModalPreserveScroll();
}

function selectComboValue(key, value){
  captureFormIntoDraft();
  const cfg = COMBO_CONFIG[key];
  window.__draft[cfg.field] = value;
  openCombo = null;
  renderModal();
}

function addComboOption(key){
  const cfg = COMBO_CONFIG[key];
  const input = document.getElementById('combo-add-'+key);
  const val = input.value.trim();
  if(!val) return;
  const list = cfg.getList();
  if(list.some(o=>o.toLowerCase()===val.toLowerCase())){ showToast('Essa opção já existe.'); return; }
  const newList = cfg.sort ? sortAlpha([...list, val]) : [...list, val];
  cfg.setList(newList);
  cfg.save();
  captureFormIntoDraft();
  if(!cfg.freeText) window.__draft[cfg.field] = val; // status/origem: já seleciona o recém-criado
  renderModal();
  showToast('Opção adicionada.');
}

function deleteComboOption(evt, key, value){
  evt.stopPropagation();
  if(!confirm('Excluir "'+value+'" da lista de opções? Empresas que já usam esse valor continuam com ele salvo, mas ele some das sugestões.')) return;
  const cfg = COMBO_CONFIG[key];
  cfg.setList(cfg.getList().filter(o=>o!==value));
  cfg.save();
  rerenderModalPreserveScroll();
}

function comboField(key, label, currentValue){
  const cfg = COMBO_CONFIG[key];
  const list = cfg.sort ? sortAlpha(cfg.getList()) : cfg.getList();
  const isOpen = openCombo===key;
  return `<div class="field">
    <label>${label}</label>
    <div class="combo-wrap">
      <div class="combo-input-row">
        <input type="text" data-f="${cfg.field}" value="${escapeAttr(currentValue)}" ${cfg.freeText?'':'readonly'} placeholder="${cfg.freeText?'Digite ou selecione...':'Selecione...'}" autocomplete="off" onclick="${cfg.freeText?'':`toggleCombo('${key}')`}">
        <button type="button" class="combo-arrow-btn" onclick="toggleCombo('${key}')" title="Ver opções">▾</button>
      </div>
      ${isOpen?`<div class="combo-dropdown">
        <div class="combo-list">
          ${list.length===0?'<div class="combo-empty">Nenhuma opção cadastrada ainda.</div>':list.map(o=>`
            <div class="combo-item">
              <span class="combo-item-text" onclick="selectComboValue('${key}','${escapeAttr(o).replace(/'/g,"\\'")}')">${escapeHtml(o)}</span>
              <button type="button" class="combo-item-del" onclick="deleteComboOption(event,'${key}','${escapeAttr(o).replace(/'/g,"\\'")}')" title="Excluir da lista">✕</button>
            </div>`).join('')}
          ${cfg.extraFixed?`
            <div class="combo-item">
              <span class="combo-item-text" onclick="selectComboValue('${key}','${cfg.extraFixed}')">${cfg.extraFixed}</span>
            </div>`:''}
        </div>
        <div class="combo-add-row">
          <input type="text" id="combo-add-${key}" placeholder="Adicionar novo...">
          <button type="button" class="btn btn-sm btn-primary" onclick="addComboOption('${key}')">+ Adicionar</button>
        </div>
      </div>`:''}
    </div>
  </div>`;
}

/* ---------------- RELATÓRIOS (charts) ---------------- */
let reportPeriod = '30';       // '7' | '30' | 'month' | 'year' | 'all'
let reportGranularity = 'day'; // 'day' | 'week' | 'month'
let reportTipoFilter = '';
let chartTime=null, chartType=null, chartResult=null;

function getAllHistoricoFlat(){
  const list=[];
  companies.forEach(c=> c.historico.forEach(h=> list.push(Object.assign({}, h, {companyId:c.id, companyName:c.nome}))));
  return list;
}

function inPeriod(dateStr, preset){
  if(!dateStr) return false;
  const d = new Date(datePartOf(dateStr)+'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  if(preset==='hoje'){ return d.getTime()===today.getTime(); }
  if(preset==='7'){ const from=new Date(today); from.setDate(from.getDate()-6); return d>=from && d<=today; }
  if(preset==='30'){ const from=new Date(today); from.setDate(from.getDate()-29); return d>=from && d<=today; }
  if(preset==='month'){ return d.getFullYear()===today.getFullYear() && d.getMonth()===today.getMonth(); }
  if(preset==='year'){ return d.getFullYear()===today.getFullYear(); }
  return true;
}

function getWeekStartStr(dateStr){
  const d = new Date(datePartOf(dateStr)+'T00:00:00');
  const day = d.getDay();
  const diff = (day===0?-6:1-day);
  d.setDate(d.getDate()+diff);
  return localDateStr(d);
}
function toDateStr(d){ return localDateStr(d); }

function bucketKeyOf(dateStr, granularity){
  const datePart = datePartOf(dateStr);
  if(granularity==='day') return datePart;
  if(granularity==='week') return getWeekStartStr(datePart);
  return datePart.slice(0,7);
}
const MESES_ABREV = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
function bucketLabelOf(key, granularity){
  if(granularity==='day') return fmtDate(key);
  if(granularity==='week') return 'Sem '+fmtDate(key);
  const [y,m] = key.split('-');
  return MESES_ABREV[parseInt(m)-1]+'/'+y.slice(2);
}

function periodRange(preset, list){
  const today = new Date(); today.setHours(0,0,0,0);
  let start, end=new Date(today);
  if(preset==='hoje'){ start=new Date(today); }
  else if(preset==='7'){ start=new Date(today); start.setDate(start.getDate()-6); }
  else if(preset==='30'){ start=new Date(today); start.setDate(start.getDate()-29); }
  else if(preset==='month'){ start=new Date(today.getFullYear(), today.getMonth(), 1); }
  else if(preset==='year'){ start=new Date(today.getFullYear(), 0, 1); }
  else {
    if(list.length===0){ start=new Date(today); } else {
      const dates = list.map(h=>datePartOf(h.data)).filter(Boolean).sort();
      start = dates.length ? new Date(dates[0]+'T00:00:00') : new Date(today);
    }
  }
  return {start, end};
}

function buildTimeSeries(list, granularity, preset){
  const {start, end} = periodRange(preset, list);
  const counts = {};
  list.forEach(h=>{
    if(!h.data) return;
    const key = bucketKeyOf(h.data, granularity);
    counts[key] = (counts[key]||0)+1;
  });
  const labels=[], data=[], seen=new Set();
  let cur = new Date(start);
  if(granularity==='week') cur = new Date(getWeekStartStr(toDateStr(cur))+'T00:00:00');
  if(granularity==='month') cur = new Date(cur.getFullYear(), cur.getMonth(), 1);
  let guard=0;
  while(cur<=end && guard<400){
    guard++;
    let key;
    if(granularity==='day') key = toDateStr(cur);
    else if(granularity==='week') key = toDateStr(cur);
    else key = cur.getFullYear()+'-'+String(cur.getMonth()+1).padStart(2,'0');
    if(!seen.has(key)){
      seen.add(key);
      labels.push(bucketLabelOf(key, granularity));
      data.push(counts[key]||0);
    }
    if(granularity==='day') cur.setDate(cur.getDate()+1);
    else if(granularity==='week') cur.setDate(cur.getDate()+7);
    else cur.setMonth(cur.getMonth()+1);
  }
  if(labels.length===0){
    Object.keys(counts).sort().forEach(k=>{ labels.push(bucketLabelOf(k,granularity)); data.push(counts[k]); });
  }
  return {labels, data};
}

function chartBaseOptions(horizontal){
  return {
    indexAxis: horizontal?'y':'x',
    responsive:true,
    maintainAspectRatio:false,
    plugins:{ legend:{display:false}, tooltip:{ backgroundColor:'#222937', borderColor:'#333d4e', borderWidth:1, titleColor:'#edf0f5', bodyColor:'#edf0f5' } },
    scales:{
      x:{ ticks:{color:'#8d96a8', font:{size:11}}, grid:{color:'rgba(51,61,78,0.4)'}, beginAtZero:true },
      y:{ ticks:{color:'#8d96a8', font:{size:11}, precision:0}, grid:{color:'rgba(51,61,78,0.4)'}, beginAtZero:true }
    }
  };
}

function initReportsCharts(){
  if(typeof Chart==='undefined') return;
  const flatAll = getAllHistoricoFlat().filter(h=> inPeriod(h.data, reportPeriod));
  const flatFiltered = reportTipoFilter ? flatAll.filter(h=>h.tipo===reportTipoFilter) : flatAll;

  const ts = buildTimeSeries(flatFiltered, reportGranularity, reportPeriod);
  const ctxTime = document.getElementById('chartTime');
  if(chartTime){ chartTime.destroy(); chartTime=null; }
  if(ctxTime){
    chartTime = new Chart(ctxTime, {
      type:'bar',
      data:{ labels: ts.labels, datasets:[{ label: reportTipoFilter||'Contatos', data: ts.data, backgroundColor:'#ff8a3d', borderRadius:4, maxBarThickness:36 }]},
      options: chartBaseOptions(false)
    });
  }

  const typeCounts = {};
  TIPOS_PROSPECCAO.forEach(t=> typeCounts[t]=0);
  flatAll.forEach(h=>{ if(typeCounts[h.tipo]!==undefined) typeCounts[h.tipo]++; });
  const ctxType = document.getElementById('chartType');
  if(chartType){ chartType.destroy(); chartType=null; }
  if(ctxType){
    chartType = new Chart(ctxType, {
      type:'doughnut',
      data:{ labels:Object.keys(typeCounts), datasets:[{ data:Object.values(typeCounts), backgroundColor:['#ff8a3d','#34d399','#2dd4bf','#e8b94a','#a78bfa'], borderColor:'#1a1f29', borderWidth:2 }]},
      options:{ maintainAspectRatio:false, plugins:{ legend:{ position:'bottom', labels:{ color:'#8d96a8', font:{size:11}, padding:12, boxWidth:10 } } }, cutout:'62%' }
    });
  }

  const resultCounts = {};
  RESULTADOS.forEach(r=> resultCounts[r]=0);
  flatAll.forEach(h=>{ if(h.resultado && resultCounts[h.resultado]!==undefined) resultCounts[h.resultado]++; });
  const ctxResult = document.getElementById('chartResult');
  if(chartResult){ chartResult.destroy(); chartResult=null; }
  if(ctxResult){
    chartResult = new Chart(ctxResult, {
      type:'bar',
      data:{ labels:Object.keys(resultCounts), datasets:[{ data:Object.values(resultCounts), backgroundColor:'#2dd4bf', borderRadius:4, maxBarThickness:26 }]},
      options: chartBaseOptions(true)
    });
  }
}

function renderRelatorios(){
  const flatAll = getAllHistoricoFlat().filter(h=> inPeriod(h.data, reportPeriod));
  const ligacoes = flatAll.filter(h=>h.tipo==='Ligação').length;
  const whats = flatAll.filter(h=>h.tipo==='WhatsApp').length;
  const visitas = flatAll.filter(h=>h.tipo==='Visita').length;
  const emails = flatAll.filter(h=>h.tipo==='E-mail').length;
  const redes = flatAll.filter(h=>h.tipo==='Redes Sociais').length;
  const total = flatAll.length;
  const interessados = flatAll.filter(h=>['Interessado','Proposta solicitada','Fechado'].includes(h.resultado)).length;
  const taxa = total ? Math.round(interessados/total*100) : 0;
  const periodLabel = {'hoje':'Hoje','7':'Últimos 7 dias','30':'Últimos 30 dias','month':'Este mês','year':'Este ano','all':'Todo o período'}[reportPeriod];

  return `
  <div class="topbar">
    <div><div class="page-title">Relatórios</div><div class="page-sub">Atividade de prospecção — ${periodLabel}</div></div>
  </div>
  <div class="report-controls">
    <div class="seg" id="periodSeg">
      ${[['hoje','Hoje'],['7','7 dias'],['30','30 dias'],['month','Este mês'],['year','Este ano'],['all','Tudo']].map(([v,l])=>`<button data-period="${v}" class="${reportPeriod===v?'active':''}">${l}</button>`).join('')}
    </div>
    <div class="seg" id="granSeg">
      ${[['day','Dia'],['week','Semana'],['month','Mês']].map(([v,l])=>`<button data-gran="${v}" class="${reportGranularity===v?'active':''}">${l}</button>`).join('')}
    </div>
    <select id="tipoFilterSel">
      <option value="">Todos os tipos</option>
      ${TIPOS_PROSPECCAO.map(t=>`<option value="${t}" ${reportTipoFilter===t?'selected':''}>${t}</option>`).join('')}
    </select>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="lbl">Total de Contatos</div><div class="val">${total}</div></div>
    <div class="kpi"><div class="lbl">Ligações</div><div class="val accent">${ligacoes}</div></div>
    <div class="kpi"><div class="lbl">WhatsApp</div><div class="val teal">${whats}</div></div>
    <div class="kpi"><div class="lbl">Visitas</div><div class="val">${visitas}</div></div>
    <div class="kpi"><div class="lbl">E-mail / Redes</div><div class="val">${emails+redes}</div></div>
    <div class="kpi"><div class="lbl">Taxa de Interesse</div><div class="val teal">${taxa}%</div></div>
  </div>

  <div class="charts-grid">
    <div class="chart-card">
      <h3>Contatos ao longo do tempo${reportTipoFilter? ' — '+reportTipoFilter:''}</h3>
      <div class="chart-wrap"><canvas id="chartTime"></canvas></div>
    </div>
    <div class="chart-card">
      <h3>Contatos por tipo</h3>
      <div class="chart-wrap"><canvas id="chartType"></canvas></div>
    </div>
  </div>
  <div class="charts-grid full">
    <div class="chart-card">
      <h3>Resultados das prospecções</h3>
      <div class="chart-wrap"><canvas id="chartResult"></canvas></div>
    </div>
  </div>
  ${total===0?'<div class="empty-state" style="margin-top:16px;">Nenhum contato registrado nesse período. Registre prospecções na ficha de cada empresa (aba Histórico) para ver os gráficos aqui.</div>':''}
  `;
}

/* ---------------- IMPORT (Excel/CSV) ---------------- */
let importState = { headers:[], rows:[], mapping:{}, fileName:'', showPreview:false };

const IMPORT_FIELDS = [
  {group:'Dados da Empresa', items:[
    {key:'nome',label:'Nome da Empresa'},
    {key:'nicho',label:'Nicho'},
    {key:'porte',label:'Porte'},
    {key:'cidade',label:'Cidade'},
    {key:'estado',label:'Estado'},
    {key:'tel1',label:'Telefone 1'},
    {key:'tel2',label:'Telefone 2'},
    {key:'tel3',label:'Telefone 3'},
    {key:'whatsapp',label:'WhatsApp'},
    {key:'email',label:'E-mail'},
    {key:'siteAtual',label:'Site Atual'},
    {key:'linkGoogle',label:'Link Perfil Google'},
    {key:'linkInstagram',label:'Link Instagram'},
    {key:'linkFacebook',label:'Link Facebook'},
    {key:'origemLead',label:'Origem do Lead'},
    {key:'arquivoOrigem',label:'Arquivo/Lista de Origem'},
    {key:'prioridade',label:'Prioridade'},
    {key:'statusFunil',label:'Status no Funil'},
  ]},
  {group:'Contato', items:[
    {key:'decisorNome',label:'Nome do Decisor'},
    {key:'decisorCargo',label:'Cargo'},
    {key:'decisorTel',label:'Telefone do Responsável'},
    {key:'decisorWhats',label:'WhatsApp do Responsável'},
    {key:'decisorEmail',label:'E-mail do Responsável'},
    {key:'melhorHorario',label:'Melhor Horário'},
  ]},
  {group:'Google Meu Negócio (GBP)', items:[
    {key:'gbp.reivindicado',label:'Perfil Reivindicado?'},
    {key:'gbp.categoriaPrincipal',label:'Categoria Principal'},
    {key:'gbp.palavraChave',label:'Palavra-chave Principal'},
    {key:'gbp.posicaoAtual',label:'Posição Atual'},
    {key:'gbp.volumeBuscas',label:'Volume de Buscas'},
    {key:'gbp.qtdAvaliacoes',label:'Qtd. de Avaliações'},
    {key:'gbp.notaMedia',label:'Nota Média'},
    {key:'gbp.qtdFotos',label:'Qtd. de Fotos'},
    {key:'gbp.ultimaAtualizacaoFotos',label:'Última Atualização de Fotos'},
    {key:'gbp.concorrentes',label:'Posição/Concorrentes Diretos'},
    {key:'gbp.observacoes',label:'Observações (GBP)'},
  ]},
  {group:'Site / SEO', items:[
    {key:'site.temSite',label:'Já tem site?'},
    {key:'site.responsivo',label:'Responsivo?'},
    {key:'site.ssl',label:'Tem SSL?'},
    {key:'site.velocidade',label:'Velocidade do Site'},
    {key:'site.otimizadoSeo',label:'Otimizado p/ SEO?'},
    {key:'site.palavrasChave',label:'Palavras-chave Alvo'},
    {key:'site.observacoes',label:'Observações (Site/SEO)'},
  ]},
  {group:'Comercial', items:[
    {key:'comercial.produtos',label:'Produtos de Interesse'},
    {key:'comercial.precos.gbp.nivel',label:'GBP — Nível do Serviço'},
    {key:'comercial.precos.gbp.valor',label:'GBP — Valor de Entrada/Único'},
    {key:'comercial.precos.gbp.mensalidade',label:'GBP — Mensalidade'},
    {key:'comercial.precos.site.valor',label:'Site — Valor'},
    {key:'comercial.precos.site.mensalidade',label:'Site — Mensalidade'},
    {key:'comercial.precos.seo.valor',label:'SEO — Valor'},
    {key:'comercial.precos.seo.mensalidade',label:'SEO — Mensalidade'},
    {key:'comercial.precos.planejamento.valor',label:'Planejamento — Valor'},
    {key:'comercial.dataProposta',label:'Data da Proposta'},
    {key:'comercial.statusProposta',label:'Status da Proposta'},
    {key:'comercial.formaPagamento',label:'Forma de Pagamento'},
    {key:'comercial.dataFechamento',label:'Data de Fechamento'},
  ]},
];

const IMPORT_ALIASES = {
  nome:['nome','empresa','razao social','nome da empresa','nome empresa'],
  nicho:['nicho','segmento','ramo','area'],
  porte:['porte'],
  cidade:['cidade'],
  estado:['estado','uf'],
  tel1:['telefone 1','telefone1','fone 1','tel 1','telefone'],
  tel2:['telefone 2','telefone2','fone 2','tel 2'],
  tel3:['telefone 3','telefone3','fone 3','tel 3'],
  whatsapp:['whatsapp','whats','zap'],
  email:['email','e mail'],
  siteAtual:['site atual','site'],
  linkGoogle:['link do perfil google','perfil google','link google','gbp','google meu negocio'],
  linkInstagram:['instagram','insta'],
  linkFacebook:['facebook','face'],
  origemLead:['origem','origem do lead','como conheceu'],
  arquivoOrigem:['planilha','arquivo','lista','planilha de origem','arquivo de origem','origem do contato'],
  prioridade:['prioridade','score'],
  statusFunil:['status','etapa','funil','status funil'],
  decisorNome:['nome decisor','decisor','responsavel','nome do responsavel','contato'],
  decisorCargo:['cargo'],
  decisorTel:['telefone do responsavel','telefone responsavel','tel responsavel'],
  decisorWhats:['whatsapp do responsavel','whatsapp responsavel'],
  decisorEmail:['email do responsavel','e mail do responsavel','email responsavel'],
  melhorHorario:['melhor horario','horario'],
  'gbp.reivindicado':['perfil reivindicado','reivindicado'],
  'gbp.categoriaPrincipal':['categoria principal','categoria'],
  'gbp.palavraChave':['palavra chave principal','palavra chave','palavra-chave'],
  'gbp.posicaoAtual':['posicao atual','posicao'],
  'gbp.volumeBuscas':['volume de buscas','volume buscas'],
  'gbp.qtdAvaliacoes':['quantidade de avaliacoes','qtd avaliacoes','avaliacoes'],
  'gbp.notaMedia':['nota media no google','nota media','nota'],
  'gbp.qtdFotos':['quantidade de fotos','qtd fotos','fotos'],
  'gbp.ultimaAtualizacaoFotos':['ultima atualizacao fotos','ultima atualizacao'],
  'gbp.concorrentes':['concorrentes diretos','concorrentes','posicao dos concorrentes','posicao concorrentes','posicao concorrentes diretos'],
  'gbp.observacoes':['observacoes gbp','observacoes google','obs gbp'],
  'site.temSite':['tem site','possui site'],
  'site.responsivo':['responsivo','mobile'],
  'site.ssl':['ssl','https'],
  'site.velocidade':['velocidade do site','velocidade'],
  'site.otimizadoSeo':['otimizado para seo','otimizado seo','seo'],
  'site.palavrasChave':['palavras chave alvo','palavras chave'],
  'site.observacoes':['observacoes site','observacoes seo','obs site'],
  'comercial.produtos':['produto de interesse','pacote de interesse','produtos','pacote'],
  'comercial.precos.gbp.nivel':['nivel gbp','nivel do servico gbp','nivel do servico'],
  'comercial.precos.gbp.valor':['valor gbp','valor de entrada gbp','gbp valor'],
  'comercial.precos.gbp.mensalidade':['mensalidade gbp','gbp mensalidade'],
  'comercial.precos.site.valor':['valor site','valor criacao de site'],
  'comercial.precos.site.mensalidade':['mensalidade site'],
  'comercial.precos.seo.valor':['valor seo'],
  'comercial.precos.seo.mensalidade':['mensalidade seo'],
  'comercial.precos.planejamento.valor':['valor planejamento','valor planejamento estrategico'],
  'comercial.dataProposta':['data da proposta enviada','data da proposta','data proposta'],
  'comercial.statusProposta':['status da proposta','status proposta'],
  'comercial.formaPagamento':['forma de pagamento','forma pagamento'],
  'comercial.dataFechamento':['data de fechamento','data fechamento'],
};

function normalizeStr(s){
  return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}

function autoGuessMapping(headers){
  const normHeaders = headers.map(normalizeStr);
  const mapping = {};
  IMPORT_FIELDS.forEach(g=>g.items.forEach(f=>{
    const aliases = (IMPORT_ALIASES[f.key]||[normalizeStr(f.label)]).map(normalizeStr);
    let foundIdx = -1;
    for(let i=0;i<normHeaders.length;i++){
      if(!normHeaders[i]) continue;
      if(aliases.some(a=> normHeaders[i]===a || normHeaders[i].includes(a))){ foundIdx=i; break; }
    }
    mapping[f.key] = foundIdx;
  }));
  return mapping;
}

function setNested(obj, path, value){
  const parts = path.split('.');
  let cur = obj;
  for(let i=0;i<parts.length-1;i++){ cur = cur[parts[i]]; }
  cur[parts[parts.length-1]] = value;
}

function handleImportFile(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(evt){
    try{
      const data = new Uint8Array(evt.target.result);
      const wb = XLSX.read(data, {type:'array'});
      const sheetName = wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, {header:1, defval:'', raw:false});
      if(!rows || rows.length<2){ showToast('Não encontrei linhas de dados nessa planilha.'); return; }
      const headers = rows[0].map(h=>String(h||'').trim());
      const dataRows = rows.slice(1).filter(r=>r.some(cell=>String(cell).trim()!==''));
      if(dataRows.length===0){ showToast('A planilha não tem linhas preenchidas.'); return; }
      importState = { headers, rows:dataRows, mapping: autoGuessMapping(headers), fileName:file.name, showPreview:false };
      render();
    }catch(err){
      showToast('Não consegui ler esse arquivo. Confira se é .xlsx, .xls ou .csv.');
    }
  };
  reader.readAsArrayBuffer(file);
}

function cancelImport(){
  importState = { headers:[], rows:[], mapping:{}, fileName:'', showPreview:false };
  render();
}

function togglePreview(){
  importState.showPreview = !importState.showPreview;
  render();
}

async function confirmImport(){
  const skipDup = document.getElementById('import-skip-dup') ? document.getElementById('import-skip-dup').checked : true;
  let created=0, skipped=0, noName=0;
  const newOnes = [];
  importState.rows.forEach(row=>{
    const obj = emptyCompany();
    Object.keys(importState.mapping).forEach(key=>{
      const idx = importState.mapping[key];
      if(idx===undefined || idx<0) return;
      let val = row[idx];
      if(val===undefined || val===null) val='';
      val = String(val).trim();
      if(!val) return;
      if(key==='comercial.produtos'){
        const arr = val.split(/[,;/]/).map(s=>s.trim()).filter(Boolean);
        setNested(obj,key,arr);
      } else {
        setNested(obj,key,val);
      }
    });
    if(!obj.nome || !obj.nome.trim()){ noName++; return; }
    if(!obj.arquivoOrigem){
      obj.arquivoOrigem = (importState.fileName||'').replace(/\.(xlsx|xls|csv)$/i,'');
    }
    if(!obj.statusFunil || !STATUS_OPTS.includes(obj.statusFunil)) obj.statusFunil = 'Prospectando';
    if(!obj.prioridade || !['Alta','Média','Baixa'].includes(obj.prioridade)) obj.prioridade = 'Média';
    if(skipDup && companies.some(c=>c.nome.trim().toLowerCase()===obj.nome.trim().toLowerCase())){ skipped++; return; }
    companies.push(obj);
    newOnes.push(obj);
    created++;
  });
  importState = { headers:[], rows:[], mapping:{}, fileName:'', showPreview:false };
  currentView = 'empresas';
  render();
  const novosNichos = newOnes.map(c=>c.nicho).filter(Boolean).filter(n=>!NICHOS.some(existing=>existing.toLowerCase()===n.toLowerCase()));
  if(novosNichos.length){
    const uniqueNovos = [...new Set(novosNichos.map(n=>n.trim()))];
    NICHOS = sortAlpha([...NICHOS, ...uniqueNovos]);
    saveNichos();
  }
  showToast(`Enviando ${created} empresa(s) para o Firestore...`);
  await saveCompaniesBatch(newOnes);
  let msg = `${created} empresa${created===1?'':'s'} importada${created===1?'':'s'}.`;
  if(skipped) msg += ` ${skipped} ignorada${skipped===1?'':'s'} (já existiam).`;
  if(noName) msg += ` ${noName} sem nome, ignorada${noName===1?'':'s'}.`;
  showToast(msg);
}

/* ---------------- MIGRAÇÃO DE STATUS (v1.18) ----------------
   Converte os status antigos (Lead, Contato Feito, etc.) para os 4 novos
   status fixos, apenas na primeira vez que cada usuário abrir o sistema
   nesta versão. Um documento-flag em settings/statusMigrationV118 garante
   que a migração roda uma única vez por usuário (inclusive contas
   simuladas pelo admin, já que cada uma tem sua própria flag). Não exclui
   empresas, não altera nenhum outro campo — só statusFunil. */
async function migrateStatusFunilOnce(uidAlvo, list){
  if(!uidAlvo) return;
  const flagRef = db.collection('users').doc(uidAlvo).collection('settings').doc('statusMigrationV118');
  try{
    const flagSnap = await flagRef.get();
    if(flagSnap.exists) return; // já migrado antes — não roda de novo
  }catch(e){ console.error(e); return; }

  const changed = [];
  list.forEach(c=>{
    const novoStatus = migrateStatusValue(c.statusFunil);
    if(novoStatus !== c.statusFunil){
      c.statusFunil = novoStatus;
      changed.push(c);
    }
  });

  try{
    if(changed.length) await saveCompaniesBatch(changed);
    await flagRef.set({done:true, migratedAt:new Date().toISOString(), count:changed.length});
  }catch(e){ console.error(e); }

  console.log(`[Migração v1.18] ${changed.length} empresa(s) migrada(s) para os novos status.`);
}

async function loadCompaniesFromFirestore(){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{
    const colRef = db.collection('users').doc(uidAlvo).collection('companies');
    const snap = await colRef.get();
    const list = [];
    snap.forEach(docSnap=>{
      const data = docSnap.data();
      data.id = docSnap.id; // garante que o id local bate com o id do documento
      list.push(normalizeCompany(data));
    });
    await migrateStatusFunilOnce(uidAlvo, list);
    list.sort((a,b)=> (b.createdAt||'').localeCompare(a.createdAt||''));
    companies = list;
    if(NICHOS.length===0){
      const bootstrap = sortAlpha(getDistinct('nicho'));
      if(bootstrap.length){ NICHOS = bootstrap; saveNichos(); }
    }
  }catch(e){
    console.error(e);
    showToast('Não foi possível carregar os dados do Firestore.');
    companies = [];
  }
  render();
}

async function saveCompanyDoc(company){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{
    const ref = db.collection('users').doc(uidAlvo).collection('companies').doc(company.id);
    await ref.set(company);
  }catch(e){
    console.error(e);
    showToast('Erro ao salvar no Firestore. Tente novamente.');
  }
}

async function deleteCompanyDoc(id){
  const uidAlvo = effectiveUid();
  if(!uidAlvo) return;
  try{
    const ref = db.collection('users').doc(uidAlvo).collection('companies').doc(id);
    await ref.delete();
  }catch(e){
    console.error(e);
    showToast('Erro ao excluir no Firestore.');
  }
}

async function saveCompaniesBatch(list){
  const uidAlvo = effectiveUid();
  if(!uidAlvo || list.length===0) return;
  try{
    const chunkSize = 400;
    for(let i=0;i<list.length;i+=chunkSize){
      const chunk = list.slice(i, i+chunkSize);
      const batch = db.batch();
      const colRef = db.collection('users').doc(uidAlvo).collection('companies');
      chunk.forEach(company=>{
        batch.set(colRef.doc(company.id), company);
      });
      await batch.commit();
    }
  }catch(e){
    console.error(e);
    showToast('Erro ao importar para o Firestore.');
  }
}

function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2200);
}

/* ---------------- HELPERS ---------------- */
function uid(){ return 'id_'+Math.random().toString(36).slice(2,10)+Date.now().toString(36); }
function emptyCompany(){
  return {
    id: uid(), createdAt: new Date().toISOString(),
    nome:'', nicho:'', cidade:'', estado:'', tel1:'', tel2:'', tel3:'',
    whatsapp:'', email:'', siteAtual:'', linkGoogle:'', linkInstagram:'', linkFacebook:'',
    origemLead:'', origemLeadOutro:'', arquivoOrigem:'', porte:'', prioridade:'Média',
    decisorNome:'', decisorCargo:'', decisorTel:'', decisorWhats:'', decisorEmail:'', melhorHorario:'', observacoesContato:'',
    statusFunil:'Prospectando',
    gbp:{reivindicado:'', posicaoAtual:'', palavraChave:'', qtdAvaliacoes:'', notaMedia:'', qtdFotos:'', ultimaAtualizacaoFotos:'', categoriaPrincipal:'', concorrentes:'', volumeBuscas:'', observacoes:''},
    site:{temSite:'', responsivo:'', ssl:'', velocidade:'', otimizadoSeo:'', palavrasChave:'', observacoes:''},
    comercial:{
      produtos:[],
      precos:{
        gbp:{nivel:'', valor:'', mensalidade:''},
        site:{valor:'', mensalidade:''},
        seo:{valor:'', mensalidade:''},
        planejamento:{valor:''}
      },
      dataProposta:'', statusProposta:'', formaPagamento:'', dataFechamento:''
    },
    historico: []
  };
}

/* Preenche, em qualquer empresa vinda do Firestore (mesmo cadastrada em
   versões antigas do sistema, antes de campos como "precos" existirem),
   toda a estrutura que as telas atuais esperam encontrar — sem isso,
   abrir uma empresa "antiga" quebrava silenciosamente porque o código
   tentava ler, por exemplo, comercial.precos.gbp.nivel e esse caminho
   nem existia no documento salvo. */
function normalizeCompany(raw){
  raw = raw || {};
  const base = emptyCompany();
  const merged = Object.assign({}, base, raw);
  merged.gbp = Object.assign({}, base.gbp, raw.gbp||{});
  merged.site = Object.assign({}, base.site, raw.site||{});
  const rawComercial = raw.comercial || {};
  const rawPrecos = rawComercial.precos || {};
  merged.comercial = Object.assign({}, base.comercial, rawComercial);
  merged.comercial.produtos = Array.isArray(rawComercial.produtos) ? rawComercial.produtos : [];
  merged.comercial.precos = {
    gbp: Object.assign({}, base.comercial.precos.gbp, rawPrecos.gbp||{}),
    site: Object.assign({}, base.comercial.precos.site, rawPrecos.site||{}),
    seo: Object.assign({}, base.comercial.precos.seo, rawPrecos.seo||{}),
    planejamento: Object.assign({}, base.comercial.precos.planejamento, rawPrecos.planejamento||{}),
  };
  merged.historico = Array.isArray(raw.historico) ? raw.historico : [];
  merged.id = raw.id || base.id;
  merged.createdAt = raw.createdAt || base.createdAt;
  return merged;
}


/* dateStr pode vir só com data ("YYYY-MM-DD") ou com data+hora
   ("YYYY-MM-DDTHH:MM", formato do input datetime-local). datePartOf
   sempre devolve só a parte "YYYY-MM-DD", pra cálculos de dia. */
function datePartOf(dateStr){ return dateStr ? dateStr.slice(0,10) : dateStr; }
function timePartOf(dateStr){ return (dateStr && dateStr.length>10) ? dateStr.slice(11,16) : ''; }

function daysDiff(dateStr){
  if(!dateStr) return 0;
  const today = new Date(); today.setHours(0,0,0,0);
  const d = new Date(datePartOf(dateStr)+'T00:00:00');
  return Math.round((d-today)/86400000);
}

function fmtDate(dateStr){
  if(!dateStr) return '—';
  const [y,m,d] = datePartOf(dateStr).split('-');
  return `${d}/${m}/${y}`;
}

/* Formata data+hora no padrão "20/07/2026 - 14:30". Se não houver hora
   registrada (registros antigos, só com data), mostra só a data. */
function fmtDateTime(dateStr){
  if(!dateStr) return '—';
  const time = timePartOf(dateStr);
  return time ? `${fmtDate(dateStr)} - ${time}` : fmtDate(dateStr);
}

/* Registros antigos guardavam só "YYYY-MM-DD" (sem hora). Um input
   datetime-local não aceita esse formato como value, então completamos
   com "T00:00" só para exibir/editar — sem isso, o campo apareceria em
   branco e um "Salvar" sem alterações apagaria a data por engano. */
function toDateTimeLocalValue(str){
  if(!str) return '';
  return str.length<=10 ? str+'T00:00' : str;
}

/* Valor padrão (agora, no fuso local) para os campos datetime-local. */
function nowLocalDateTimeStr(){
  const d = new Date();
  const pad = n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* Data (YYYY-MM-DD) no fuso horário LOCAL do usuário — nunca usar
   toISOString() pra isso, porque toISOString() converte pra UTC e,
   pra fusos negativos (Brasil, por exemplo), pode devolver "amanhã"
   dependendo da hora do dia, fazendo "hoje" nunca bater com nada. */
function localDateStr(d){
  d = d || new Date();
  const pad = n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

/* Registro de histórico mais recente de uma empresa, pela Data do
   Contato (mais novo primeiro). */
function latestHistoricoOf(c){
  if(!c.historico || !c.historico.length) return null;
  return c.historico.slice().sort((a,b)=> (b.data||'').localeCompare(a.data||''))[0];
}

/* Só o histórico MAIS RECENTE de cada empresa conta como "ação pendente"
   pros cartões de indicadores e pros tickets do Painel. Se esse último
   contato não tiver Data da Próxima Ação (ou já estiver marcado como
   Concluído/Cancelado), a empresa simplesmente não aparece — mesmo que
   um contato mais antigo, já superado, ainda tivesse uma ação marcada
   como pendente. Isso evita a mesma empresa aparecer em vários cartões
   de dias diferentes por causa de históricos antigos. */
function getCompanyPendingAction(c){
  const h = latestHistoricoOf(c);
  if(!h || !h.dataProximaAcao) return null;
  const status = h.statusProximaAcao || 'Pendente';
  if(status!=='Pendente') return null;
  return { companyId:c.id, companyName:c.nome, historicoId:h.id, action:h.proximaAcao, date:h.dataProximaAcao, produtos: (c.comercial && c.comercial.produtos) || [] };
}

function allPendingActions(){
  const list = [];
  companies.forEach(c=>{
    const p = getCompanyPendingAction(c);
    if(p) list.push(p);
  });
  list.sort((a,b)=> a.date.localeCompare(b.date));
  return list;
}

/* ---------------- RENDER: SHELL ---------------- */
function render(){
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active', b.dataset.view===currentView));
  const main = document.getElementById('main');
  if(currentView==='dashboard') main.innerHTML = renderDashboard();
  else if(currentView==='empresas') main.innerHTML = renderEmpresas();
  else if(currentView==='pipeline') main.innerHTML = renderPipeline();
  else if(currentView==='relatorios'){ main.innerHTML = renderRelatorios(); }
  else if(currentView==='importar') main.innerHTML = renderImportar();
  attachMainEvents();
  if(currentView==='relatorios') initReportsCharts();
}

/* ---------------- IMPORTAR (view) ---------------- */
function renderImportar(){
  return `
  <div class="topbar">
    <div><div class="page-title">Importar Planilha</div><div class="page-sub">Traga suas prospecções do Excel — sem precisar preencher tudo</div></div>
  </div>
  ${importState.headers.length===0 ? renderImportUpload() : renderImportMapping()}
  `;
}

function renderImportUpload(){
  return `<div class="import-box">
    <div class="dropzone">
      <div style="font-size:13px;color:var(--text);font-weight:600;margin-bottom:4px;">Selecione o arquivo</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">.xlsx, .xls ou .csv</div>
      <input type="file" id="importFile" accept=".xlsx,.xls,.csv">
    </div>
    <div class="import-note">
      Não tem problema se a planilha não tiver todos os campos. No próximo passo você indica qual coluna da sua planilha corresponde a cada campo do CRM — o que não existir na planilha, fica em branco e você completa depois.
    </div>
  </div>`;
}

function renderImportMapping(){
  return `<div class="import-box" style="max-width:680px;">
    <div class="import-meta">
      <div><div class="fn">${escapeHtml(importState.fileName)}</div><div class="cnt">${importState.rows.length} linha(s) de dados encontrada(s)</div></div>
      <button class="btn btn-ghost btn-sm" onclick="cancelImport()">Trocar arquivo</button>
    </div>
    <div class="import-note" style="margin-bottom:16px;">Já tentei adivinhar o mapeamento pelo nome das suas colunas. Confira e ajuste o que precisar — campos deixados em "não importar" ficam em branco no CRM.</div>
    ${IMPORT_FIELDS.map(g=>`
      <div class="map-group">
        <h4>${g.group}</h4>
        ${g.items.map(f=>{
          const val = importState.mapping[f.key];
          const isMapped = val!==undefined && val>=0;
          return `<div class="map-row">
            <label>${f.label}</label>
            <select data-map="${f.key}" class="${isMapped?'mapped':''}">
              <option value="-1">— não importar —</option>
              ${importState.headers.map((h,i)=>`<option value="${i}" ${val===i?'selected':''}>${escapeHtml(h||('Coluna '+(i+1)))}</option>`).join('')}
            </select>
          </div>`;
        }).join('')}
      </div>
    `).join('')}

    <button class="btn btn-ghost btn-sm" onclick="togglePreview()">${importState.showPreview?'Ocultar prévia':'Ver prévia das 3 primeiras linhas'}</button>
    ${importState.showPreview ? renderImportPreview() : ''}

    <div class="checkbox-row" style="margin:18px 0 4px 0;">
      <input type="checkbox" id="import-skip-dup" checked>
      <label for="import-skip-dup" style="font-size:12.5px;color:var(--muted);">Pular empresas com nome já cadastrado no CRM</label>
    </div>
    <div class="import-actions">
      <button class="btn btn-primary" onclick="confirmImport()">Importar ${importState.rows.length} empresa(s)</button>
      <button class="btn btn-ghost" onclick="cancelImport()">Cancelar</button>
    </div>
  </div>`;
}

function renderImportPreview(){
  const mappedFields = [];
  IMPORT_FIELDS.forEach(g=>g.items.forEach(f=>{ if(importState.mapping[f.key]>=0) mappedFields.push(f); }));
  if(mappedFields.length===0) return '<div class="empty-state">Nenhum campo mapeado ainda.</div>';
  const sampleRows = importState.rows.slice(0,3);
  return `<table class="preview-table"><thead><tr>${mappedFields.map(f=>`<th>${f.label}</th>`).join('')}</tr></thead>
  <tbody>
    ${sampleRows.map(row=>`<tr>${mappedFields.map(f=>{
      const idx = importState.mapping[f.key];
      return `<td>${escapeHtml(row[idx]!==undefined?row[idx]:'')}</td>`;
    }).join('')}</tr>`).join('')}
  </tbody></table>`;
}

/* ---------------- DASHBOARD ---------------- */
/* ---------------- BUSCA & FILTROS (compartilhados) ---------------- */
function getDistinct(field){
  return [...new Set(companies.map(c=>c[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
}
function applyCompanyFilters(list){
  return list.filter(c=>{
    const haystack = (c.nome+' '+c.nicho+' '+c.cidade+' '+(c.decisorNome||'')).toLowerCase();
    const matchSearch = !searchTerm || haystack.includes(searchTerm.toLowerCase());
    const matchStatus = !filterStatus || c.statusFunil===filterStatus;
    const matchPrio = !filterPrio || c.prioridade===filterPrio;
    const matchNicho = !filterNicho || c.nicho===filterNicho;
    const matchCidade = !filterCidade || c.cidade===filterCidade;
    const matchProduto = !filterProduto || ((c.comercial && c.comercial.produtos)||[]).includes(filterProduto);
    const matchSemAcao = !filterSemAcao || !getCompanyPendingAction(c);
    return matchSearch && matchStatus && matchPrio && matchNicho && matchCidade && matchProduto && matchSemAcao;
  });
}
function hasActiveFilters(){
  return !!(searchTerm || filterStatus || filterPrio || filterNicho || filterCidade || filterProduto || filterSemAcao);
}
function renderFilterBar(){
  return `<div class="filters">
    <input type="text" id="searchInput" placeholder="Buscar por nome da empresa ou do decisor..." value="${escapeAttr(searchTerm)}">
    <select id="nichoFilter">
      <option value="">Todo nicho</option>
      ${getDistinct('nicho').map(n=>`<option value="${escapeAttr(n)}" ${filterNicho===n?'selected':''}>${escapeHtml(n)}</option>`).join('')}
    </select>
    <select id="cidadeFilter">
      <option value="">Toda cidade</option>
      ${getDistinct('cidade').map(c=>`<option value="${escapeAttr(c)}" ${filterCidade===c?'selected':''}>${escapeHtml(c)}</option>`).join('')}
    </select>
    <select id="produtoFilter">
      <option value="">Todo produto</option>
      ${PRODUTOS.map(p=>`<option value="${escapeAttr(p)}" ${filterProduto===p?'selected':''}>${p}</option>`).join('')}
    </select>
    <select id="statusFilter">
      <option value="">Todos os status</option>
      ${STATUS_OPTS.map(s=>`<option value="${s}" ${filterStatus===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <select id="prioFilter">
      <option value="">Toda prioridade</option>
      <option value="Alta" ${filterPrio==='Alta'?'selected':''}>Alta</option>
      <option value="Média" ${filterPrio==='Média'?'selected':''}>Média</option>
      <option value="Baixa" ${filterPrio==='Baixa'?'selected':''}>Baixa</option>
    </select>
    <label class="checkbox-filter"><input type="checkbox" id="semAcaoFilter" ${filterSemAcao?'checked':''}> Sem próxima ação</label>
    ${hasActiveFilters()?'<button class="btn btn-ghost btn-sm" onclick="clearFilters()">Limpar filtros</button>':''}
  </div>`;
}
function clearFilters(){
  searchTerm=''; filterStatus=''; filterPrio=''; filterNicho=''; filterCidade=''; filterProduto=''; filterSemAcao=false;
  render();
}

function renderDashboard(){
  const pending = allPendingActions();
  const overdue = pending.filter(p=>daysDiff(p.date)<0);
  const today = pending.filter(p=>daysDiff(p.date)===0);
  const clientes = companies.filter(c=>c.statusFunil==='Cliente').length;
  const emNegociacao = companies.filter(c=>c.statusFunil==='Em Negociação').length;

  const upcoming = pending.filter(p=>daysDiff(p.date)<=3);

  // Resumo das ligações feitas hoje, por resultado — para o controle diário.
  const hojeStr = localDateStr();
  const ligacoesHoje = getAllHistoricoFlat().filter(h=> h.tipo==='Ligação' && datePartOf(h.data)===hojeStr);
  const resultadosHoje = {};
  RESULTADOS.forEach(r=> resultadosHoje[r]=0);
  let semResultadoHoje = 0;
  ligacoesHoje.forEach(h=>{
    if(h.resultado && resultadosHoje[h.resultado]!==undefined) resultadosHoje[h.resultado]++;
    else semResultadoHoje++;
  });

  // Agrupa os tickets por "dias de atraso/antecedência" (dd), pra mostrar
  // todas as empresas daquele grupo dentro de um único cartão.
  const groups = {};
  upcoming.forEach(p=>{
    const dd = daysDiff(p.date);
    if(!groups[dd]) groups[dd] = [];
    groups[dd].push(p);
  });
  const ddKeys = Object.keys(groups).map(Number).sort((a,b)=>a-b);

  const filtering = hasActiveFilters();
  const companyList = filtering
    ? applyCompanyFilters(companies)
    : companies.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,15);

  return `
  <div class="topbar">
    <div><div class="page-title">Painel</div><div class="page-sub">Visão geral da sua rota de prospecção</div></div>
    <button class="btn btn-primary" onclick="openModal(null)">+ Nova Empresa</button>
  </div>
  <div class="kpi-row">
    <div class="kpi kpi-click" onclick="openKpiList('empresas')"><div class="lbl">Empresas</div><div class="val">${companies.length}</div></div>
    <div class="kpi kpi-click" onclick="openKpiList('atrasadas')"><div class="lbl">Ações atrasadas</div><div class="val danger">${overdue.length}</div></div>
    <div class="kpi kpi-click" onclick="openKpiList('hoje')"><div class="lbl">Ações hoje</div><div class="val accent">${today.length}</div></div>
    <div class="kpi kpi-click" onclick="openKpiList('clientes')"><div class="lbl">Clientes</div><div class="val teal">${clientes}</div></div>
    <div class="kpi kpi-click" onclick="openKpiList('negociacao')"><div class="lbl">Em Negociação</div><div class="val">${emNegociacao}</div></div>
  </div>

  <div class="section-label">Ligações de hoje <span style="color:var(--muted);font-weight:400;text-transform:none;letter-spacing:0;">— total: ${ligacoesHoje.length}</span></div>
  ${ligacoesHoje.length===0 ? '<div class="empty-state">Nenhuma ligação registrada hoje ainda.</div>' : `
  <div class="calls-summary-row">
    ${RESULTADOS.map(r=> resultadosHoje[r]>0 ? `<div class="call-stat"><div class="call-stat-val">${resultadosHoje[r]}</div><div class="call-stat-lbl">${r}</div></div>` : '').join('')}
    ${semResultadoHoje>0 ? `<div class="call-stat"><div class="call-stat-val">${semResultadoHoje}</div><div class="call-stat-lbl">Sem resultado marcado</div></div>` : ''}
  </div>`}

  <div class="section-label">Próximas ações — atrasadas e nos próximos 3 dias</div>
  ${ddKeys.length===0 ? '<div class="empty-state">Nenhuma ação pendente próxima. Registre uma prospecção em uma empresa para começar.</div>' :
  `<div class="ticket-grid">
    ${ddKeys.map(dd=>{
      const items = groups[dd].slice().sort((a,b)=>a.date.localeCompare(b.date));
      const cls = dd<0?'overdue':dd===0?'today':'soon';
      const tag = dd<0?`${Math.abs(dd)} dia${Math.abs(dd)===1?'':'s'} atrasado`:dd===0?'Hoje':`Em ${dd} dia${dd===1?'':'s'}`;
      return `<div class="ticket ${cls}">
        <div class="tdate"><span class="tag ${cls}" style="font-size:11.5px;">${tag}</span><span>${items.length} empresa${items.length===1?'':'s'}</span></div>
        <div class="ticket-companies">
          ${items.map(p=>`
            <div class="ticket-company-item" data-open-company="${escapeAttr(p.companyId)}">
              <div class="tcompany">${escapeHtml(p.companyName)}${timePartOf(p.date)?` <span class="mono" style="font-weight:500;color:var(--muted);font-size:11.5px;">· ${timePartOf(p.date)}</span>`:''}</div>
              <div class="taction">${escapeHtml(p.action||'Ação de follow-up')}</div>
            </div>
          `).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>`}

  <div class="section-label">${filtering ? `Resultado da busca (${companyList.length})` : 'Empresas recentes'}</div>
  ${renderFilterBar()}
  ${companies.length===0 ? '<div class="empty-state">Você ainda não cadastrou nenhuma empresa.</div>' :
    companyList.length===0 ? '<div class="empty-companies">Nenhuma empresa encontrada com esses filtros.</div>' :
    `<div class="scroll-table-wrap">${renderCompanyTable(companyList)}</div>`}
  ${(!filtering && companies.length>15) ? `<div style="text-align:center;margin-top:12px;"><button class="btn btn-ghost btn-sm" onclick="currentView='empresas';render();">Ver todas as ${companies.length} empresas →</button></div>` : ''}
  `;
}

/* ---------------- CARTÕES DE INDICADORES: lista completa ao clicar ---------------- */
function openKpiList(kind){
  let title, list;
  const pendingAll = allPendingActions();
  const withPending = (c)=>{
    const p = getCompanyPendingAction(c);
    return { id:c.id, nome:c.nome, sortKey: p?p.date:'9999-12-31', dateLabel: p?fmtDateTime(p.date):'Sem ação pendente' };
  };
  if(kind==='empresas'){
    title = 'Todas as Empresas';
    list = companies.map(withPending);
  } else if(kind==='atrasadas'){
    title = 'Ações Atrasadas';
    list = pendingAll.filter(p=>daysDiff(p.date)<0).map(p=>({ id:p.companyId, nome:p.companyName, sortKey:p.date, dateLabel: `${fmtDateTime(p.date)} · ${Math.abs(daysDiff(p.date))}d atrasado` }));
  } else if(kind==='hoje'){
    title = 'Ações Hoje';
    list = pendingAll.filter(p=>daysDiff(p.date)===0).map(p=>({ id:p.companyId, nome:p.companyName, sortKey:p.date, dateLabel: fmtDateTime(p.date) }));
  } else if(kind==='clientes'){
    title = 'Clientes';
    list = companies.filter(c=>c.statusFunil==='Cliente').map(withPending);
  } else if(kind==='negociacao'){
    title = 'Em Negociação';
    list = companies.filter(c=>c.statusFunil==='Em Negociação').map(withPending);
  } else return;

  list.sort((a,b)=> a.sortKey.localeCompare(b.sortKey));
  renderKpiListModal(title, list);
}

function renderKpiListModal(title, list){
  const modal = document.getElementById('kpiModal');
  modal.innerHTML = `
    <div class="modal-head">
      <h2>${escapeHtml(title)} <span class="mono" style="font-size:12px;color:var(--muted);font-weight:500;">(${list.length})</span></h2>
      <button class="modal-close" onclick="closeKpiList()">✕</button>
    </div>
    <div class="tab-content" style="padding:16px 24px 22px 24px;">
      ${list.length===0 ? '<div class="empty-state">Nenhuma empresa encontrada neste grupo.</div>' : `
        <div class="hist-list">
          ${list.map(item=>`
            <div class="hist-item" style="cursor:pointer;" data-open-company="${escapeAttr(item.id)}">
              <div class="hi-top">
                <span style="font-size:14px;font-weight:700;">${escapeHtml(item.nome||'(sem nome)')}</span>
                <span class="hi-date">${escapeHtml(item.dateLabel)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
    <div class="modal-foot" style="justify-content:flex-end;">
      <button class="btn btn-ghost" onclick="closeKpiList()">Fechar</button>
    </div>
  `;
  document.getElementById('kpiOverlay').classList.add('open');
}
function closeKpiList(){
  document.getElementById('kpiOverlay').classList.remove('open');
}


/* ---------------- EMPRESAS (list) ---------------- */
function renderEmpresas(){
  let list = applyCompanyFilters(companies);
  const selCount = selectedForSchedule.size;
  const amanha = new Date(); amanha.setDate(amanha.getDate()+1);
  const amanhaStr = localDateStr(amanha);
  return `
  <div class="topbar">
    <div><div class="page-title">Empresas</div><div class="page-sub">${companies.length} cadastradas</div></div>
    <button class="btn btn-primary" onclick="openModal(null)">+ Nova Empresa</button>
  </div>
  ${renderFilterBar()}
  ${selCount>0 ? `
  <div class="bulk-schedule-bar">
    <span><strong>${selCount}</strong> empresa${selCount===1?'':'s'} selecionada${selCount===1?'':'s'}</span>
    <label>Ligar em: <input type="date" id="bulkScheduleDate" value="${amanhaStr}"></label>
    <button class="btn btn-primary btn-sm" onclick="bulkScheduleCall()">Agendar ligação</button>
    <button class="btn btn-ghost btn-sm" onclick="clearSelection()">Limpar seleção</button>
  </div>` : ''}
  ${list.length===0 ? '<div class="empty-companies">Nenhuma empresa encontrada com esses filtros.</div>' : renderCompanyTable(list, {selectable:true})}
  `;
}

function clearSelection(){
  selectedForSchedule.clear();
  render();
}

async function bulkScheduleCall(){
  const dateInput = document.getElementById('bulkScheduleDate');
  const date = dateInput ? dateInput.value : '';
  if(!date){ showToast('Escolha uma data para a ligação.'); return; }
  if(selectedForSchedule.size===0) return;
  const ids = [...selectedForSchedule];
  const hoje = localDateStr();
  ids.forEach(id=>{
    const c = companies.find(x=>x.id===id);
    if(!c) return;
    c.historico.push({
      id: uid(),
      data: hoje,
      tipo: 'Ligação',
      whatsappNumero: '',
      resultado: 'Reagendado',
      descricao: 'Agendamento em lote — ligar para follow-up.',
      proximaAcao: 'Ligar para o cliente',
      dataProximaAcao: date,
      statusProximaAcao: 'Pendente'
    });
    saveCompanyDoc(c);
  });
  selectedForSchedule.clear();
  render();
  showToast(`${ids.length} empresa(s) agendada(s) para ${fmtDate(date)}.`);
}

function renderCompanyTable(list, opts){
  opts = opts || {};
  const withSelect = !!opts.selectable;
  return `<table>
    <thead><tr>${withSelect?'<th></th>':''}<th></th><th>Empresa</th><th>Nicho</th><th>Cidade</th><th>Produto</th><th>Status</th><th>Próxima ação</th><th></th></tr></thead>
    <tbody>
      ${list.map(c=>{
        const lastHist = latestHistoricoOf(c);
        const nextDate = lastHist ? lastHist.dataProximaAcao : '';
        const nextStatus = lastHist ? (lastHist.statusProximaAcao || 'Pendente') : '';
        const isOverdue = nextDate && nextStatus==='Pendente' && daysDiff(nextDate)<0;
        const produtos = (c.comercial && c.comercial.produtos) || [];
        return `<tr class="row-hover" data-open-company="${escapeAttr(c.id)}">
          ${withSelect?`<td><input type="checkbox" data-select-company="${escapeAttr(c.id)}" ${selectedForSchedule.has(c.id)?'checked':''}></td>`:''}
          <td><span class="prio prio-${(c.prioridade||'Média').toLowerCase()==='alta'?'alta':(c.prioridade==='Baixa'?'baixa':'media')}"></span></td>
          <td><strong>${escapeHtml(c.nome||'(sem nome)')}</strong></td>
          <td>${escapeHtml(c.nicho||'—')}</td>
          <td>${escapeHtml(c.cidade||'—')}${c.estado?'/'+escapeHtml(c.estado):''}</td>
          <td>${produtos.length? produtos.map(pr=>`<span class="mini-tag">${escapeHtml(pr)}</span>`).join(' ') : '<span style="color:var(--muted);font-size:12px">—</span>'}</td>
          <td><span class="pill ${STATUS_CLASS[c.statusFunil]||'pill-prospectando'}">${c.statusFunil}</span></td>
          <td>${nextDate? `<span class="mono" style="font-size:12px;${isOverdue?'color:var(--danger);font-weight:600;':''}">${fmtDateTime(nextDate)}</span>` : '<span style="color:var(--muted);font-size:12px">—</span>'}</td>
          <td><button class="btn btn-ghost btn-sm" data-delete-company="${escapeAttr(c.id)}">Excluir</button></td>
        </tr>`;
      }).join('')}
    </tbody>
  </table>`;
}

/* ---------------- PIPELINE (kanban) ---------------- */
function renderPipeline(){
  return `
  <div class="topbar">
    <div><div class="page-title">Pipeline</div><div class="page-sub">Empresas por etapa do funil</div></div>
    <button class="btn btn-primary" onclick="openModal(null)">+ Nova Empresa</button>
  </div>
  <div class="kanban">
    ${STATUS_OPTS.map(status=>{
      const items = companies.filter(c=>c.statusFunil===status);
      return `<div class="kcol">
        <div class="kcol-head"><span>${status}</span><span>${items.length}</span></div>
        <div class="kcol-body">
          ${items.map(c=>`<div class="kcard" data-open-company="${escapeAttr(c.id)}">
            <div class="kn">${escapeHtml(c.nome||'(sem nome)')}</div>
            <div class="kd">${escapeHtml(c.nicho||'')}</div>
          </div>`).join('') || '<div style="font-size:11px;color:var(--muted);padding:6px;">Vazio</div>'}
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------------- MODAL: COMPANY FORM ---------------- */
let sectionCollapsed = {};
let editingHistoricoId = null; // id do registro de histórico atualmente sendo editado (ou null)
let historicoListOpen = false; // controla se a lista de contatos já registrados aparece ou fica oculta

function openModal(id){
  editingId = id;
  sectionCollapsed = {basico:false, contato:true, gbp:true, site:true, comercial:true, historico:true};
  openCombo = null;
  editingHistoricoId = null;
  historicoListOpen = false;
  window.__draft = null;
  renderModal(true);
  document.getElementById('overlay').classList.add('open');
}
function closeModal(){
  document.getElementById('overlay').classList.remove('open');
  editingId = null;
  editingHistoricoId = null;
  historicoListOpen = false;
}

function getEditingCompany(){
  if(!editingId) return null;
  const found = companies.find(c=>c.id===editingId);
  return found ? normalizeCompany(found) : null;
}

const SECTIONS = [
  {key:'basico', label:'Empresa', title:'Dados da Empresa'},
  {key:'contato', label:'Contato', title:'Contato'},
  {key:'gbp', label:'GBP', title:'Google Meu Negócio (GBP)'},
  {key:'site', label:'Site / SEO', title:'Site / SEO'},
  {key:'comercial', label:'Comercial', title:'Comercial'},
];

function toggleSection(key){
  sectionCollapsed[key] = !sectionCollapsed[key];
  rerenderModalPreserveScroll();
}

function sectionHeader(key, title){
  const collapsed = !!sectionCollapsed[key];
  return `<h3 class="pane-title pane-title-toggle" onclick="toggleSection('${key}')">
    <span class="pane-chevron ${collapsed?'':'open'}">▸</span> ${title}
  </h3>`;
}

function renderModal(forceReload){
  const isNew = !editingId;
  if(forceReload || !window.__draft){
    const c = isNew ? emptyCompany() : getEditingCompany();
    if(!isNew && !c){ closeModal(); return; }
    window.__draft = isNew ? c : JSON.parse(JSON.stringify(c)); // work on a draft copy
  }

  const d = window.__draft;
  const modal = document.getElementById('modal');
  const paneFns = {basico:paneBasico, contato:paneContato, gbp:paneGbp, site:paneSite, comercial:paneComercial};
  modal.innerHTML = `
    <div class="modal-head">
      <h2>${isNew? 'Nova Empresa' : escapeHtml(d.nome||'Editar Empresa')}</h2>
      <button class="modal-close" onclick="attemptCloseModal()">✕</button>
    </div>
    <div class="tabs" id="quickNav">
      ${SECTIONS.map(s=>`<button class="tab" onclick="scrollToSection('${s.key}')">${s.label}</button>`).join('')}
      ${!isNew?`<button class="tab" onclick="scrollToSection('historico')">Histórico (${d.historico.length})</button>`:''}
    </div>
    <div class="tab-content" id="modalScrollArea">
      ${SECTIONS.map(s=>`
        <div class="section-block" id="sec-${s.key}">
          ${sectionHeader(s.key, s.title)}
          <div class="pane-body ${sectionCollapsed[s.key]?'collapsed':''}">${paneFns[s.key](d)}</div>
        </div>
      `).join('')}
      ${!isNew?`
        <div class="section-block" id="sec-historico">
          ${sectionHeader('historico', 'Histórico ('+d.historico.length+')')}
          <div class="pane-body ${sectionCollapsed['historico']?'collapsed':''}">${paneHistorico(d)}</div>
        </div>
      `:`
        <div class="section-block" id="sec-historico">
          ${sectionHeader('historico', 'Histórico')}
          <div class="pane-body ${sectionCollapsed['historico']?'collapsed':''}"><div class="empty-state">Salve a empresa primeiro para começar a registrar o histórico de contatos.</div></div>
        </div>
      `}
    </div>
    <div class="modal-foot">
      <div>${isNew?'':`<button class="btn btn-danger btn-sm" data-delete-company-close="${escapeAttr(d.id)}">Excluir empresa</button>`}</div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost" onclick="attemptCloseModal()">Fechar</button>
        <button class="btn btn-primary" onclick="saveCompanyForm()">${isNew?'Criar empresa':'Salvar alterações'}</button>
      </div>
    </div>
  `;
  attachModalEvents();
}

function scrollToSection(key){
  captureFormIntoDraft();
  sectionCollapsed[key] = false;
  renderModal();
  const el = document.getElementById('sec-'+key);
  if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
}

function rerenderModalPreserveScroll(){
  const scrollArea = document.getElementById('modalScrollArea');
  const scrollTop = scrollArea ? scrollArea.scrollTop : 0;
  captureFormIntoDraft();
  renderModal();
  const newScrollArea = document.getElementById('modalScrollArea');
  if(newScrollArea) newScrollArea.scrollTop = scrollTop;
}

function paneBasico(d){
  return `<div class="form-grid">
    <div class="field span2"><label>Nome da Empresa</label><input data-f="nome" value="${escapeAttr(d.nome)}"></div>
    ${comboField('nicho', 'Nicho', d.nicho)}
    <div class="field"><label>Porte</label>
      <select data-f="porte"><option value="">Selecione</option>
        ${['MEI','Pequena','Média','Grande'].map(o=>`<option ${d.porte===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Cidade</label><input data-f="cidade" value="${escapeAttr(d.cidade)}"></div>
    <div class="field"><label>Estado</label><input data-f="estado" value="${escapeAttr(d.estado)}" maxlength="2" placeholder="GO"></div>
    <div class="field"><label>Telefone 1</label><input data-f="tel1" value="${escapeAttr(d.tel1)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field"><label>Telefone 2</label><input data-f="tel2" value="${escapeAttr(d.tel2)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field"><label>Telefone 3</label><input data-f="tel3" value="${escapeAttr(d.tel3)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field"><label>WhatsApp</label><input data-f="whatsapp" value="${escapeAttr(d.whatsapp)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field span2"><label>E-mail</label><input data-f="email" value="${escapeAttr(d.email)}"></div>
    <div class="field span2">
      <label>Site Atual</label>
      <div class="field-link"><input data-f="siteAtual" id="f-siteAtual" value="${escapeAttr(d.siteAtual)}"><button type="button" class="link-open-btn" onclick="openUrlField('f-siteAtual')" title="Abrir link">↗</button></div>
    </div>
    <div class="field">
      <label>Link Perfil Google</label>
      <div class="field-link"><input data-f="linkGoogle" id="f-linkGoogle" value="${escapeAttr(d.linkGoogle)}"><button type="button" class="link-open-btn" onclick="openUrlField('f-linkGoogle')" title="Abrir link">↗</button></div>
    </div>
    <div class="field">
      <label>Link Instagram</label>
      <div class="field-link"><input data-f="linkInstagram" id="f-linkInstagram" value="${escapeAttr(d.linkInstagram)}"><button type="button" class="link-open-btn" onclick="openUrlField('f-linkInstagram')" title="Abrir link">↗</button></div>
    </div>
    <div class="field">
      <label>Link Facebook</label>
      <div class="field-link"><input data-f="linkFacebook" id="f-linkFacebook" value="${escapeAttr(d.linkFacebook)}"><button type="button" class="link-open-btn" onclick="openUrlField('f-linkFacebook')" title="Abrir link">↗</button></div>
    </div>
    ${comboField('origem', 'Origem do Lead', d.origemLead)}
    <div class="field" id="origemOutroWrap" style="${d.origemLead==='Outro'?'':'display:none;'}">
      <label>Qual outra origem?</label>
      <input data-f="origemLeadOutro" value="${escapeAttr(d.origemLeadOutro)}" placeholder="Ex: Panfletagem, Feira, Evento...">
    </div>
    <div class="field span2"><label>Arquivo / Lista de Origem</label><input data-f="arquivoOrigem" value="${escapeAttr(d.arquivoOrigem)}" placeholder="Preenchido automaticamente ao importar uma planilha"></div>
    <div class="field"><label>Prioridade</label>
      <select data-f="prioridade">
        ${['Alta','Média','Baixa'].map(o=>`<option ${d.prioridade===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Status no Funil</label>
      <select data-f="statusFunil">
        ${STATUS_OPTS.map(o=>`<option value="${o}" ${d.statusFunil===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
  </div>`;
}

function maskPhoneBR(v){
  v = (v||'').replace(/\D/g,'').slice(0,11);
  if(v.length > 10) return v.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
  if(v.length > 6) return v.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
  if(v.length > 2) return v.replace(/(\d{2})(\d{0,5})/, '($1) $2');
  if(v.length > 0) return v.replace(/(\d{0,2})/, '($1');
  return v;
}

function toggleOrigemOutro(sel){
  const wrap = document.getElementById('origemOutroWrap');
  if(wrap) wrap.style.display = sel.value==='Outro' ? '' : 'none';
}

function normalizeUrl(u){
  if(!u) return '';
  u = u.trim();
  if(!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u;
}
function openUrlField(id){
  const el = document.getElementById(id);
  if(!el || !el.value.trim()){ showToast('Nenhum link cadastrado neste campo.'); return; }
  window.open(normalizeUrl(el.value), '_blank', 'noopener');
}

function paneContato(d){
  return `<div class="form-grid">
    <div class="field span2"><label>Nome do Decisor</label><input data-f="decisorNome" value="${escapeAttr(d.decisorNome)}"></div>
    <div class="field"><label>Cargo</label><input data-f="decisorCargo" value="${escapeAttr(d.decisorCargo)}"></div>
    <div class="field"><label>Melhor Horário p/ Contato</label><input data-f="melhorHorario" value="${escapeAttr(d.melhorHorario)}" placeholder="Ex: manhã, após 14h..."></div>
    <div class="field"><label>Telefone do Responsável</label><input data-f="decisorTel" value="${escapeAttr(d.decisorTel)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field"><label>WhatsApp do Responsável</label><input data-f="decisorWhats" value="${escapeAttr(d.decisorWhats)}" oninput="this.value=maskPhoneBR(this.value)" placeholder="(99) 99999-9999"></div>
    <div class="field span2"><label>E-mail do Responsável</label><input data-f="decisorEmail" value="${escapeAttr(d.decisorEmail)}"></div>
    <div class="field span2"><label>Observações</label><textarea data-f="observacoesContato" placeholder="Qualquer detalhe útil sobre o contato...">${escapeHtml(d.observacoesContato)}</textarea></div>
  </div>`;
}

function paneGbp(d){
  const g = d.gbp;
  return `<div class="form-grid">
    <div class="field"><label>Perfil Reivindicado?</label>
      <select data-g="reivindicado"><option value="">Selecione</option>
        <option ${g.reivindicado==='Sim'?'selected':''}>Sim</option><option ${g.reivindicado==='Não'?'selected':''}>Não</option><option ${g.reivindicado==='Não sei'?'selected':''}>Não sei</option>
      </select>
    </div>
    <div class="field"><label>Categoria Principal no Google</label><input data-g="categoriaPrincipal" value="${escapeAttr(g.categoriaPrincipal)}"></div>
    <div class="field"><label>Palavra-chave Principal</label><input data-g="palavraChave" value="${escapeAttr(g.palavraChave)}"></div>
    <div class="field"><label>Posição Atual</label><input data-g="posicaoAtual" value="${escapeAttr(g.posicaoAtual)}" placeholder="Ex: 7ª posição"></div>
    <div class="field"><label>Volume de Buscas</label><input data-g="volumeBuscas" value="${escapeAttr(g.volumeBuscas)}"></div>
    <div class="field"><label>Qtd. de Avaliações</label><input data-g="qtdAvaliacoes" value="${escapeAttr(g.qtdAvaliacoes)}"></div>
    <div class="field"><label>Nota Média no Google</label><input data-g="notaMedia" value="${escapeAttr(g.notaMedia)}" placeholder="Ex: 4.3"></div>
    <div class="field"><label>Qtd. de Fotos</label><input data-g="qtdFotos" value="${escapeAttr(g.qtdFotos)}"></div>
    <div class="field"><label>Última Atualização de Fotos</label><input type="date" data-g="ultimaAtualizacaoFotos" value="${escapeAttr(g.ultimaAtualizacaoFotos)}"></div>
    <div class="field span2">
      <label>Posição/Concorrentes Diretos</label>
      <textarea data-g="concorrentes" placeholder="Ex: Vidros Ideal (2ª posição), Vidraçaria Center (3ª posição)">${escapeHtml(g.concorrentes)}</textarea>
    </div>
    <div class="field span2"><label>Observações</label><textarea data-g="observacoes" placeholder="Qualquer detalhe útil sobre o perfil no Google...">${escapeHtml(g.observacoes)}</textarea></div>
  </div>`;
}

function paneSite(d){
  const s = d.site;
  return `<div class="form-grid">
    <div class="field"><label>Já tem site?</label>
      <select data-s="temSite"><option value="">Selecione</option><option ${s.temSite==='Sim'?'selected':''}>Sim</option><option ${s.temSite==='Não'?'selected':''}>Não</option></select>
    </div>
    <div class="field"><label>Site é responsivo (mobile)?</label>
      <select data-s="responsivo"><option value="">Selecione</option><option ${s.responsivo==='Sim'?'selected':''}>Sim</option><option ${s.responsivo==='Não'?'selected':''}>Não</option></select>
    </div>
    <div class="field"><label>Tem SSL (https)?</label>
      <select data-s="ssl"><option value="">Selecione</option><option ${s.ssl==='Sim'?'selected':''}>Sim</option><option ${s.ssl==='Não'?'selected':''}>Não</option></select>
    </div>
    <div class="field"><label>Velocidade do Site</label><input data-s="velocidade" value="${escapeAttr(s.velocidade)}" placeholder="Ex: Lenta, boa, PageSpeed 45"></div>
    <div class="field"><label>Otimizado para SEO?</label>
      <select data-s="otimizadoSeo"><option value="">Selecione</option><option ${s.otimizadoSeo==='Sim'?'selected':''}>Sim</option><option ${s.otimizadoSeo==='Parcial'?'selected':''}>Parcial</option><option ${s.otimizadoSeo==='Não'?'selected':''}>Não</option></select>
    </div>
    <div class="field span2"><label>Palavras-chave Alvo</label><input data-s="palavrasChave" value="${escapeAttr(s.palavrasChave)}" placeholder="Separe por vírgula"></div>
    <div class="field span2"><label>Observações</label><textarea data-s="observacoes" placeholder="Qualquer detalhe útil sobre o site...">${escapeHtml(s.observacoes)}</textarea></div>
  </div>`;
}

function paneComercial(d){
  const co = d.comercial;
  const has = (p)=> co.produtos.includes(p);
  return `<div class="form-grid full">
    <div class="field">
      <label>Produtos de Interesse</label>
      <div class="chip-select">
        ${PRODUTOS.map(p=>`<div class="chip ${has(p)?'selected':''}" data-chip="${escapeAttr(p)}" onclick="toggleProduto(this)">${p}</div>`).join('')}
      </div>
    </div>
  </div>

  ${!has('Perfil Google (GBP)') ? '' : `
  <div class="price-block">
    <div class="price-block-title">Perfil Google (GBP)</div>
    <div class="form-grid">
      <div class="field"><label>Nível do Serviço</label>
        <select data-c="precos.gbp.nivel"><option value="">Selecione</option>
          ${GBP_NIVEIS.map(n=>`<option ${co.precos.gbp.nivel===n?'selected':''}>${n}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Valor de Entrada / Único (R$)</label><input data-c="precos.gbp.valor" value="${escapeAttr(co.precos.gbp.valor)}"></div>
      <div class="field"><label>Mensalidade (R$)</label><input data-c="precos.gbp.mensalidade" value="${escapeAttr(co.precos.gbp.mensalidade)}" placeholder="Deixe em branco se for Nível 1"></div>
    </div>
  </div>`}

  ${!has('Criação de Site') ? '' : `
  <div class="price-block">
    <div class="price-block-title">Criação de Site</div>
    <div class="form-grid">
      <div class="field"><label>Valor (R$)</label><input data-c="precos.site.valor" value="${escapeAttr(co.precos.site.valor)}"></div>
      <div class="field"><label>Mensalidade (R$)</label><input data-c="precos.site.mensalidade" value="${escapeAttr(co.precos.site.mensalidade)}" placeholder="Se houver"></div>
    </div>
  </div>`}

  ${!has('SEO') ? '' : `
  <div class="price-block">
    <div class="price-block-title">SEO</div>
    <div class="form-grid">
      <div class="field"><label>Valor (R$)</label><input data-c="precos.seo.valor" value="${escapeAttr(co.precos.seo.valor)}"></div>
      <div class="field"><label>Mensalidade (R$)</label><input data-c="precos.seo.mensalidade" value="${escapeAttr(co.precos.seo.mensalidade)}" placeholder="Se houver"></div>
    </div>
  </div>`}

  ${!has('Planejamento Estratégico') ? '' : `
  <div class="price-block">
    <div class="price-block-title">Planejamento Estratégico</div>
    <div class="form-grid">
      <div class="field"><label>Valor (R$)</label><input data-c="precos.planejamento.valor" value="${escapeAttr(co.precos.planejamento.valor)}"></div>
    </div>
  </div>`}

  ${co.produtos.length===0 ? '<div class="empty-state" style="margin-top:14px;">Selecione ao menos um produto acima para lançar os valores.</div>' : ''}

  <div class="form-grid" style="margin-top:18px;">
    <div class="field"><label>Data da Proposta Enviada</label><input type="date" data-c="dataProposta" value="${escapeAttr(co.dataProposta)}"></div>
    <div class="field"><label>Status da Proposta</label>
      <select data-c="statusProposta"><option value="">Selecione</option>
        ${['Não enviada','Enviada','Em negociação','Aceita','Recusada'].map(o=>`<option ${co.statusProposta===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Forma de Pagamento</label><input data-c="formaPagamento" value="${escapeAttr(co.formaPagamento)}"></div>
    <div class="field"><label>Data de Fechamento</label><input type="date" data-c="dataFechamento" value="${escapeAttr(co.dataFechamento)}"></div>
  </div>`;
}

function toggleProduto(el){
  const val = el.getAttribute('data-chip');
  const d = window.__draft;
  const idx = d.comercial.produtos.indexOf(val);
  if(idx>=0) d.comercial.produtos.splice(idx,1); else d.comercial.produtos.push(val);
  rerenderModalPreserveScroll();
}

function paneHistorico(d){
  const sorted = d.historico.slice().sort((a,b)=>b.data.localeCompare(a.data));
  return `
    <div class="hist-add">
      <div class="form-grid">
        <div class="field"><label>Data do Contato</label><input type="datetime-local" id="h-data" value="${nowLocalDateTimeStr()}"></div>
        <div class="field"><label>Tipo de Prospecção</label>
          <select id="h-tipo">${TIPOS_PROSPECCAO.map(t=>`<option>${t}</option>`).join('')}</select>
        </div>
        <div class="field" id="h-whatsnum-wrap"><label>Qual WhatsApp usei</label><input id="h-whatsnum" placeholder="Ex: número comercial 1"></div>
        <div class="field"><label>Resultado</label>
          <select id="h-resultado">${RESULTADOS.map(r=>`<option>${r}</option>`).join('')}</select>
        </div>
        <div class="field span2"><label>Descrição — o que foi falado</label><textarea id="h-desc" placeholder="Ex: Falei com a recepcionista, ela pediu para ligar depois das 14h..."></textarea></div>
        <div class="field"><label>Próxima Ação</label><input id="h-proxacao" placeholder="Ex: Ligar novamente, enviar proposta..."></div>
        <div class="field"><label>Data da Próxima Ação</label><input type="datetime-local" id="h-proxdata"></div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="addHistorico()">+ Registrar contato</button>
    </div>
    <div class="pane-title-toggle" style="font-size:12.5px;font-weight:700;color:var(--muted);margin-bottom:${historicoListOpen?'12px':'0'};" onclick="toggleHistoricoList()">
      <span class="pane-chevron ${historicoListOpen?'open':''}">▸</span>
      ${historicoListOpen ? 'Ocultar' : 'Ver'} contatos já registrados (${sorted.length})
    </div>
    ${historicoListOpen ? `<div class="hist-list">
      ${sorted.length===0? '<div class="empty-state">Nenhum contato registrado ainda.</div>' : sorted.map(h=> h.id===editingHistoricoId ? renderHistoricoEditForm(h) : renderHistoricoItem(h)).join('')}
    </div>` : ''}
  `;
}

function toggleHistoricoList(){
  historicoListOpen = !historicoListOpen;
  rerenderModalPreserveScroll();
}

function renderHistoricoItem(h){
  const status = h.statusProximaAcao || 'Pendente';
  const hasNext = !!(h.proximaAcao || h.dataProximaAcao);
  return `
    <div class="hist-item">
      <div class="hi-top">
        <span class="hi-date">${fmtDateTime(h.data)}</span>
        <span class="hi-type">${h.tipo}${h.whatsappNumero?' · '+escapeHtml(h.whatsappNumero):''}</span>
        <button class="btn btn-ghost btn-sm" style="padding:3px 8px;" onclick="openHistoricoEdit('${h.id}')">Editar / status</button>
        <button class="hist-del" onclick="deleteHistorico('${h.id}')">excluir</button>
      </div>
      <div class="hi-desc">${escapeHtml(h.descricao||'—')}</div>
      ${h.resultado?`<div class="hi-result">Resultado: ${escapeHtml(h.resultado)}</div>`:''}
      ${hasNext?`<div class="hi-next">Próxima ação: ${escapeHtml(h.proximaAcao||'')} ${h.dataProximaAcao?'— '+fmtDateTime(h.dataProximaAcao):''}
        <span class="sc-pill ${STATUS_CONTATO_CLASS[status]}">${status}</span>
      </div>`:''}
    </div>
  `;
}

function renderHistoricoEditForm(h){
  const status = h.statusProximaAcao || 'Pendente';
  return `
    <div class="hist-item" style="border-left-color:var(--accent);">
      <div class="form-grid">
        <div class="field"><label>Data do Contato</label><input type="datetime-local" id="eh-data-${h.id}" value="${escapeAttr(toDateTimeLocalValue(h.data))}"></div>
        <div class="field"><label>Tipo de Prospecção</label>
          <select id="eh-tipo-${h.id}">${TIPOS_PROSPECCAO.map(t=>`<option ${h.tipo===t?'selected':''}>${t}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Qual WhatsApp usei</label><input id="eh-whatsnum-${h.id}" value="${escapeAttr(h.whatsappNumero||'')}" placeholder="Ex: número comercial 1"></div>
        <div class="field"><label>Resultado</label>
          <select id="eh-resultado-${h.id}">${RESULTADOS.map(r=>`<option ${h.resultado===r?'selected':''}>${r}</option>`).join('')}</select>
        </div>
        <div class="field span2"><label>Descrição — o que foi falado</label><textarea id="eh-desc-${h.id}">${escapeHtml(h.descricao||'')}</textarea></div>
        <div class="field"><label>Próxima Ação</label><input id="eh-proxacao-${h.id}" value="${escapeAttr(h.proximaAcao||'')}" placeholder="Ex: Ligar novamente, enviar proposta..."></div>
        <div class="field"><label>Data da Próxima Ação</label><input type="datetime-local" id="eh-proxdata-${h.id}" value="${escapeAttr(toDateTimeLocalValue(h.dataProximaAcao))}"></div>
        <div class="field"><label>Status do Contato</label>
          <select id="eh-status-${h.id}">${STATUS_CONTATO_OPTS.map(s=>`<option ${status===s?'selected':''}>${s}</option>`).join('')}</select>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button class="btn btn-primary btn-sm" onclick="updateHistorico('${h.id}')">Salvar</button>
        <button class="btn btn-ghost btn-sm" onclick="cancelHistoricoEdit()">Cancelar</button>
      </div>
    </div>
  `;
}

function addHistorico(){
  captureFormIntoDraft();
  const d = window.__draft;
  const dataProximaAcao = document.getElementById('h-proxdata').value;
  const entry = {
    id: uid(),
    data: document.getElementById('h-data').value || nowLocalDateTimeStr(),
    tipo: document.getElementById('h-tipo').value,
    whatsappNumero: document.getElementById('h-whatsnum') ? document.getElementById('h-whatsnum').value : '',
    resultado: document.getElementById('h-resultado').value,
    descricao: document.getElementById('h-desc').value,
    proximaAcao: document.getElementById('h-proxacao').value,
    dataProximaAcao: dataProximaAcao,
    statusProximaAcao: dataProximaAcao ? 'Pendente' : ''
  };
  d.historico.push(entry);
  historicoListOpen = true;
  persistDraft();
  renderModal();
}
function deleteHistorico(hid){
  captureFormIntoDraft();
  const d = window.__draft;
  d.historico = d.historico.filter(h=>h.id!==hid);
  persistDraft();
  renderModal();
}

/* ---------------- EDITAR REGISTRO DE HISTÓRICO JÁ SALVO ----------------
   Permite reabrir um contato já lançado para corrigir dados ou, principal-
   mente, marcar o Status do Contato como Concluído/Cancelado — assim que
   isso acontece, a próxima ação deixa de contar nos cartões de indicadores
   e nos tickets do Painel. */
function openHistoricoEdit(hid){
  editingHistoricoId = hid;
  rerenderModalPreserveScroll();
}
function cancelHistoricoEdit(){
  editingHistoricoId = null;
  rerenderModalPreserveScroll();
}
function updateHistorico(hid){
  const d = window.__draft;
  const h = d.historico.find(x=>x.id===hid);
  if(!h) return;
  h.data = document.getElementById('eh-data-'+hid).value || h.data;
  h.tipo = document.getElementById('eh-tipo-'+hid).value;
  h.whatsappNumero = document.getElementById('eh-whatsnum-'+hid) ? document.getElementById('eh-whatsnum-'+hid).value : '';
  h.resultado = document.getElementById('eh-resultado-'+hid).value;
  h.descricao = document.getElementById('eh-desc-'+hid).value;
  h.proximaAcao = document.getElementById('eh-proxacao-'+hid).value;
  h.dataProximaAcao = document.getElementById('eh-proxdata-'+hid).value;
  h.statusProximaAcao = document.getElementById('eh-status-'+hid).value;
  editingHistoricoId = null;
  const scrollArea = document.getElementById('modalScrollArea');
  const scrollTop = scrollArea ? scrollArea.scrollTop : 0;
  persistDraft();
  renderModal();
  const newScrollArea = document.getElementById('modalScrollArea');
  if(newScrollArea) newScrollArea.scrollTop = scrollTop;
  render();
  showToast('Histórico atualizado.');
}

function persistDraft(){
  const d = window.__draft;
  const idx = companies.findIndex(c=>c.id===d.id);
  const copy = JSON.parse(JSON.stringify(d));
  if(idx>=0) companies[idx] = copy;
  else companies.push(copy);
  editingId = d.id;
  saveCompanyDoc(copy);
}

function captureFormIntoDraft(){
  const d = window.__draft;
  if(!d) return;
  document.querySelectorAll('[data-f]').forEach(el=>{ setNested(d, el.getAttribute('data-f'), el.value); });
  document.querySelectorAll('[data-g]').forEach(el=>{ setNested(d.gbp, el.getAttribute('data-g'), el.value); });
  document.querySelectorAll('[data-s]').forEach(el=>{ setNested(d.site, el.getAttribute('data-s'), el.value); });
  document.querySelectorAll('[data-c]').forEach(el=>{ setNested(d.comercial, el.getAttribute('data-c'), el.value); });
}

function saveCompanyForm(){
  captureFormIntoDraft();
  const d = window.__draft;
  if(!d.nome || !d.nome.trim()){
    showToast('Informe ao menos o nome da empresa.');
    return false;
  }
  if(d.nicho && d.nicho.trim() && !NICHOS.some(n=>n.toLowerCase()===d.nicho.trim().toLowerCase())){
    NICHOS = sortAlpha([...NICHOS, d.nicho.trim()]);
    saveNichos();
  }
  const scrollArea = document.getElementById('modalScrollArea');
  const scrollTop = scrollArea ? scrollArea.scrollTop : 0;
  persistDraft();
  renderModal();
  const newScrollArea = document.getElementById('modalScrollArea');
  if(newScrollArea) newScrollArea.scrollTop = scrollTop;
  render(); // atualiza a lista/painel por trás, sem fechar o modal
  showToast('Empresa salva.');
  return true;
}

/* ---------------- FECHAR COM CONFIRMAÇÃO ---------------- */
function attemptCloseModal(){
  document.getElementById('confirmCloseOverlay').classList.add('open');
}
function confirmCloseCancel(){
  document.getElementById('confirmCloseOverlay').classList.remove('open');
}
function confirmCloseDiscard(){
  document.getElementById('confirmCloseOverlay').classList.remove('open');
  closeModal();
}
function confirmCloseSave(){
  document.getElementById('confirmCloseOverlay').classList.remove('open');
  const ok = saveCompanyForm();
  if(ok) closeModal();
}

function deleteCompany(id){
  if(!confirm('Excluir esta empresa e todo o histórico? Essa ação não pode ser desfeita.')) return;
  companies = companies.filter(c=>c.id!==id);
  deleteCompanyDoc(id);
  render();
}

/* ---------------- EVENTS ---------------- */
function attachMainEvents(){
  document.querySelectorAll('.nav-item').forEach(b=>{
    b.onclick = ()=>{ currentView = b.dataset.view; render(); closeMobileSidebar(); };
  });
  const s = document.getElementById('searchInput');
  if(s) s.oninput = (e)=>{ searchTerm = e.target.value; render(); document.getElementById('searchInput').focus(); document.getElementById('searchInput').setSelectionRange(searchTerm.length,searchTerm.length); };
  const st = document.getElementById('statusFilter');
  if(st) st.onchange = (e)=>{ filterStatus = e.target.value; render(); };
  const pf = document.getElementById('prioFilter');
  if(pf) pf.onchange = (e)=>{ filterPrio = e.target.value; render(); };
  const nf = document.getElementById('nichoFilter');
  if(nf) nf.onchange = (e)=>{ filterNicho = e.target.value; render(); };
  const cf = document.getElementById('cidadeFilter');
  if(cf) cf.onchange = (e)=>{ filterCidade = e.target.value; render(); };
  const prf = document.getElementById('produtoFilter');
  if(prf) prf.onchange = (e)=>{ filterProduto = e.target.value; render(); };
  const saf = document.getElementById('semAcaoFilter');
  if(saf) saf.onchange = (e)=>{ filterSemAcao = e.target.checked; render(); };

  const impFile = document.getElementById('importFile');
  if(impFile) impFile.onchange = handleImportFile;
  document.querySelectorAll('[data-map]').forEach(el=>{
    el.onchange = (e)=>{
      importState.mapping[el.getAttribute('data-map')] = parseInt(e.target.value);
      el.classList.toggle('mapped', parseInt(e.target.value)>=0);
    };
  });

  document.querySelectorAll('#periodSeg button').forEach(b=>{
    b.onclick = ()=>{ reportPeriod = b.getAttribute('data-period'); render(); };
  });
  document.querySelectorAll('#granSeg button').forEach(b=>{
    b.onclick = ()=>{ reportGranularity = b.getAttribute('data-gran'); render(); };
  });
  const tf = document.getElementById('tipoFilterSel');
  if(tf) tf.onchange = (e)=>{ reportTipoFilter = e.target.value; render(); };
}
function attachModalEvents(){}

function escapeHtml(str){
  if(str===undefined||str===null) return '';
  return String(str).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function escapeAttr(str){ return escapeHtml(str); }

/* ---------------- TEMA CLARO/ESCURO ---------------- */
const THEME_KEY = 'rota_prospeccao_theme';
function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme==='light' ? 'light' : 'dark');
  const btn = document.getElementById('themeToggleBtn');
  if(btn) btn.textContent = theme==='light' ? '🌙 Modo Escuro' : '☀️ Modo Claro';
}
function initTheme(){
  let saved = 'dark';
  try{ saved = localStorage.getItem(THEME_KEY) || 'dark'; }catch(e){}
  applyTheme(saved);
}
function toggleTheme(){
  const atual = document.documentElement.getAttribute('data-theme')==='light' ? 'light' : 'dark';
  const proximo = atual==='light' ? 'dark' : 'light';
  applyTheme(proximo);
  try{ localStorage.setItem(THEME_KEY, proximo); }catch(e){}
}
initTheme();

/* Clicar fora do modal não fecha mais automaticamente — evita perder dados
   digitados por um clique sem querer. Fechar é sempre por ação explícita
   (botão "Fechar"/"✕" ou depois de excluir a empresa). */

/* ---------------- CLIQUES DELEGADOS (abrir/excluir empresa) ----------------
   Em vez de montar onclick="openModal('...')" com o nome/id da empresa
   dentro da string (o que quebra se o valor tiver aspas ou outros
   caracteres especiais), usamos data-attributes (sempre escapados como
   HTML) e um único listener delegado. Isso garante que o clique funciona
   não importa o que tenha no nome ou no id da empresa. */
document.getElementById('main').addEventListener('click', function(e){
  const checkEl = e.target.closest('[data-select-company]');
  if(checkEl){
    const id = checkEl.getAttribute('data-select-company');
    if(selectedForSchedule.has(id)) selectedForSchedule.delete(id); else selectedForSchedule.add(id);
    render();
    return;
  }
  const delBtn = e.target.closest('[data-delete-company]');
  if(delBtn){ deleteCompany(delBtn.getAttribute('data-delete-company')); return; }
  const row = e.target.closest('[data-open-company]');
  if(row){
    const id = row.getAttribute('data-open-company');
    if(!id){ showToast('Não foi possível abrir esta empresa (ID ausente). Recarregue a página e tente novamente.'); return; }
    openModal(id);
  }
});
document.getElementById('modal').addEventListener('click', function(e){
  const delCloseBtn = e.target.closest('[data-delete-company-close]');
  if(delCloseBtn){
    deleteCompany(delCloseBtn.getAttribute('data-delete-company-close'));
    closeModal();
  }
});

/* ---------------- MENU MOBILE (gaveta) — só interface, não mexe em regra de negócio ---------------- */
function openMobileSidebar(){
  const sidebar = document.getElementById('sidebarEl');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if(sidebar) sidebar.classList.add('mobile-open');
  if(backdrop) backdrop.classList.add('show');
}
function closeMobileSidebar(){
  const sidebar = document.getElementById('sidebarEl');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if(sidebar) sidebar.classList.remove('mobile-open');
  if(backdrop) backdrop.classList.remove('show');
}
function toggleMobileSidebar(){
  const sidebar = document.getElementById('sidebarEl');
  if(sidebar && sidebar.classList.contains('mobile-open')) closeMobileSidebar();
  else openMobileSidebar();
}
const __mobileMenuBtn = document.getElementById('mobileMenuToggle');
if(__mobileMenuBtn) __mobileMenuBtn.addEventListener('click', toggleMobileSidebar);
const __mobileBackdrop = document.getElementById('mobileSidebarBackdrop');
if(__mobileBackdrop) __mobileBackdrop.addEventListener('click', closeMobileSidebar);

document.getElementById('kpiModal').addEventListener('click', function(e){
  const row = e.target.closest('[data-open-company]');
  if(row){
    const id = row.getAttribute('data-open-company');
    closeKpiList();
    openModal(id);
  }
});

/* ---------------- INIT ----------------
   O carregamento dos dados agora acontece dentro de onAuthStateChanged,
   assim que o Firebase confirma que há um usuário autenticado. */
