/* =========================================================
   Rota de Prospecção — app.js
   Integração com Firebase (Authentication + Firestore)
   Usa o SDK "compat" do Firebase (carregado via <script> no index.html),
   então as variáveis abaixo já estão disponíveis globalmente.
   =========================================================

   HISTÓRICO DE VERSÕES
   ---------------------------------------------------------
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
const APP_VERSION = '1.05';
const firebaseConfig = {
  apiKey: "AIzaSyC9aL-2LL4K8K-Lhn1u14Lhn6fCzJFjBS4",
  authDomain: "crm-teste-eleide.firebaseapp.com",
  projectId: "crm-teste-eleide",
  storageBucket: "crm-teste-eleide.firebasestorage.app",
  messagingSenderId: "422899029298",
  appId: "1:422899029298:web:694ff9b81d123bbb16332b"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

let currentUser = null;
let authMode = 'login'; // 'login' | 'signup'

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
  if(user){
    loginScreen.style.display = 'none';
    appEl.classList.add('ready');
    const label = document.getElementById('userEmailLabel');
    if(label) label.textContent = user.email || '';
    if(btn){ btn.disabled = false; btn.textContent = authMode==='signup' ? 'Criar conta' : 'Entrar'; }
    await loadCompaniesFromFirestore();
  } else {
    loginScreen.style.display = 'flex';
    appEl.classList.remove('ready');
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

const STATUS_OPTS = ['Lead','Contato Feito','Diagnóstico','Proposta Enviada','Negociação','Fechado Ganho','Fechado Perdido','Cliente Ativo'];
const STATUS_CLASS = {'Lead':'pill-lead','Contato Feito':'pill-contato','Diagnóstico':'pill-diagnostico','Proposta Enviada':'pill-proposta','Negociação':'pill-negociacao','Fechado Ganho':'pill-ganho','Fechado Perdido':'pill-perdido','Cliente Ativo':'pill-ativo'};
const PRODUTOS = ['Perfil Google (GBP)','Criação de Site','SEO','Planejamento Estratégico'];
const TIPOS_PROSPECCAO = ['Ligação','WhatsApp','E-mail','Visita','Redes Sociais'];
const RESULTADOS = ['Sem resposta','Interessado','Não interessado','Reagendado','Proposta solicitada','Fechado'];
const ORIGENS = ['Prospecção Ativa','Indicação','Redes Sociais','Indicação de Contador','Outro'];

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
  const d = new Date(dateStr+'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  if(preset==='7'){ const from=new Date(today); from.setDate(from.getDate()-6); return d>=from && d<=today; }
  if(preset==='30'){ const from=new Date(today); from.setDate(from.getDate()-29); return d>=from && d<=today; }
  if(preset==='month'){ return d.getFullYear()===today.getFullYear() && d.getMonth()===today.getMonth(); }
  if(preset==='year'){ return d.getFullYear()===today.getFullYear(); }
  return true;
}

function getWeekStartStr(dateStr){
  const d = new Date(dateStr+'T00:00:00');
  const day = d.getDay();
  const diff = (day===0?-6:1-day);
  d.setDate(d.getDate()+diff);
  return d.toISOString().slice(0,10);
}
function toDateStr(d){ return d.toISOString().slice(0,10); }

function bucketKeyOf(dateStr, granularity){
  if(granularity==='day') return dateStr;
  if(granularity==='week') return getWeekStartStr(dateStr);
  return dateStr.slice(0,7);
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
  if(preset==='7'){ start=new Date(today); start.setDate(start.getDate()-6); }
  else if(preset==='30'){ start=new Date(today); start.setDate(start.getDate()-29); }
  else if(preset==='month'){ start=new Date(today.getFullYear(), today.getMonth(), 1); }
  else if(preset==='year'){ start=new Date(today.getFullYear(), 0, 1); }
  else {
    if(list.length===0){ start=new Date(today); } else {
      const dates = list.map(h=>h.data).filter(Boolean).sort();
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
  const periodLabel = {'7':'Últimos 7 dias','30':'Últimos 30 dias','month':'Este mês','year':'Este ano','all':'Todo o período'}[reportPeriod];

  return `
  <div class="topbar">
    <div><div class="page-title">Relatórios</div><div class="page-sub">Atividade de prospecção — ${periodLabel}</div></div>
  </div>
  <div class="report-controls">
    <div class="seg" id="periodSeg">
      ${[['7','7 dias'],['30','30 dias'],['month','Este mês'],['year','Este ano'],['all','Tudo']].map(([v,l])=>`<button data-period="${v}" class="${reportPeriod===v?'active':''}">${l}</button>`).join('')}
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
    {key:'gbp.concorrentes',label:'Concorrentes Diretos'},
    {key:'gbp.posicaoConcorrentes',label:'Posição dos Concorrentes'},
  ]},
  {group:'Site / SEO', items:[
    {key:'site.temSite',label:'Já tem site?'},
    {key:'site.responsivo',label:'Responsivo?'},
    {key:'site.ssl',label:'Tem SSL?'},
    {key:'site.velocidade',label:'Velocidade do Site'},
    {key:'site.otimizadoSeo',label:'Otimizado p/ SEO?'},
    {key:'site.palavrasChave',label:'Palavras-chave Alvo'},
  ]},
  {group:'Comercial', items:[
    {key:'comercial.produtos',label:'Produtos de Interesse'},
    {key:'comercial.valorProposta',label:'Valor da Proposta'},
    {key:'comercial.valorMensalidade',label:'Valor da Mensalidade'},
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
  'gbp.concorrentes':['concorrentes diretos','concorrentes'],
  'gbp.posicaoConcorrentes':['posicao dos concorrentes','posicao concorrentes'],
  'site.temSite':['tem site','possui site'],
  'site.responsivo':['responsivo','mobile'],
  'site.ssl':['ssl','https'],
  'site.velocidade':['velocidade do site','velocidade'],
  'site.otimizadoSeo':['otimizado para seo','otimizado seo','seo'],
  'site.palavrasChave':['palavras chave alvo','palavras chave'],
  'comercial.produtos':['produto de interesse','pacote de interesse','produtos','pacote'],
  'comercial.valorProposta':['valor da proposta','valor proposta'],
  'comercial.valorMensalidade':['valor da mensalidade','valor mensalidade','mensalidade'],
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
    if(!obj.statusFunil || !STATUS_OPTS.includes(obj.statusFunil)) obj.statusFunil = 'Lead';
    if(!obj.prioridade || !['Alta','Média','Baixa'].includes(obj.prioridade)) obj.prioridade = 'Média';
    if(skipDup && companies.some(c=>c.nome.trim().toLowerCase()===obj.nome.trim().toLowerCase())){ skipped++; return; }
    companies.push(obj);
    newOnes.push(obj);
    created++;
  });
  importState = { headers:[], rows:[], mapping:{}, fileName:'', showPreview:false };
  currentView = 'empresas';
  render();
  showToast(`Enviando ${created} empresa(s) para o Firestore...`);
  await saveCompaniesBatch(newOnes);
  let msg = `${created} empresa${created===1?'':'s'} importada${created===1?'':'s'}.`;
  if(skipped) msg += ` ${skipped} ignorada${skipped===1?'':'s'} (já existiam).`;
  if(noName) msg += ` ${noName} sem nome, ignorada${noName===1?'':'s'}.`;
  showToast(msg);
}

async function loadCompaniesFromFirestore(){
  if(!currentUser) return;
  try{
    const colRef = db.collection('users').doc(currentUser.uid).collection('companies');
    const snap = await colRef.get();
    const list = [];
    snap.forEach(docSnap=>{
      const data = docSnap.data();
      data.id = docSnap.id; // garante que o id local bate com o id do documento
      list.push(data);
    });
    list.sort((a,b)=> (b.createdAt||'').localeCompare(a.createdAt||''));
    companies = list;
  }catch(e){
    console.error(e);
    showToast('Não foi possível carregar os dados do Firestore.');
    companies = [];
  }
  render();
}

async function saveCompanyDoc(company){
  if(!currentUser) return;
  try{
    const ref = db.collection('users').doc(currentUser.uid).collection('companies').doc(company.id);
    await ref.set(company);
  }catch(e){
    console.error(e);
    showToast('Erro ao salvar no Firestore. Tente novamente.');
  }
}

async function deleteCompanyDoc(id){
  if(!currentUser) return;
  try{
    const ref = db.collection('users').doc(currentUser.uid).collection('companies').doc(id);
    await ref.delete();
  }catch(e){
    console.error(e);
    showToast('Erro ao excluir no Firestore.');
  }
}

async function saveCompaniesBatch(list){
  if(!currentUser || list.length===0) return;
  try{
    const chunkSize = 400;
    for(let i=0;i<list.length;i+=chunkSize){
      const chunk = list.slice(i, i+chunkSize);
      const batch = db.batch();
      const colRef = db.collection('users').doc(currentUser.uid).collection('companies');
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
    decisorNome:'', decisorCargo:'', decisorTel:'', decisorWhats:'', decisorEmail:'', melhorHorario:'',
    statusFunil:'Lead',
    gbp:{reivindicado:'', posicaoAtual:'', palavraChave:'', qtdAvaliacoes:'', notaMedia:'', qtdFotos:'', ultimaAtualizacaoFotos:'', categoriaPrincipal:'', concorrentes:'', posicaoConcorrentes:'', volumeBuscas:''},
    site:{temSite:'', responsivo:'', ssl:'', velocidade:'', otimizadoSeo:'', palavrasChave:''},
    comercial:{produtos:[], valorProposta:'', valorMensalidade:'', dataProposta:'', statusProposta:'', formaPagamento:'', dataFechamento:''},
    historico: []
  };
}

function daysDiff(dateStr){
  const today = new Date(); today.setHours(0,0,0,0);
  const d = new Date(dateStr+'T00:00:00');
  return Math.round((d-today)/86400000);
}

function fmtDate(dateStr){
  if(!dateStr) return '—';
  const [y,m,d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function allPendingActions(){
  const list = [];
  companies.forEach(c=>{
    c.historico.forEach(h=>{
      if(h.dataProximaAcao){
        list.push({companyId:c.id, companyName:c.nome, action:h.proximaAcao, date:h.dataProximaAcao, produtos: (c.comercial && c.comercial.produtos) || []});
      }
    });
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
    return matchSearch && matchStatus && matchPrio && matchNicho && matchCidade && matchProduto;
  });
}
function hasActiveFilters(){
  return !!(searchTerm || filterStatus || filterPrio || filterNicho || filterCidade || filterProduto);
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
    ${hasActiveFilters()?'<button class="btn btn-ghost btn-sm" onclick="clearFilters()">Limpar filtros</button>':''}
  </div>`;
}
function clearFilters(){
  searchTerm=''; filterStatus=''; filterPrio=''; filterNicho=''; filterCidade=''; filterProduto='';
  render();
}

function renderDashboard(){
  const pending = allPendingActions();
  const overdue = pending.filter(p=>daysDiff(p.date)<0);
  const today = pending.filter(p=>daysDiff(p.date)===0);
  const ativos = companies.filter(c=>c.statusFunil==='Cliente Ativo').length;
  const ganhos = companies.filter(c=>c.statusFunil==='Fechado Ganho').length;

  const upcoming = pending.filter(p=>daysDiff(p.date)<=3).slice(0,12);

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
    <div class="kpi"><div class="lbl">Empresas</div><div class="val">${companies.length}</div></div>
    <div class="kpi"><div class="lbl">Ações atrasadas</div><div class="val danger">${overdue.length}</div></div>
    <div class="kpi"><div class="lbl">Ações hoje</div><div class="val accent">${today.length}</div></div>
    <div class="kpi"><div class="lbl">Clientes ativos</div><div class="val teal">${ativos}</div></div>
    <div class="kpi"><div class="lbl">Fechados (ganho)</div><div class="val">${ganhos}</div></div>
  </div>

  <div class="section-label">Próximas ações — atrasadas e nos próximos 3 dias</div>
  ${upcoming.length===0 ? '<div class="empty-state">Nenhuma ação pendente próxima. Registre uma prospecção em uma empresa para começar.</div>' :
  `<div class="ticket-grid">
    ${upcoming.map(p=>{
      const dd = daysDiff(p.date);
      const cls = dd<0?'overdue':dd===0?'today':'soon';
      const tag = dd<0?`${Math.abs(dd)}d atrasado`:dd===0?'Hoje':`em ${dd}d`;
      return `<div class="ticket ${cls}" onclick="openModal('${p.companyId}')">
        <div class="tdate"><span>${fmtDate(p.date)}</span><span class="tag ${cls}">${tag}</span></div>
        <div class="tcompany">${escapeHtml(p.companyName)}</div>
        <div class="taction">${escapeHtml(p.action||'Ação de follow-up')}</div>
        ${p.produtos && p.produtos.length ? `<div class="tprod">${p.produtos.map(pr=>`<span class="mini-tag">${escapeHtml(pr)}</span>`).join('')}</div>` : ''}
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

/* ---------------- EMPRESAS (list) ---------------- */
function renderEmpresas(){
  let list = applyCompanyFilters(companies);
  return `
  <div class="topbar">
    <div><div class="page-title">Empresas</div><div class="page-sub">${companies.length} cadastradas</div></div>
    <button class="btn btn-primary" onclick="openModal(null)">+ Nova Empresa</button>
  </div>
  ${renderFilterBar()}
  ${list.length===0 ? '<div class="empty-companies">Nenhuma empresa encontrada com esses filtros.</div>' : renderCompanyTable(list)}
  `;
}

function renderCompanyTable(list){
  return `<table>
    <thead><tr><th></th><th>Empresa</th><th>Nicho</th><th>Cidade</th><th>Produto</th><th>Status</th><th>Próxima ação</th><th></th></tr></thead>
    <tbody>
      ${list.map(c=>{
        const nextActions = c.historico.filter(h=>h.dataProximaAcao).sort((a,b)=>a.dataProximaAcao.localeCompare(b.dataProximaAcao));
        const next = nextActions[0];
        const produtos = (c.comercial && c.comercial.produtos) || [];
        return `<tr class="row-hover" onclick="openModal('${c.id}')">
          <td><span class="prio prio-${(c.prioridade||'Média').toLowerCase()==='alta'?'alta':(c.prioridade==='Baixa'?'baixa':'media')}"></span></td>
          <td><strong>${escapeHtml(c.nome||'(sem nome)')}</strong></td>
          <td>${escapeHtml(c.nicho||'—')}</td>
          <td>${escapeHtml(c.cidade||'—')}${c.estado?'/'+escapeHtml(c.estado):''}</td>
          <td>${produtos.length? produtos.map(pr=>`<span class="mini-tag">${escapeHtml(pr)}</span>`).join(' ') : '<span style="color:var(--muted);font-size:12px">—</span>'}</td>
          <td><span class="pill ${STATUS_CLASS[c.statusFunil]||'pill-lead'}">${c.statusFunil}</span></td>
          <td>${next? `<span class="mono" style="font-size:12px">${fmtDate(next.dataProximaAcao)}</span>` : '<span style="color:var(--muted);font-size:12px">—</span>'}</td>
          <td onclick="event.stopPropagation()"><button class="btn btn-ghost btn-sm" onclick="deleteCompany('${c.id}')">Excluir</button></td>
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
          ${items.map(c=>`<div class="kcard" onclick="openModal('${c.id}')">
            <div class="kn">${escapeHtml(c.nome||'(sem nome)')}</div>
            <div class="kd">${escapeHtml(c.nicho||'')}</div>
          </div>`).join('') || '<div style="font-size:11px;color:var(--muted);padding:6px;">Vazio</div>'}
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------------- MODAL: COMPANY FORM ---------------- */
function openModal(id){
  editingId = id;
  renderModal();
  document.getElementById('overlay').classList.add('open');
}
function closeModal(){
  document.getElementById('overlay').classList.remove('open');
  editingId = null;
}

function getEditingCompany(){
  if(!editingId) return null;
  return companies.find(c=>c.id===editingId);
}

const SECTIONS = [
  {key:'basico', label:'Empresa', title:'Dados da Empresa'},
  {key:'contato', label:'Contato', title:'Contato'},
  {key:'gbp', label:'GBP', title:'Google Meu Negócio (GBP)'},
  {key:'site', label:'Site / SEO', title:'Site / SEO'},
  {key:'comercial', label:'Comercial', title:'Comercial'},
];

function renderModal(){
  const isNew = !editingId;
  const c = isNew ? emptyCompany() : getEditingCompany();
  if(!isNew && !c){ closeModal(); return; }
  window.__draft = isNew ? c : JSON.parse(JSON.stringify(c)); // work on a draft copy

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
          <h3 class="pane-title">${s.title}</h3>
          ${paneFns[s.key](d)}
        </div>
      `).join('')}
      ${!isNew?`
        <div class="section-block" id="sec-historico">
          <h3 class="pane-title">Histórico (${d.historico.length})</h3>
          ${paneHistorico(d)}
        </div>
      `:`
        <div class="section-block" id="sec-historico">
          <h3 class="pane-title">Histórico</h3>
          <div class="empty-state">Salve a empresa primeiro para começar a registrar o histórico de contatos.</div>
        </div>
      `}
    </div>
    <div class="modal-foot">
      <div>${isNew?'':`<button class="btn btn-danger btn-sm" onclick="deleteCompany('${d.id}');closeModal();">Excluir empresa</button>`}</div>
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
  const el = document.getElementById('sec-'+key);
  if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
}

function paneBasico(d){
  return `<div class="form-grid">
    <div class="field span2"><label>Nome da Empresa</label><input data-f="nome" value="${escapeAttr(d.nome)}"></div>
    <div class="field"><label>Nicho</label><input data-f="nicho" value="${escapeAttr(d.nicho)}" placeholder="Ex: Clínica odontológica"></div>
    <div class="field"><label>Porte</label>
      <select data-f="porte"><option value="">Selecione</option>
        ${['MEI','Pequena','Média','Grande'].map(o=>`<option ${d.porte===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Cidade</label><input data-f="cidade" value="${escapeAttr(d.cidade)}"></div>
    <div class="field"><label>Estado</label><input data-f="estado" value="${escapeAttr(d.estado)}" maxlength="2" placeholder="GO"></div>
    <div class="field"><label>Telefone 1</label><input data-f="tel1" value="${escapeAttr(d.tel1)}"></div>
    <div class="field"><label>Telefone 2</label><input data-f="tel2" value="${escapeAttr(d.tel2)}"></div>
    <div class="field"><label>Telefone 3</label><input data-f="tel3" value="${escapeAttr(d.tel3)}"></div>
    <div class="field"><label>WhatsApp</label><input data-f="whatsapp" value="${escapeAttr(d.whatsapp)}"></div>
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
    <div class="field"><label>Origem do Lead</label>
      <select data-f="origemLead" onchange="toggleOrigemOutro(this)">
        <option value="">Selecione</option>
        ${ORIGENS.map(o=>`<option ${d.origemLead===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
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
        ${STATUS_OPTS.map(o=>`<option ${d.statusFunil===o?'selected':''}>${o}</option>`).join('')}
      </select>
    </div>
  </div>`;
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
    <div class="field"><label>Telefone do Responsável</label><input data-f="decisorTel" value="${escapeAttr(d.decisorTel)}"></div>
    <div class="field"><label>WhatsApp do Responsável</label><input data-f="decisorWhats" value="${escapeAttr(d.decisorWhats)}"></div>
    <div class="field span2"><label>E-mail do Responsável</label><input data-f="decisorEmail" value="${escapeAttr(d.decisorEmail)}"></div>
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
    <div class="field span2"><label>Concorrentes Diretos</label><input data-g="concorrentes" value="${escapeAttr(g.concorrentes)}" placeholder="Separe por vírgula"></div>
    <div class="field span2"><label>Posição dos Concorrentes</label><input data-g="posicaoConcorrentes" value="${escapeAttr(g.posicaoConcorrentes)}"></div>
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
  </div>`;
}

function paneComercial(d){
  const co = d.comercial;
  return `<div class="form-grid full">
    <div class="field">
      <label>Produtos de Interesse</label>
      <div class="chip-select">
        ${PRODUTOS.map(p=>`<div class="chip ${co.produtos.includes(p)?'selected':''}" data-chip="${escapeAttr(p)}" onclick="toggleProduto(this)">${p}</div>`).join('')}
      </div>
    </div>
  </div>
  <div class="form-grid" style="margin-top:14px;">
    <div class="field"><label>Valor da Proposta (R$)</label><input data-c="valorProposta" value="${escapeAttr(co.valorProposta)}"></div>
    <div class="field"><label>Valor da Mensalidade (R$)</label><input data-c="valorMensalidade" value="${escapeAttr(co.valorMensalidade)}"></div>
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
  el.classList.toggle('selected');
}

function paneHistorico(d){
  const sorted = d.historico.slice().sort((a,b)=>b.data.localeCompare(a.data));
  return `
    <div class="hist-add">
      <div class="form-grid">
        <div class="field"><label>Data do Contato</label><input type="date" id="h-data" value="${new Date().toISOString().slice(0,10)}"></div>
        <div class="field"><label>Tipo de Prospecção</label>
          <select id="h-tipo">${TIPOS_PROSPECCAO.map(t=>`<option>${t}</option>`).join('')}</select>
        </div>
        <div class="field" id="h-whatsnum-wrap"><label>Qual WhatsApp usei</label><input id="h-whatsnum" placeholder="Ex: número comercial 1"></div>
        <div class="field"><label>Resultado</label>
          <select id="h-resultado">${RESULTADOS.map(r=>`<option>${r}</option>`).join('')}</select>
        </div>
        <div class="field span2"><label>Descrição — o que foi falado</label><textarea id="h-desc" placeholder="Ex: Falei com a recepcionista, ela pediu para ligar depois das 14h..."></textarea></div>
        <div class="field"><label>Próxima Ação</label><input id="h-proxacao" placeholder="Ex: Ligar novamente, enviar proposta..."></div>
        <div class="field"><label>Data da Próxima Ação</label><input type="date" id="h-proxdata"></div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="addHistorico()">+ Registrar contato</button>
    </div>
    <div class="hist-list">
      ${sorted.length===0? '<div class="empty-state">Nenhum contato registrado ainda.</div>' : sorted.map(h=>`
        <div class="hist-item">
          <div class="hi-top">
            <span class="hi-date">${fmtDate(h.data)}</span>
            <span class="hi-type">${h.tipo}${h.whatsappNumero?' · '+escapeHtml(h.whatsappNumero):''}</span>
            <button class="hist-del" onclick="deleteHistorico('${h.id}')">excluir</button>
          </div>
          <div class="hi-desc">${escapeHtml(h.descricao||'—')}</div>
          ${h.resultado?`<div class="hi-result">Resultado: ${escapeHtml(h.resultado)}</div>`:''}
          ${h.proximaAcao||h.dataProximaAcao?`<div class="hi-next">Próxima ação: ${escapeHtml(h.proximaAcao||'')} ${h.dataProximaAcao?'— '+fmtDate(h.dataProximaAcao):''}</div>`:''}
        </div>
      `).join('')}
    </div>
  `;
}

function addHistorico(){
  const d = window.__draft;
  const entry = {
    id: uid(),
    data: document.getElementById('h-data').value || new Date().toISOString().slice(0,10),
    tipo: document.getElementById('h-tipo').value,
    whatsappNumero: document.getElementById('h-whatsnum') ? document.getElementById('h-whatsnum').value : '',
    resultado: document.getElementById('h-resultado').value,
    descricao: document.getElementById('h-desc').value,
    proximaAcao: document.getElementById('h-proxacao').value,
    dataProximaAcao: document.getElementById('h-proxdata').value
  };
  d.historico.push(entry);
  persistDraft();
  renderModal();
}
function deleteHistorico(hid){
  const d = window.__draft;
  d.historico = d.historico.filter(h=>h.id!==hid);
  persistDraft();
  renderModal();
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
  document.querySelectorAll('[data-f]').forEach(el=>{ d[el.getAttribute('data-f')] = el.value; });
  document.querySelectorAll('[data-g]').forEach(el=>{ d.gbp[el.getAttribute('data-g')] = el.value; });
  document.querySelectorAll('[data-s]').forEach(el=>{ d.site[el.getAttribute('data-s')] = el.value; });
  document.querySelectorAll('[data-c]').forEach(el=>{ d.comercial[el.getAttribute('data-c')] = el.value; });
}

function saveCompanyForm(){
  captureFormIntoDraft();
  const d = window.__draft;
  if(!d.nome || !d.nome.trim()){
    showToast('Informe ao menos o nome da empresa.');
    return false;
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
    b.onclick = ()=>{ currentView = b.dataset.view; render(); };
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

/* Clicar fora do modal não fecha mais automaticamente — evita perder dados
   digitados por um clique sem querer. Fechar é sempre por ação explícita
   (botão "Fechar"/"✕" ou depois de excluir a empresa). */

/* ---------------- INIT ----------------
   O carregamento dos dados agora acontece dentro de onAuthStateChanged,
   assim que o Firebase confirma que há um usuário autenticado. */
