// Variáveis iniciais e carregamento de alunos
let students = [], events = [], filtered = [];
let abrirPerfilApoioAoCarregar = false;
let avaliacaoDados = { aluno: null, quesitos: [], avaliacoes: [] };
let avaliacaoModalAtual = null;
let avaliacaoFrequenciaRequest = 0;
let avaliacaoHistoricoPagina = 1;
const avaliacaoHistoricoItensPorPagina = 4;
function carregarAlunos() {
  fetch('controllers/listar_alunos.php')
    .then(async response => {
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload)) {
        const message = payload && payload.message ? payload.message : 'Não foi possível carregar os alunos.';
        console.error(message);
        students = [];
        filtered = [];
        refreshDash();
        renderTable(filtered);
        return;
      }
      return payload;
    })
    .then(data => {
      if (!Array.isArray(data)) return;
      students = data;
      filtered = students;
      atualizarFiltrosPerfis();
      refreshDash();
      renderTable(filtered);
      if (navegacaoInicialSalva?.page === 'aluno') {
        const alunoSalvo = students.find(item => Number(item.id) === Number(navegacaoInicialSalva.sid));
        if (alunoSalvo) {
          go('aluno', alunoSalvo.id, false);
        } else {
          try {
            sessionStorage.removeItem(navegacaoStorageKey);
          } catch (error) {
            console.warn('Não foi possível limpar a última tela salva:', error);
          }
        }
        navegacaoInicialSalva = null;
      }
      if (abrirPerfilApoioAoCarregar && window.usuarioTipo === 'apoio' && students[0]) {
        abrirPerfilApoioAoCarregar = false;
        go('aluno', students[0].id);
      }
      const alunoAtual = students.find(item => Number(item.id) === Number(curSid));
      if (alunoAtual) {
        const acompanhante = document.getElementById('a-acompanhante');
        if (acompanhante) acompanhante.textContent = alunoAtual.apoio_nome || '—';
        prepararVinculoApoio(alunoAtual);
      }
    })
    .catch(error => { console.error(error); students = []; filtered = []; refreshDash(); renderTable(filtered); });
}

let curSid = null, relatorios = {}, laudos = {};
let evolucaoRegistros = [];
let evolucaoFrequencias = [];
let evolucaoGeralRelatorios = [];
let evolucaoGeralDashboard = [];
let evolucaoGraficoRegistrosVisiveis = [];
let evolucaoGraficoEstadoSuficiencia = null;
let evolucaoTabelaRegistrosVisiveis = [];
let evolucaoTabelaFrequenciasVisiveis = [];
let evolucaoTabelaAvaliacoesEsperadas = 0;
let evolucaoGraficoResizeObserver = null;
let evolucaoGraficoResizeKey = '';
let evolucaoPagina = 1;
let evolucaoTipoTabela = 'avaliacoes';
const evolucaoItensPorPagina = 4;
let calDate = new Date();
let notifCount = 0;
const navegacaoStorageKey = `sistema-pcd-current-page:${window.usuarioTipo || 'usuario'}:${String(window.usuarioNome || '').trim().toLocaleLowerCase()}`;
let navegacaoInicialSalva = null;
try {
  const navegacaoSalva = JSON.parse(sessionStorage.getItem(navegacaoStorageKey) || 'null');
  if (navegacaoSalva && typeof navegacaoSalva.page === 'string') navegacaoInicialSalva = navegacaoSalva;
} catch (error) {
  console.warn('Não foi possível restaurar a última tela:', error);
}

function abrirMenu() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.overlay');
  if (sidebar) {
    sidebar.classList.add('open');
  }
  if (overlay) {
    overlay.classList.add('show');
  }
}

function fecharMenu() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.overlay');
  if (sidebar) {
    sidebar.classList.remove('open');
  }
  if (overlay) {
    overlay.classList.remove('show');
  }
}

window.abrirMenu = abrirMenu;
window.fecharMenu = fecharMenu;

const sidebarElement = document.querySelector('.sidebar');
const sidebarCollapseToggle = document.querySelector('.sidebar-collapse-toggle');
const desktopSidebarQuery = window.matchMedia('(min-width: 769px)');
const sidebarCollapseStorageKey = 'sistema-pcd-sidebar-collapsed';
let sidebarCollapsedPreference = false;
try {
  sidebarCollapsedPreference = localStorage.getItem(sidebarCollapseStorageKey) === 'true';
} catch {}

function atualizarSidebarRecolhido() {
  const recolhido = desktopSidebarQuery.matches && sidebarCollapsedPreference;
  document.body.classList.toggle('sidebar-collapsed', recolhido);
  sidebarElement?.setAttribute('aria-hidden', String(recolhido));
  if (sidebarElement) sidebarElement.inert = recolhido;
  const label = recolhido ? 'Mostrar menu lateral' : 'Ocultar menu lateral';
  sidebarCollapseToggle?.setAttribute('aria-expanded', String(!recolhido));
  sidebarCollapseToggle?.setAttribute('aria-label', label);
  sidebarCollapseToggle?.setAttribute('title', label);
}

atualizarSidebarRecolhido();
sidebarCollapseToggle?.addEventListener('click', () => {
  sidebarCollapsedPreference = !sidebarCollapsedPreference;
  try {
    localStorage.setItem(sidebarCollapseStorageKey, String(sidebarCollapsedPreference));
  } catch {}
  atualizarSidebarRecolhido();
});
desktopSidebarQuery.addEventListener('change', atualizarSidebarRecolhido);

function inicializarModoEscuro() {
  const botao = document.getElementById('theme-toggle');
  if (!botao) return;

  const atualizarTema = modoEscuro => {
    const tema = modoEscuro ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', tema);
    document.documentElement.style.colorScheme = tema;
    document.body.classList.toggle('dark-mode', modoEscuro);
    const icone = botao.querySelector('.theme-toggle__icon');
    if (icone) icone.className = `theme-toggle__icon fas ${modoEscuro ? 'fa-sun' : 'fa-moon'}`;
    const rotulo = `Tema atual: ${modoEscuro ? 'Escuro' : 'Claro'}. Mudar para ${modoEscuro ? 'Claro' : 'Escuro'}.`;
    botao.setAttribute('aria-label', rotulo);
    botao.setAttribute('title', rotulo);
    botao.setAttribute('aria-pressed', String(modoEscuro));
  };

  let modoEscuro = document.documentElement.getAttribute('data-theme') === 'dark';
  atualizarTema(modoEscuro);

  botao.addEventListener('click', () => {
    modoEscuro = document.documentElement.getAttribute('data-theme') !== 'dark';
    atualizarTema(modoEscuro);
    try {
      localStorage.setItem('sgtm-theme', modoEscuro ? 'dark' : 'light');
      localStorage.setItem('sistema-pcd-dark-mode', String(modoEscuro));
    } catch (error) {
      console.warn('Não foi possível salvar a preferência de tema:', error);
    }
  });
}

window.inicializarModoEscuro = inicializarModoEscuro;

window.addEventListener('resize', () => {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.overlay');
  atualizarSidebarRecolhido();
  if (!sidebar || window.innerWidth <= 768) return;
  sidebar.classList.remove('open');
  overlay?.classList.remove('show');
});

function go(page, sid, persistirNavegacao = true) {
  if (page === 'perfis' && window.usuarioTipo === 'apoio') {
    if (students[0]) {
      go('aluno', students[0].id, persistirNavegacao);
    } else {
      abrirPerfilApoioAoCarregar = true;
      carregarAlunos();
    }
    return;
  }
  if (page === 'cadastrar') {
    go('perfis', undefined, persistirNavegacao);
    abrirModalCadastro();
    return;
  }

  const pagina = document.getElementById('page-' + page);
  if (!pagina) return;
  document.querySelectorAll('.modal-bg.open').forEach(modal => modal.classList.remove('open'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => { n.classList.remove('active'); if(n.querySelector('.ni')) n.querySelector('.ni').style.color = ''; });
  pagina.classList.add('active');
  if (persistirNavegacao) {
    try {
      sessionStorage.setItem(navegacaoStorageKey, JSON.stringify({ page, sid: page === 'aluno' ? sid : null }));
    } catch (error) {
      console.warn('Não foi possível salvar a última tela:', error);
    }
  }
  const content = document.querySelector('.content');
  if (content) {
    content.classList.toggle('content--reports', page === 'relatorios');
    content.classList.toggle('content--avaliacao', page === 'avaliacao');
  }
  if (content) content.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  const nav = document.getElementById('nav-' + page);
  if (nav) { nav.classList.add('active'); if(nav.querySelector('.ni')) nav.querySelector('.ni').style.color = 'var(--gold)'; }
  toggleDD(false);
  if (window.innerWidth <= 768) fecharMenu();
  if (page === 'dashboard') refreshDash();
  if (page === 'perfis')    { filtered = [...students]; renderTable(filtered); if(document.getElementById('srch-inp')) document.getElementById('srch-inp').value=''; if(document.getElementById('fil-turma')) document.getElementById('fil-turma').value=''; if(document.getElementById('fil-diag')) document.getElementById('fil-diag').value=''; }
  if (page === 'agenda')    loadEventos();
  if (page === 'usuarios')  carregarUsuarios();
  if (page === 'quesitos')  carregarQuesitos();
  if (page === 'condicoes') carregarCondicoes();
  if (page === 'relatorios') carregarRelatoriosEvolucao();
  if (page === 'avaliacao') carregarPaginaAvaliacao();
  if (page === 'cadastrar') carregarOpcoesAluno();
  if (page === 'registro-apoio') renderAlunosRegistroApoio();
  if (page === 'aluno' && sid != null) openProfile(sid);
  if (page === 'paee' || page === 'pei') abrirModuloPlano(page, sid);
}

function escapeEvolucao(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
}

function gerarMapaCoresQuesitos(quesitos) {
  const palette = [
    '#2f8f5b', '#d8634d', '#3a6fe0', '#a15fd9', '#c9761a', '#1f9d8f',
    '#d7a21a', '#d3395a', '#5a8f2a', '#4f7de8', '#b34ca2', '#f28c28'
  ];

  const map = new Map();
  quesitos.forEach(([id], index) => {
    const baseColor = palette[index % palette.length];
    const hueStep = 360 / Math.max(quesitos.length, 1);
    const color = quesitos.length <= palette.length
      ? baseColor
      : `hsl(${Math.round(hueStep * index)} 62% 48%)`;
    map.set(String(id), color);
  });
  return map;
}

function obterCorQuesito(quesitoId, titulo, mapaCores) {
  if (mapaCores && mapaCores.has(String(quesitoId))) {
    return mapaCores.get(String(quesitoId));
  }

  const nome = String(quesitoId ?? titulo ?? 'quesito')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (nome.includes('comunic')) return '#2f8f5b';
  if (nome.includes('sociab') || nome.includes('social')) return '#d8634d';

  const seed = String(quesitoId ?? titulo ?? 'quesito');
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue} 62% 48%)`;
}

function carregarRelatoriosEvolucao() {
  const alunoSelect = document.getElementById('evolucao-aluno');
  if (!alunoSelect) return;
  fetch('controllers/listar_evolucao.php')
    .then(async response => {
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.success === false) {
        throw new Error(data?.message || `Não foi possível carregar os relatórios (HTTP ${response.status}).`);
      }
      return data;
    })
    .then(data => {
      evolucaoRegistros = Array.isArray(data) ? data : Array.isArray(data.avaliacoes) ? data.avaliacoes : [];
      evolucaoFrequencias = Array.isArray(data.frequencias) ? data.frequencias : [];
      evolucaoGeralRelatorios = Array.isArray(data.evolucao_geral_periodos) ? data.evolucao_geral_periodos : [];
      (Array.isArray(data.avisos) ? data.avisos : []).forEach(aviso => {
        toast(aviso, 'bi-exclamation-triangle', 'amber');
      });
      const alunosVisiveis = Array.isArray(students) ? students : [];
      if (alunoSelect.tagName === 'SELECT') {
        alunoSelect.innerHTML = alunosVisiveis.length
          ? alunosVisiveis.map(student => `<option value="${student.id}">${escapeEvolucao(student.nome)}</option>`).join('')
          : '<option value="">Nenhum aluno disponível</option>';
      } else {
        alunoSelect.value = alunosVisiveis[0]?.id || '';
        const nomeFiltro = document.getElementById('evolucao-aluno-nome-filtro');
        if (nomeFiltro) nomeFiltro.textContent = alunosVisiveis[0]?.nome || 'Nenhum aluno vinculado';
      }
      atualizarQuesitosEvolucao();
      renderRelatorioEvolucao();
    })
    .catch(error => {
      evolucaoRegistros = [];
      evolucaoFrequencias = [];
      evolucaoGeralRelatorios = [];
      alunoSelect.innerHTML = '<option value="">Não foi possível carregar</option>';
      renderRelatorioEvolucao();
      toast(error.message || 'Não foi possível carregar os relatórios.', 'bi-x-circle', 'danger');
    });
}

function atualizarQuesitosEvolucao() {
  const alunoId = document.getElementById('evolucao-aluno')?.value;
  const quesitoSelect = document.getElementById('evolucao-quesito');
  if (!quesitoSelect) return;
  const quesitos = [...new Map(evolucaoRegistros.filter(item => String(item.aluno_id) === String(alunoId)).map(item => [item.quesito_id, item.quesito])).entries()];
  quesitoSelect.innerHTML = '<option value="__todos">Todos os quesitos</option>' + quesitos.map(([id, titulo]) => `<option value="${id}">${escapeEvolucao(titulo)}</option>`).join('');
}

function renderRelatorioEvolucao() {
  evolucaoPagina = 1;
  const alunoId = document.getElementById('evolucao-aluno')?.value;
  const quesitoId = document.getElementById('evolucao-quesito')?.value || '__todos';
  const periodo = document.getElementById('evolucao-periodo')?.value || '__todos';
  const periodoGrafico = document.getElementById('evolucao-grafico-periodo')?.value || 'semanal';
  const inicio = document.getElementById('evolucao-inicio')?.value || '';
  const fim = document.getElementById('evolucao-fim')?.value || '';
  const aluno = students.find(student => String(student.id) === String(alunoId));
  const resumoPeriodo = evolucaoGeralRelatorios.find(resumo => String(resumo.aluno_id) === String(alunoId) && resumo.periodo === periodoGrafico);
  const datasAluno = evolucaoRegistros
    .filter(item => String(item.aluno_id) === String(alunoId))
    .map(item => String(item.data || ''))
    .filter(Boolean)
    .sort();
  const dataDiariaSelecionada = periodoGrafico === 'diario' ? (fim || inicio) : '';
  const fimPeriodo = dataDiariaSelecionada || resumoPeriodo?.data_fim || datasAluno[datasAluno.length - 1] || '';
  const inicioPeriodo = calcularInicioJanelaEvolucao(periodoGrafico, fimPeriodo) || resumoPeriodo?.data_inicio || '';
  const inicioEfetivo = inicioPeriodo && inicio && inicio > inicioPeriodo ? inicio : inicioPeriodo || inicio;
  const fimEfetivo = fimPeriodo && fim && fim < fimPeriodo ? fim : fimPeriodo || fim;
  const dentroDaJanela = item => (!inicioEfetivo || item.data >= inicioEfetivo) && (!fimEfetivo || item.data <= fimEfetivo);
  const registrosNaJanela = evolucaoRegistros.filter(item => String(item.aluno_id) === String(alunoId) && dentroDaJanela(item));
  const janelaValida = Number.isFinite(converterDataEvolucaoParaUtc(inicioEfetivo))
    && Number.isFinite(converterDataEvolucaoParaUtc(fimEfetivo))
    && inicioEfetivo <= fimEfetivo;
  const diasEsperadosJanela = periodoGrafico === 'diario'
    ? (janelaValida ? 1 : 0)
    : contarDiasUteisJanelaEvolucao(inicioEfetivo, fimEfetivo);
  const datasAvaliadasJanela = new Set(registrosNaJanela.map(item => String(item.data || '')).filter(Boolean));
  const datasUteisAvaliadasJanela = new Set(registrosNaJanela
    .filter(item => {
      const timestamp = converterDataEvolucaoParaUtc(item.data);
      if (!Number.isFinite(timestamp)) return false;
      const diaSemana = new Date(timestamp).getUTCDay();
      return diaSemana !== 0 && diaSemana !== 6;
    })
    .map(item => String(item.data)));
  const periodosAvaliados = new Set(registrosNaJanela
    .map(item => String(item.periodo || '').trim().toLowerCase())
    .filter(item => item === 'manha' || item === 'tarde')).size;
  const diasUteisAvaliados = datasUteisAvaliadasJanela.size;
  const temDadosSuficientes = periodoGrafico === 'diario'
    ? datasAvaliadasJanela.size >= 1 && periodosAvaliados >= 2
    : diasEsperadosJanela > 0 && diasUteisAvaliados >= diasEsperadosJanela;
  const avaliacoesEsperadas = diasEsperadosJanela * (periodo === '__todos' ? 2 : 1);
  const registrosGrafico = registrosNaJanela.filter(item => periodo === '__todos' || String(item.periodo) === periodo);
  const registros = registrosGrafico.filter(item => quesitoId === '__todos' || String(item.quesito_id) === String(quesitoId));
  const frequencias = evolucaoFrequencias.filter(item => String(item.aluno_id) === String(alunoId) && dentroDaJanela(item));
  const faltas = frequencias.filter(item => Number(item.presente) === 0);
  const nomeEl = document.getElementById('evolucao-aluno-nome');
  const metaEl = document.getElementById('evolucao-aluno-meta');
  if (nomeEl) nomeEl.textContent = aluno?.nome || 'Selecione um aluno';
  if (metaEl) metaEl.textContent = aluno ? `Matrícula ${aluno.matricula || '—'} · Turma ${aluno.turma || '—'} · ${aluno.curso || '—'}` : '';
  const resumo = document.getElementById('evolucao-resumo');
  if (resumo) resumo.textContent = `${registros.length} ${registros.length === 1 ? 'avaliação' : 'avaliações'} · ${faltas.length} ${faltas.length === 1 ? 'falta' : 'faltas'}`;
  evolucaoGraficoRegistrosVisiveis = registros;
  evolucaoTabelaRegistrosVisiveis = registros;
  evolucaoTabelaFrequenciasVisiveis = frequencias;
  evolucaoGraficoEstadoSuficiencia = {
    suficiente: temDadosSuficientes,
    periodo: periodoGrafico,
    diasUteisAvaliados,
    diasUteisEsperados: diasEsperadosJanela,
    periodosAvaliados,
    periodosEsperados: 2,
    avaliacoesEsperadas,
  };
  evolucaoTabelaAvaliacoesEsperadas = avaliacoesEsperadas;
  const viewportGrafico = document.getElementById('evolucao-grafico-viewport');
  if (viewportGrafico) viewportGrafico.scrollLeft = 0;
  desenharGraficoEvolucao(registros, evolucaoGraficoEstadoSuficiencia);
  observarRedimensionamentoGrafico();
  renderTabelaEvolucao(registros, frequencias, avaliacoesEsperadas);
}

function atualizarFiltrosPeriodoEvolucao() {
  const diario = document.getElementById('evolucao-grafico-periodo')?.value === 'diario';
  const periodos = [...document.querySelectorAll('input[name="evolucao-periodo"]')];
  periodos.forEach(opcao => {
    if (diario) opcao.checked = true;
    opcao.disabled = diario;
    opcao.closest('label')?.classList.toggle('is-disabled', diario);
  });
  const selecionados = periodos.filter(opcao => opcao.checked);
  const hiddenPeriodo = document.getElementById('evolucao-periodo');
  if (hiddenPeriodo) {
    hiddenPeriodo.value = selecionados.length === periodos.length ? '__todos' : selecionados[0]?.value || '__todos';
  }
}

function observarRedimensionamentoGrafico() {
  const viewport = document.getElementById('evolucao-grafico-viewport');
  if (!viewport || evolucaoGraficoResizeObserver || typeof ResizeObserver === 'undefined') return;

  evolucaoGraficoResizeObserver = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const chave = `${Math.round(width)}x${Math.round(height)}`;
    if (width <= 0 || height <= 0 || chave === evolucaoGraficoResizeKey) return;
    evolucaoGraficoResizeKey = chave;
    desenharGraficoEvolucao(evolucaoGraficoRegistrosVisiveis, evolucaoGraficoEstadoSuficiencia);
  });
  evolucaoGraficoResizeObserver.observe(viewport);
}

function atualizarControleGraficoExpandido() {
  const stage = document.getElementById('evolucao-grafico-mobile-stage');
  const botao = document.getElementById('evolucao-grafico-expandir');
  if (!stage || !botao) return;
  const expandido = document.fullscreenElement === stage || stage.classList.contains('is-expanded-fallback');
  const icone = botao.querySelector('i');
  const texto = botao.querySelector('span');
  if (icone) icone.className = `bi ${expandido ? 'bi-fullscreen-exit' : 'bi-arrows-fullscreen'}`;
  if (texto) texto.textContent = expandido ? 'Voltar ao relatório' : 'Expandir gráfico';
  botao.setAttribute('aria-pressed', String(expandido));
  botao.setAttribute('aria-label', expandido ? 'Fechar gráfico expandido' : 'Expandir gráfico para tela cheia');
}

async function alternarGraficoExpandido() {
  const stage = document.getElementById('evolucao-grafico-mobile-stage');
  if (!stage || window.innerWidth > 768) return;
  const expandido = document.fullscreenElement === stage || stage.classList.contains('is-expanded-fallback');
  if (expandido) {
    if (document.fullscreenElement === stage) {
      try {
        await document.exitFullscreen();
      } catch (error) {
        console.error('Não foi possível fechar o gráfico em tela cheia:', error);
        return;
      }
    } else {
      stage.classList.remove('is-expanded-fallback', 'is-landscape-fallback');
      document.documentElement.classList.remove('chart-expanded');
      document.body.classList.remove('chart-expanded');
      if (screen.orientation && typeof screen.orientation.unlock === 'function') screen.orientation.unlock();
    }
    atualizarControleGraficoExpandido();
    return;
  }

  document.documentElement.classList.add('chart-expanded');
  document.body.classList.add('chart-expanded');
  try {
    if (typeof stage.requestFullscreen === 'function') {
      await stage.requestFullscreen();
    } else {
      stage.classList.add('is-expanded-fallback');
    }
  } catch (error) {
    stage.classList.add('is-expanded-fallback');
    console.info('Tela cheia não disponível; usando expansão visual do gráfico.', error);
  }

  if (screen.orientation && typeof screen.orientation.lock === 'function') {
    try {
      await screen.orientation.lock('landscape');
      stage.classList.remove('is-landscape-fallback');
    } catch (error) {
      stage.classList.add('is-expanded-fallback', 'is-landscape-fallback');
      console.info('Orientação paisagem não disponível; girando o gráfico na tela.', error);
    }
  } else {
    stage.classList.add('is-expanded-fallback', 'is-landscape-fallback');
  }
  atualizarControleGraficoExpandido();
}

function converterDataEvolucaoParaUtc(data) {
  const correspondencia = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!correspondencia) return NaN;
  return Date.UTC(Number(correspondencia[1]), Number(correspondencia[2]) - 1, Number(correspondencia[3]));
}

function formatarDataEvolucaoUtc(timestamp) {
  const data = new Date(timestamp);
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}-${String(data.getUTCDate()).padStart(2, '0')}`;
}

function calcularInicioJanelaEvolucao(periodo, dataFim) {
  const timestampFim = converterDataEvolucaoParaUtc(dataFim);
  if (!Number.isFinite(timestampFim)) return '';
  const data = new Date(timestampFim);
  if (periodo === 'diario') return formatarDataEvolucaoUtc(timestampFim);
  if (periodo === 'semanal') {
    data.setUTCDate(data.getUTCDate() - 6);
    return formatarDataEvolucaoUtc(data.getTime());
  }
  const meses = { mensal: 1, bimestral: 2, semestral: 6, anual: 12 }[periodo];
  if (!meses) return '';
  const indiceMes = data.getUTCFullYear() * 12 + data.getUTCMonth() - meses;
  const ano = Math.floor(indiceMes / 12);
  const mes = ((indiceMes % 12) + 12) % 12;
  const ultimoDiaMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return formatarDataEvolucaoUtc(Date.UTC(ano, mes, Math.min(data.getUTCDate(), ultimoDiaMes)));
}

function contarDiasUteisJanelaEvolucao(inicio, fim) {
  const timestampInicio = converterDataEvolucaoParaUtc(inicio);
  const timestampFim = converterDataEvolucaoParaUtc(fim);
  if (!Number.isFinite(timestampInicio) || !Number.isFinite(timestampFim) || timestampInicio > timestampFim) return 0;
  let diasUteis = 0;
  for (let timestamp = timestampInicio; timestamp <= timestampFim; timestamp += 86400000) {
    const diaSemana = new Date(timestamp).getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) diasUteis++;
  }
  return diasUteis;
}

function chaveRegistroEvolucao(item) {
  return String(item.registro_id ?? `${item.data}|${item.data_hora_registro || ''}|${item.periodo}`);
}

function chaveIndiceQuesitoEvolucao(item) {
  return `${String(item.quesito_id)}|${chaveRegistroEvolucao(item)}`;
}

function formatarPercentualEvolucao(valor) {
  return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcularIndicesAcumuladosQuesitos(registros, avaliacoesEsperadas) {
  const grupos = new Map();
  registros.forEach(item => {
    const peso = Number(item.peso);
    const valencia = item.valencia === null || item.valencia === undefined || item.valencia === '' ? NaN : Number(item.valencia);
    if (!Number.isFinite(peso) || peso <= 0 || !Number.isFinite(valencia) || valencia < -1 || valencia > 1) return;
    const id = String(item.quesito_id);
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push({ item, peso, valencia });
  });

  const indices = new Map();
  grupos.forEach(respostas => {
    respostas.sort((a, b) => String(a.item.data).localeCompare(String(b.item.data))
      || String(a.item.data_hora_registro || '').localeCompare(String(b.item.data_hora_registro || ''))
      || String(a.item.periodo).localeCompare(String(b.item.periodo)));
    const pesoMedio = respostas.reduce((total, resposta) => total + resposta.peso, 0) / respostas.length;
    const pontuacaoMaxima = Number(avaliacoesEsperadas) * pesoMedio;
    if (!Number.isFinite(pontuacaoMaxima) || pontuacaoMaxima <= 0) return;
    let pontuacaoAcumulada = 0;
    respostas.forEach(({ item, peso, valencia }) => {
      pontuacaoAcumulada += peso * valencia;
      const percentual = ((pontuacaoAcumulada + pontuacaoMaxima) / (2 * pontuacaoMaxima)) * 100;
      const indice = Math.round(Math.max(0, Math.min(100, percentual)) * 100) / 100;
      indices.set(chaveIndiceQuesitoEvolucao(item), indice);
    });
  });
  return indices;
}

function desenharGraficoEvolucao(registros, suficiencia = null) {
  const svg = document.getElementById('evolucao-grafico');
  const viewport = document.getElementById('evolucao-grafico-viewport');
  const eixo = document.getElementById('evolucao-grafico-eixo');
  const legenda = document.getElementById('evolucao-legenda');
  const legendaEscala = document.getElementById('evolucao-escala-legenda');
  if (!svg || !legenda || !legendaEscala) return;
  const dimensoesViewport = viewport?.getBoundingClientRect();
  const larguraVisivel = dimensoesViewport?.width > 0 ? dimensoesViewport.width : 760;
  const H = Math.max(220, Math.round(dimensoesViewport?.height || 320));
  let W = larguraVisivel;
  const atualizarTamanhoSvg = largura => {
    svg.setAttribute('viewBox', `0 0 ${largura} ${H}`);
    svg.style.setProperty('--evolucao-grafico-largura', `${largura}px`);
    if (eixo) eixo.textContent = largura > larguraVisivel + 1
      ? 'Registros: data, hora e período · role horizontalmente para ver todos os pontos'
      : 'Registros: data, hora e período';
  };
  atualizarTamanhoSvg(W);
  const alunoId = document.getElementById('evolucao-aluno')?.value;
  const quesitos = [...new Map(registros.map(item => [String(item.quesito_id), item.quesito])).entries()]
    .sort(([idA, tituloA], [idB, tituloB]) => String(tituloA).localeCompare(String(tituloB), 'pt-BR') || idA.localeCompare(idB));
  const quesitosParaCores = [...new Map(evolucaoRegistros
    .filter(item => String(item.aluno_id) === String(alunoId))
    .map(item => [String(item.quesito_id), item.quesito])).entries()]
    .sort(([idA, tituloA], [idB, tituloB]) => String(tituloA).localeCompare(String(tituloB), 'pt-BR') || idA.localeCompare(idB));
  const mapaCores = gerarMapaCoresQuesitos(quesitosParaCores);
  const coresQuesitos = new Map(quesitos.map(([id, titulo]) => [id, obterCorQuesito(id, titulo, mapaCores)]));
  legenda.innerHTML = quesitos.map(([id, titulo]) => `<div style="display:flex;align-items:center;gap:9px;font-size:13px;line-height:1.2;font-family:inherit"><span style="display:inline-block;width:22px;height:3px;border-radius:2px;background:${coresQuesitos.get(id)}"></span><span>${escapeEvolucao(titulo)}</span></div>`).join('')
    || '<span style="font-size:13px;color:var(--text-muted)">Sem dados para o filtro.</span>';
  legendaEscala.innerHTML = escalaOperacionalDesempenho.map(faixa => `<div style="display:flex;align-items:flex-start;gap:7px;font-size:13px;line-height:1.2;font-family:inherit"><span style="display:inline-block;width:8px;height:8px;flex:0 0 8px;margin-top:1px;border-radius:50%;background:${faixa.cor}"></span><span>${escapeEvolucao(faixa.descricao)} <small style="font-size:inherit;color:var(--text-muted)">${escapeEvolucao(faixa.faixa)}</small></span></div>`).join('');
  if (suficiencia && !suficiencia.suficiente) {
    const mensagem = 'O período selecionado não possui avaliações suficientes para exibir o gráfico.';
    const detalhe = suficiencia.periodo === 'diario'
      ? `São necessárias avaliações nos períodos da manhã e da tarde; encontrados ${suficiencia.periodosAvaliados} de ${suficiencia.periodosEsperados}.`
      : suficiencia.diasUteisEsperados > 0
        ? `São necessárias avaliações em todos os ${suficiencia.diasUteisEsperados} dias úteis do período; encontrados ${suficiencia.diasUteisAvaliados}.`
        : 'Registre avaliações nos dias úteis do período selecionado.';
    svg.innerHTML = `<text x="${W / 2}" y="${H / 2 - 8}" text-anchor="middle" fill="#718077" font-size="12"><tspan x="${W / 2}">${escapeEvolucao(mensagem)}</tspan><tspan x="${W / 2}" dy="20" font-size="10">${escapeEvolucao(detalhe)}</tspan></text>`;
    return;
  }
  if (!registros.length) {
    svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#7b8b81" font-size="13">Sem dados para o filtro selecionado</text>`;
    return;
  }
  const eventosMap = new Map();
  registros.forEach(item => {
    const chave = String(item.registro_id ?? `${item.data}|${item.data_hora_registro || ''}|${item.periodo}`);
    if (!eventosMap.has(chave)) {
      eventosMap.set(chave, {
        chave,
        data: item.data,
        hora: item.data_hora_registro,
        periodo: item.periodo,
        registros: [],
      });
    }
    eventosMap.get(chave).registros.push(item);
  });
  const eventos = [...eventosMap.values()]
    .sort((a, b) => String(a.data).localeCompare(String(b.data)) || String(a.hora).localeCompare(String(b.hora)) || String(a.periodo).localeCompare(String(b.periodo)));
  const espacamentoMinimoEvento = 130;
  W = Math.max(larguraVisivel, 68 + 18 + Math.max(0, eventos.length - 1) * espacamentoMinimoEvento);
  atualizarTamanhoSvg(W);
  const indiceEvento = new Map(eventos.map((evento, index) => [evento.chave, index]));
  const indicesAcumulados = calcularIndicesAcumuladosQuesitos(registros, suficiencia?.avaliacoesEsperadas);
  const series = quesitos.map(([id, titulo]) => ({
    id,
    titulo,
    cor: coresQuesitos.get(id),
    pontos: registros
      .filter(item => String(item.quesito_id) === id)
      .map(item => {
        const indice = indicesAcumulados.get(chaveIndiceQuesitoEvolucao(item));
        if (indice === undefined) return null;
        const eventoIndex = indiceEvento.get(chaveRegistroEvolucao(item));
        return eventoIndex === undefined ? null : { item, eventoIndex, indice };
      })
      .filter(Boolean)
      .sort((a, b) => a.eventoIndex - b.eventoIndex),
  })).filter(serie => serie.pontos.length);
  if (!series.length) {
    svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#7b8b81" font-size="13">Sem avaliações válidas para o filtro selecionado</text>`;
    return;
  }
  const left = 68, right = 18, top = 20, bottom = 46, plotW = W - left - right, plotH = H - top - bottom;
  const posicaoEvento = index => eventos.length === 1 ? left + plotW / 2 : left + (index / (eventos.length - 1)) * plotW;
  const y = indice => top + plotH - (indice / 100) * plotH;
  const horaFormatada = valor => {
    const match = String(valor || '').match(/(?:\d{4}-\d{2}-\d{2}[ T])?(\d{2}:\d{2})/);
    return match ? match[1] : '--:--';
  };
  const periodoFormatado = periodo => periodo === 'tarde' ? 'Tarde' : 'Manhã';
  let parts = '';
  escalaOperacionalDesempenho.forEach(faixa => {
    const ySuperior = y(faixa.maximo);
    const yInferior = y(faixa.minimo);
    parts += `<rect x="${left}" y="${ySuperior}" width="${plotW}" height="${yInferior - ySuperior}" fill="${faixa.cor}" fill-opacity="0.07"/>`;
  });
  for (let indice = 0; indice <= 100; indice += 10) {
    const posicao = y(indice);
    parts += `<line x1="${left}" y1="${posicao}" x2="${W - right}" y2="${posicao}" stroke="#dfe6df" stroke-width="1"/><text x="${left - 10}" y="${posicao + 4}" text-anchor="end" fill="#718077" font-size="13">${indice}%</text>`;
  }
  eventos.forEach((evento, index) => {
    const posicao = posicaoEvento(index);
    const dataLabel = `${evento.data.slice(8, 10)}/${evento.data.slice(5, 7)}`;
    const ancoragem = index === 0 ? 'start' : index === eventos.length - 1 ? 'end' : 'middle';
    parts += `<line x1="${posicao}" y1="${H - bottom + 2}" x2="${posicao}" y2="${H - bottom + 7}" stroke="#cbd8ce" stroke-width="1"/><text x="${posicao}" y="${H - 22}" text-anchor="${ancoragem}" fill="#718077" font-family="Poppins, Arial, sans-serif" font-size="13"><tspan x="${posicao}" dy="0">${dataLabel} ${horaFormatada(evento.hora)}</tspan><tspan x="${posicao}" dy="15">${periodoFormatado(evento.periodo)}</tspan></text>`;
  });
  const pontosNoMesmoNivel = new Map();
  series.forEach(serie => serie.pontos.forEach(ponto => {
    const chave = `${ponto.eventoIndex}|${Math.round(ponto.indice)}`;
    if (!pontosNoMesmoNivel.has(chave)) pontosNoMesmoNivel.set(chave, []);
    pontosNoMesmoNivel.get(chave).push(serie.id);
  }));
  const yVisual = (serie, ponto) => {
    const ids = pontosNoMesmoNivel.get(`${ponto.eventoIndex}|${Math.round(ponto.indice)}`) || [];
    if (ids.length <= 1) return ponto.indice;
    const posicaoSerie = ids.indexOf(serie.id);
    const passo = Math.min(4, 18 / (ids.length - 1));
    const percentualArredondado = Math.round(ponto.indice);
    const posicaoVisual = percentualArredondado <= 5
      ? ponto.indice + posicaoSerie * passo
      : percentualArredondado >= 95
        ? ponto.indice - posicaoSerie * passo
        : ponto.indice + (posicaoSerie - (ids.length - 1) / 2) * passo;
    return Math.max(0, Math.min(100, posicaoVisual));
  };
  series.forEach(serie => {
    const coordenadas = serie.pontos.map(ponto => `${posicaoEvento(ponto.eventoIndex)},${y(yVisual(serie, ponto))}`);
    if (coordenadas.length === 1) {
      const ponto = serie.pontos[0];
      const x = posicaoEvento(ponto.eventoIndex);
      parts += `<line x1="${x - 8}" y1="${y(yVisual(serie, ponto))}" x2="${x + 8}" y2="${y(yVisual(serie, ponto))}" stroke="${serie.cor}" stroke-width="1" stroke-linecap="round"/>`;
    } else {
      parts += `<polyline points="${coordenadas.join(' ')}" fill="none" stroke="${serie.cor}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    serie.pontos.forEach(ponto => {
      const status = interpretarIndiceDesempenho(ponto.indice);
      const titulo = `${escapeEvolucao(serie.titulo)} · ${ponto.item.data} ${horaFormatada(ponto.item.data_hora_registro)} · ${periodoFormatado(ponto.item.periodo)}: ${ponto.indice.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% · ${status.descricao} (${status.faixa})`;
      parts += `<circle cx="${posicaoEvento(ponto.eventoIndex)}" cy="${y(yVisual(serie, ponto))}" r="7" fill="transparent" stroke="none"><title>${titulo}</title></circle>`;
    });
  });
  svg.innerHTML = parts;
}

function criarLinhasDetalhamentoEvolucao(registros, avaliacoesEsperadas) {
  const grupos = new Map();
  const indicesAcumulados = calcularIndicesAcumuladosQuesitos(registros, avaliacoesEsperadas);
  registros.forEach(item => {
    const indice = indicesAcumulados.get(chaveIndiceQuesitoEvolucao(item));
    if (indice === undefined) return;
    const id = String(item.quesito_id);
    if (!grupos.has(id)) grupos.set(id, { id, titulo: item.quesito, registros: [] });
    grupos.get(id).registros.push({ ...item, indice });
  });

  return [...grupos.values()]
    .sort((a, b) => String(a.titulo).localeCompare(String(b.titulo), 'pt-BR') || a.id.localeCompare(b.id))
    .flatMap(grupo => {
      const ordenados = grupo.registros.sort((a, b) => String(a.data).localeCompare(String(b.data))
        || String(a.data_hora_registro || '').localeCompare(String(b.data_hora_registro || ''))
        || String(a.periodo).localeCompare(String(b.periodo)));
      const primeiro = ordenados[0].indice;
      const ultimo = ordenados[ordenados.length - 1].indice;
      const tendencia = ordenados.length < 2
        ? 'Sem histórico comparável'
        : ultimo > primeiro
          ? 'Crescimento líquido'
          : ultimo < primeiro
            ? 'Decrescimento líquido'
            : 'Sem variação líquida';
      const dataInicial = ordenados[0].data;
      const dataFinal = ordenados[ordenados.length - 1].data;
      const intervalo = dataInicial === dataFinal
        ? formatDateBR(dataInicial)
        : `${formatDateBR(dataInicial)} – ${formatDateBR(dataFinal)}`;

      return ordenados.map((item, index) => {
        const anterior = index > 0 ? ordenados[index - 1].indice : null;
        const variacao = anterior === null ? null : Math.round((item.indice - anterior) * 100) / 100;
        const movimento = variacao === null
          ? 'Registro inicial'
          : variacao > 0
            ? `Crescimento +${formatarPercentualEvolucao(variacao)} p.p.`
            : variacao < 0
              ? `Decrescimento ${formatarPercentualEvolucao(variacao)} p.p.`
              : 'Sem variação';
        const hora = String(item.data_hora_registro || '').match(/(?:\d{4}-\d{2}-\d{2}[ T])?(\d{2}:\d{2})/)?.[1] || '';
        return {
          ...item,
          intervalo,
          periodoFormatado: item.periodo === 'tarde' ? 'Tarde' : item.periodo === 'manha' ? 'Manhã' : item.periodo || '—',
          tendencia,
          variacao,
          movimento,
          hora,
        };
      });
    });
}

function renderTabelaEvolucao(registros, frequencias = [], avaliacoesEsperadas = evolucaoTabelaAvaliacoesEsperadas) {
  const tbody = document.getElementById('evolucao-tabela');
  if (!tbody) return;
  const scrollContainer = tbody.closest('.table-scroll');
  if (scrollContainer) scrollContainer.scrollLeft = 0;
  const cabecalho = document.getElementById('evolucao-tabela-cabecalho');
  const colunas = document.getElementById('evolucao-tabela-colunas');
  const titulo = document.getElementById('evolucao-tabela-titulo');
  const tabelaFrequencia = evolucaoTipoTabela === 'frequencia';
  const linhas = (tabelaFrequencia
    ? frequencias.map(item => ({ ...item, tipoRegistro: 'frequencia' }))
      .sort((a, b) => String(b.data).localeCompare(String(a.data))
        || String(b.data_hora_registro || '').localeCompare(String(a.data_hora_registro || '')))
    : criarLinhasDetalhamentoEvolucao(registros, avaliacoesEsperadas));
  if (titulo) titulo.textContent = tabelaFrequencia ? 'Registros de frequência' : 'Evolução detalhada por quesito';
  if (colunas) {
    const larguras = tabelaFrequencia ? ['24%', '35%', '41%'] : ['22%', '10%', '20%', '18%', '30%'];
    colunas.innerHTML = larguras.map(largura => `<col style="width:${largura}">`).join('');
  }
  if (cabecalho) {
    cabecalho.innerHTML = tabelaFrequencia
      ? '<tr style="background:rgba(7,91,45,.06)"><th style="text-align:left;padding:11px;font-size:13px">DATA</th><th style="text-align:left;padding:11px;font-size:13px">PRESENÇA</th><th style="text-align:left;padding:11px;font-size:13px">REGISTRADO POR</th></tr>'
      : '<tr style="background:rgba(7,91,45,.06)"><th style="text-align:left;padding:11px;font-size:13px">INTERVALO AVALIADO</th><th style="text-align:left;padding:11px;font-size:13px">PERÍODO</th><th style="text-align:left;padding:11px;font-size:13px">QUESITO</th><th style="text-align:left;padding:11px;font-size:13px">TENDÊNCIA GERAL</th><th style="text-align:left;padding:11px;font-size:13px">EVOLUÇÃO NO REGISTRO</th></tr>';
  }
  document.querySelectorAll('[data-evolucao-tabela-tipo]').forEach(botao => {
    const ativo = botao.dataset.evolucaoTabelaTipo === evolucaoTipoTabela;
    botao.classList.toggle('is-active', ativo);
    botao.setAttribute('aria-pressed', String(ativo));
  });
  const totalPaginas = Math.max(1, Math.ceil(linhas.length / evolucaoItensPorPagina));
  evolucaoPagina = Math.min(Math.max(1, evolucaoPagina), totalPaginas);
  const inicio = (evolucaoPagina - 1) * evolucaoItensPorPagina;
  const linhasPagina = linhas.slice(inicio, inicio + evolucaoItensPorPagina);
  const linhasHtml = linhasPagina.length ? linhasPagina.map(item => {
    const data = item.data.split('-').reverse().join('/');
    if (tabelaFrequencia) {
      const presente = Number(item.presente) === 1;
      return `<tr><td style="padding:10px;border-bottom:1px solid var(--border)">${data}</td><td style="padding:10px;border-bottom:1px solid var(--border)"><span class="tag ${presente ? 't-ok' : 't-danger'}">${presente ? 'Presente' : 'Faltou'}</span></td><td style="padding:10px;border-bottom:1px solid var(--border);color:var(--text-muted)">${escapeEvolucao(item.usuario_nome || '—')}</td></tr>`;
    }
    const classeTendencia = item.tendencia === 'Crescimento líquido' ? 't-ok' : item.tendencia === 'Decrescimento líquido' ? 't-danger' : 't-tea';
    const classeMovimento = item.variacao > 0 ? 't-ok' : item.variacao < 0 ? 't-danger' : 't-tea';
    const hora = item.hora ? ` ${escapeEvolucao(item.hora)}` : '';
    const evolucao = `<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap"><span>${escapeEvolucao(formatDateBR(item.data) + hora)}</span><strong>${formatarPercentualEvolucao(item.indice)}%</strong><span class="tag ${classeMovimento}">${escapeEvolucao(item.movimento)}</span></div>`;
    return `<tr><td style="padding:10px;border-bottom:1px solid var(--border)">${escapeEvolucao(item.intervalo)}</td><td style="padding:10px;border-bottom:1px solid var(--border)">${escapeEvolucao(item.periodoFormatado)}</td><td style="padding:10px;border-bottom:1px solid var(--border)">${escapeEvolucao(item.quesito)}</td><td style="padding:10px;border-bottom:1px solid var(--border)"><span class="tag ${classeTendencia}">${escapeEvolucao(item.tendencia)}</span></td><td style="padding:10px;border-bottom:1px solid var(--border)">${evolucao}</td></tr>`;
  }).join('') : `<tr><td class="evolucao-mensagem-vazia" colspan="${tabelaFrequencia ? 3 : 5}">${tabelaFrequencia ? 'Nenhuma frequência encontrada para este filtro.' : 'Nenhuma avaliação encontrada para este filtro.'}</td></tr>`;
  tbody.innerHTML = linhasHtml;
  const tabelaScroll = tbody.closest('.table-scroll');
  tabelaScroll?.classList.toggle('table-scroll--empty', linhasPagina.length === 0);
  tabelaScroll?.classList.toggle('table-scroll--partial', linhasPagina.length > 0 && linhasPagina.length < evolucaoItensPorPagina);
  const paginacao = document.getElementById('evolucao-paginacao');
  if (paginacao) {
    paginacao.innerHTML = linhas.length > evolucaoItensPorPagina ? `<button type="button" class="btn-g" ${evolucaoPagina === 1 ? 'disabled' : ''} onclick="mudarPaginaEvolucao(-1)"><i class="bi bi-chevron-left"></i> Anterior</button><span style="font-size:12px;color:var(--text-muted)">Página ${evolucaoPagina} de ${totalPaginas}</span><button type="button" class="btn-g" ${evolucaoPagina === totalPaginas ? 'disabled' : ''} onclick="mudarPaginaEvolucao(1)">Próxima <i class="bi bi-chevron-right"></i></button>` : '';
  }
}

function alternarTabelaEvolucao(tipo) {
  if (!['avaliacoes', 'frequencia'].includes(tipo) || tipo === evolucaoTipoTabela) return;
  evolucaoTipoTabela = tipo;
  evolucaoPagina = 1;
  renderTabelaEvolucao(evolucaoTabelaRegistrosVisiveis, evolucaoTabelaFrequenciasVisiveis);
}

function mudarPaginaEvolucao(direcao) {
  evolucaoPagina += direcao;
  renderTabelaEvolucao(evolucaoTabelaRegistrosVisiveis, evolucaoTabelaFrequenciasVisiveis);
}

function gerarRelatorioEvolucao() {
  const alunoId = document.getElementById('evolucao-aluno')?.value;
  const aluno = students.find(student => String(student.id) === String(alunoId));
  if (!aluno) {
    toast('Selecione um aluno para gerar o relatório.', 'bi-exclamation-triangle', 'amber');
    return;
  }

  const periodoSelecionado = document.getElementById('evolucao-periodo')?.value || '__todos';
  const periodoGrafico = document.getElementById('evolucao-grafico-periodo')?.value || 'semanal';
  const inicio = document.getElementById('evolucao-inicio')?.value || '';
  const fim = document.getElementById('evolucao-fim')?.value || '';
  const registros = evolucaoTabelaRegistrosVisiveis;
  const frequencias = evolucaoTabelaFrequenciasVisiveis;
  const faltas = frequencias.filter(item => Number(item.presente) === 0);
  const quesito = document.getElementById('evolucao-quesito')?.selectedOptions[0]?.textContent || 'Todos os quesitos';
  const periodoTexto = periodoSelecionado === '__todos' ? 'Todos os períodos' : periodoSelecionado === 'manha' ? 'Manhã' : 'Tarde';
  const periodoGraficoTexto = { diario: 'Diário', semanal: 'Semanal', mensal: 'Mensal', bimestral: 'Bimestral', semestral: 'Semestral', anual: 'Anual' }[periodoGrafico] || 'Semanal';
  const periodo = `${periodoGraficoTexto} · ${periodoTexto} | ${inicio || fim ? `${formatDateBR(inicio)} a ${formatDateBR(fim)}` : 'Todos os registros disponíveis'}`;
  const linhasEvolucao = criarLinhasDetalhamentoEvolucao(registros, evolucaoTabelaAvaliacoesEsperadas);
  const tabela = linhasEvolucao.length
    ? linhasEvolucao.map(item => `<tr><td>${escapeHtmlRelatorio(item.intervalo)}</td><td>${escapeHtmlRelatorio(item.periodoFormatado)}</td><td>${escapeHtmlRelatorio(item.quesito)}</td><td>${escapeHtmlRelatorio(item.tendencia)}</td><td>${formatDateBR(item.data)}${item.hora ? ` ${escapeHtmlRelatorio(item.hora)}` : ''} — ${formatarPercentualEvolucao(item.indice)}% · ${escapeHtmlRelatorio(item.movimento)}</td></tr>`).join('')
    : '<tr><td colspan="5" class="vazio">Nenhuma avaliação encontrada para os filtros selecionados.</td></tr>';
  const tabelaFrequencia = frequencias.length
    ? [...frequencias].sort((a, b) => String(b.data).localeCompare(String(a.data))).map(item => `<tr><td>${formatDateBR(item.data)}</td><td>${Number(item.presente) === 1 ? 'Veio' : 'Faltou'}</td><td>${escapeHtmlRelatorio(item.usuario_nome || '—')}</td></tr>`).join('')
    : '<tr><td colspan="3" class="vazio">Nenhum registro de frequência encontrado para os filtros selecionados.</td></tr>';
  const grafico = document.getElementById('evolucao-grafico')?.outerHTML || '';
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de evolução - ${escapeHtmlRelatorio(aluno.nome)}</title><style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#203326;margin:0;font-size:11px;line-height:1.5}header{border-bottom:4px solid #ffb000;padding:0 0 16px;margin-bottom:22px;display:flex;justify-content:space-between;gap:20px;align-items:flex-start}h1{font-size:23px;color:#075b2d;margin:0 0 4px}h2{font-size:13px;color:#075b2d;margin:24px 0 8px;border-bottom:1px solid #d8e7d5;padding-bottom:6px;text-transform:uppercase;letter-spacing:.04em}.marca{font-size:10px;color:#718074;text-align:right}.identificacao{display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px;background:#f1f8ef;border:1px solid #d7e8d2;border-radius:8px;padding:14px}.campo b{display:block;color:#718074;font-size:9px;text-transform:uppercase;letter-spacing:.06em}.campo span{font-weight:bold;font-size:12px}.resumo{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.indicador{border-left:3px solid #2f8f5b;background:#f8fbf7;padding:10px}.indicador b{display:block;font-size:18px;color:#075b2d}.indicador span{color:#718074;font-size:10px}.grafico{border:1px solid #d8e7d5;border-radius:8px;padding:8px;margin-top:10px}.grafico svg{width:100%;height:auto;max-height:270px}table{width:100%;border-collapse:collapse;font-size:10px}th{text-align:left;background:#075b2d;color:white;padding:8px}td{padding:8px;border-bottom:1px solid #e3ece1;vertical-align:top}tr:nth-child(even){background:#f7faf6}.vazio{text-align:center;color:#718074;padding:20px}footer{margin-top:30px;border-top:1px solid #d8e7d5;padding-top:12px;color:#718074;font-size:10px;display:flex;justify-content:space-between}@media print{.grafico{break-inside:avoid}table{break-inside:auto}tr{break-inside:avoid;break-after:auto}}
  </style></head><body><header><div><h1>Relatório de evolução e frequência</h1><div>Acompanhamento pedagógico, avaliações e controle de faltas</div></div><div class="marca">Sistema PCD<br>Emitido em ${formatDateBR(new Date().toISOString().slice(0,10))}</div></header>
    <section class="identificacao"><div class="campo"><b>Aluno</b><span>${escapeHtmlRelatorio(aluno.nome)}</span></div><div class="campo"><b>Matrícula</b><span>${escapeHtmlRelatorio(aluno.matricula || '—')}</span></div><div class="campo"><b>Turma</b><span>${escapeHtmlRelatorio(aluno.turma || '—')}</span></div><div class="campo"><b>Curso</b><span>${escapeHtmlRelatorio(aluno.curso || '—')}</span></div><div class="campo"><b>Quesito</b><span>${escapeHtmlRelatorio(quesito)}</span></div><div class="campo"><b>Período</b><span>${escapeHtmlRelatorio(periodo)}</span></div></section>
    <h2>Resumo do acompanhamento</h2><div class="resumo"><div class="indicador"><b>${registros.length}</b><span>avaliações de quesitos</span></div><div class="indicador"><b>${frequencias.length}</b><span>registros de frequência</span></div><div class="indicador"><b>${faltas.length}</b><span>faltas registradas</span></div></div>
    <h2>Evolução observada</h2><div class="grafico">${grafico}</div>
    <h2>Evolução detalhada por quesito</h2><table><thead><tr><th>Intervalo avaliado</th><th>Período</th><th>Quesito</th><th>Tendência geral</th><th>Evolução no registro</th></tr></thead><tbody>${tabela}</tbody></table>
    <h2>Registros de frequência</h2><table><thead><tr><th>Data</th><th>Presença</th><th>Registrado por</th></tr></thead><tbody>${tabelaFrequencia}</tbody></table>
    <footer><span>Documento gerado pelo Sistema PCD</span><span>Assinatura: ______________________________</span></footer></body></html>`;
  const janela = window.open('', '_blank', 'width=960,height=760');
  if (!janela) { toast('Permita pop-ups para gerar o relatório.', 'bi-x-circle', 'danger'); return; }
  janela.document.write(html); janela.document.close(); janela.focus();
  janela.onload = () => { janela.print(); };
  toast('Relatório preparado para impressão ou PDF.', 'bi-file-earmark-pdf', 'success');
}

function escapeHtmlRelatorio(value) {
  return String(value ?? '—').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
}

function dataLocalAvaliacao() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
}

function obterAvaliacao(data, periodo) {
  return avaliacaoDados.avaliacoes.find(item => item.data === data && item.periodo === periodo) || null;
}

function podeEditarAvaliacao(data, periodo = '') {
  const hoje = dataLocalAvaliacao();
  const ontem = new Date(`${hoje}T12:00:00`);
  ontem.setDate(ontem.getDate() - 1);
  const dataLimite = ontem.toISOString().slice(0, 10);
  if (data < dataLimite || data > hoje) return false;
  if (data !== hoje) return true;
  const horaAtual = new Date().getHours();
  if (periodo === 'manha') return horaAtual >= 7 && horaAtual < 12;
  if (periodo === 'tarde') return horaAtual >= 12 && horaAtual < 17;
  return horaAtual >= 7 && horaAtual < 17;
}

function rotuloPeriodoAvaliacao(periodo) {
  return periodo === 'manha' ? 'Manhã' : 'Tarde';
}

function horarioPermitidoAvaliacao(periodo) {
  return periodo === 'manha' ? '07:00 as 12:00' : '12:00 as 17:00';
}

function avisarAvaliacaoIndisponivel(periodo) {
  toast(`A avaliação da ${rotuloPeriodoAvaliacao(periodo)} está disponível das ${horarioPermitidoAvaliacao(periodo)}.`, 'bi-clock', 'amber');
}

function obterFrequenciaApoio(data) {
  return (avaliacaoDados.frequencias || []).find(item => item.data === data) || null;
}

function avisarAlunoFaltou() {
  toast('O aluno está marcado como faltoso nesta data e não pode ser avaliado.', 'bi-exclamation-triangle', 'amber');
}

function montarCardAvaliacao(data, periodo, historico = false) {
  const registro = obterAvaliacao(data, periodo);
  const faltaRegistrada = Number(obterFrequenciaApoio(data)?.presente) === 0;
  const dataAtual = dataLocalAvaliacao();
  const editavel = !historico && data < dataAtual ? true : podeEditarAvaliacao(data, periodo);
  const ontem = new Date(`${dataAtual}T12:00:00`);
  ontem.setDate(ontem.getDate() - 1);
  const dataAnterior = ontem.toISOString().slice(0, 10);
  const podeAvaliarHistorico = historico && !registro && data === dataAnterior && editavel;
  const titulo = rotuloPeriodoAvaliacao(periodo);
  const icone = periodo === 'manha' ? 'bi-sun-fill' : 'bi-sunset-fill';
  const bloqueado = Boolean(registro && (!editavel || faltaRegistrada));
  const classe = registro ? (bloqueado ? 'avaliacao-dia-card avaliacao-dia-card--bloqueado' : 'avaliacao-dia-card avaliacao-dia-card--avaliado') : 'avaliacao-dia-card avaliacao-dia-card--pendente';
  const status = registro
    ? `<span class="avaliacao-status ${bloqueado ? 'avaliacao-status--bloqueado' : 'avaliacao-status--ok'}"><i class="bi ${bloqueado ? 'bi-eye' : 'bi-check-circle-fill'}"></i>${faltaRegistrada ? 'Falta registrada · somente leitura' : bloqueado ? 'Avaliado · somente leitura' : 'Avaliado'}</span>`
    : faltaRegistrada
      ? '<span class="avaliacao-status avaliacao-status--bloqueado"><i class="bi bi-person-x"></i>Aluno faltou</span>'
      : '<span class="avaliacao-status"><i class="bi bi-dash-circle"></i>Não avaliado</span>';
  const acao = registro ? (bloqueado ? 'Visualizar' : 'Editar') : (faltaRegistrada || !editavel ? 'Indisponível' : 'Avaliar');
  const acaoIcone = registro ? (bloqueado ? 'bi-eye' : 'bi-pencil-square') : (faltaRegistrada || !editavel ? 'bi-lock' : 'bi-clipboard2-check');
  const podeExcluir = Boolean(registro && !historico && data === dataAtual && !bloqueado);
  let botao = '';
  if (registro) {
    const botaoExcluir = podeExcluir ? `<button type="button" class="btn-g avaliacao-excluir-btn" title="Excluir avaliação do dia" aria-label="Excluir avaliação de ${rotuloPeriodoAvaliacao(periodo)}" onclick="excluirAvaliacaoAtual(${registro.id}, '${periodo}')"><i class="bi bi-trash3"></i></button>` : '';
    botao = `${botaoExcluir}<div class="avaliacao-acoes"><button type="button" class="avaliacao-acao-principal ${bloqueado ? 'btn-g' : 'btn-g avaliacao-editar-btn'}" onclick="abrirAvaliacao('${data}','${periodo}', '${bloqueado ? 'visualizar' : 'editar'}')"><i class="bi ${acaoIcone}"></i> ${acao}</button></div>`;
  } else if (!historico || podeAvaliarHistorico) {
    botao = faltaRegistrada
      ? `<button type="button" class="btn-p avaliacao-acao-principal avaliacao-acao-indisponivel" aria-disabled="true" onclick="avisarAlunoFaltou()" title="O aluno está marcado como faltoso"><i class="bi bi-person-x"></i> Indisponível</button>`
      : editavel
      ? `<button type="button" class="btn-p avaliacao-acao-principal" onclick="abrirAvaliacao('${data}','${periodo}', 'avaliar')"><i class="bi bi-clipboard2-check"></i> Avaliar</button>`
      : `<button type="button" class="btn-p avaliacao-acao-principal avaliacao-acao-indisponivel" aria-disabled="true" onclick="avisarAvaliacaoIndisponivel('${periodo}')" title="Avaliação disponível das ${horarioPermitidoAvaliacao(periodo)}"><i class="bi bi-lock"></i> Indisponível</button>`;
  }
  const cliqueHistorico = historico && registro ? ` onclick="if (!event.target.closest('button')) abrirAvaliacao('${data}', '${periodo}', 'visualizar')"` : '';
  return `<article class="${classe}${historico ? ' avaliacao-historico-card' : ''}"${cliqueHistorico} style="border-left-color:${registro ? (bloqueado ? '#6b7280' : '#16a34a') : '#f4b400'};">
    <div class="avaliacao-card-cabecalho">
      <div class="avaliacao-card-identidade">
        <span class="avaliacao-periodo-icone"><i class="bi ${icone}"></i></span>
        <div class="avaliacao-card-periodo">
          <div class="avaliacao-card-titulo">${titulo}</div>
          <div class="avaliacao-card-data"><i class="bi bi-clock"></i>${horarioPermitidoAvaliacao(periodo)}</div>
        </div>
      </div>
    </div>
    <div class="avaliacao-card-rodape">${status}${botao}</div>
  </article>`;
}

function inicializarCalendarioAvaliacao() {
  const picker = document.getElementById('avaliacao-data-picker');
  const trigger = document.getElementById('avaliacao-historico-data-filtro');
  const popup = document.getElementById('avaliacao-data-picker-popup');
  const input = document.getElementById('avaliacao-historico-data-valor');
  if (!picker || !trigger || !popup || !input || picker.dataset.inicializado === 'true') return;
  picker.dataset.inicializado = 'true';

  const atualizarTextoBotao = () => {
    const label = trigger.querySelector('span');
    if (label) label.textContent = input.value ? formatDateBR(input.value) : 'Selecionar data';
  };

  const renderizarPopup = (dataBase = input.value || dataLocalAvaliacao()) => {
    const [anoBase, mesBase, diaBase] = dataBase.split('-').map(Number);
    const dataReferencia = new Date(anoBase || new Date().getFullYear(), (mesBase || 1) - 1, diaBase || 1);
    const mesAtual = new Date(dataReferencia.getFullYear(), dataReferencia.getMonth(), 1);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const primeiroDia = new Date(mesAtual.getFullYear(), mesAtual.getMonth(), 1);
    const inicio = (primeiroDia.getDay() + 6) % 7;
    const totalDias = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 0).getDate();
    const dias = [];
    for (let indice = 0; indice < inicio; indice += 1) dias.push('<span class="avaliacao-data-picker-dia is-outside"></span>');
    for (let dia = 1; dia <= totalDias; dia += 1) {
      const data = `${mesAtual.getFullYear()}-${String(mesAtual.getMonth() + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      const classes = ['avaliacao-data-picker-dia'];
      if (data === input.value) classes.push('is-selected');
      if (data === dataLocalAvaliacao()) classes.push('is-today');
      if (new Date(`${data}T12:00:00`).getTime() > hoje.getTime()) classes.push('is-outside');
      dias.push(`<button type="button" class="${classes.join(' ')}" data-avaliacao-selecionar="${data}" ${new Date(`${data}T12:00:00`).getTime() > hoje.getTime() ? 'disabled' : ''}>${dia}</button>`);
    }
    popup.innerHTML = `
      <div class="avaliacao-data-picker-cabecalho">
        <button type="button" class="btn-g avaliacao-data-picker-nav" data-avaliacao-mes="-1" aria-label="Mês anterior"><i class="bi bi-chevron-left"></i></button>
        <span class="avaliacao-data-picker-mes">${mesAtual.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
        <button type="button" class="btn-g avaliacao-data-picker-nav" data-avaliacao-mes="1" aria-label="Próximo mês"><i class="bi bi-chevron-right"></i></button>
      </div>
      <div class="avaliacao-data-picker-semana">
        ${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(dia => `<span>${dia}</span>`).join('')}
      </div>
      <div class="avaliacao-data-picker-dias">${dias.join('')}</div>
      <button type="button" class="avaliacao-data-picker-limpar" data-avaliacao-limpar>Limpar filtro</button>
    `;
    popup.querySelectorAll('[data-avaliacao-selecionar]').forEach(botao => {
      botao.addEventListener('click', (event) => {
        const dataSelecionada = event.currentTarget.dataset.avaliacaoSelecionar;
        input.value = dataSelecionada;
        avaliacaoHistoricoPagina = 1;
        atualizarTextoBotao();
        popup.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        renderizarHistoricoAvaliacao();
      });
    });
    popup.querySelectorAll('[data-avaliacao-mes]').forEach(botao => {
      botao.addEventListener('click', () => {
        const mesMovimento = Number(botao.dataset.avaliacaoMes || 0);
        const mesAtualPopup = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + mesMovimento, 1);
        renderizarPopup(`${mesAtualPopup.getFullYear()}-${String(mesAtualPopup.getMonth() + 1).padStart(2, '0')}-01`);
      });
    });
    popup.querySelectorAll('[data-avaliacao-limpar]').forEach(botao => {
      botao.addEventListener('click', () => {
        input.value = '';
        avaliacaoHistoricoPagina = 1;
        atualizarTextoBotao();
        popup.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        renderizarHistoricoAvaliacao();
      });
    });
  };

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    const aberto = popup.classList.contains('is-open');
    if (aberto) {
      popup.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      return;
    }
    renderizarPopup(input.value || dataLocalAvaliacao());
    popup.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  });

  document.addEventListener('click', (event) => {
    if (!picker.contains(event.target)) {
      popup.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  });

  atualizarTextoBotao();
}

function limparFiltroHistoricoAvaliacao() {
  const input = document.getElementById('avaliacao-historico-data-valor');
  const trigger = document.getElementById('avaliacao-historico-data-filtro');
  const popup = document.getElementById('avaliacao-data-picker-popup');
  if (input) input.value = '';
  if (trigger) {
    const label = trigger.querySelector('span');
    if (label) label.textContent = 'Selecionar data';
    trigger.setAttribute('aria-expanded', 'false');
  }
  if (popup) popup.classList.remove('is-open');
  avaliacaoHistoricoPagina = 1;
  renderizarHistoricoAvaliacao();
}

function mudarPaginaHistoricoAvaliacao(direcao) {
  const container = document.getElementById('avaliacao-historico');
  if (!container) return;
  const paginas = Number(container.dataset.totalPaginas || 1);
  avaliacaoHistoricoPagina = Math.min(Math.max(1, avaliacaoHistoricoPagina + direcao), paginas);
  renderizarHistoricoAvaliacao();
}

function renderizarHistoricoAvaliacao() {
  const container = document.getElementById('avaliacao-historico');
  if (!container) return;

  const input = document.getElementById('avaliacao-historico-data-valor');
  const registros = Array.isArray(avaliacaoDados?.avaliacoes) ? avaliacaoDados.avaliacoes : [];
  const frequencias = Array.isArray(avaliacaoDados?.frequencias) ? avaliacaoDados.frequencias : [];
  const dataSelecionada = input?.value || '';
  const datasRegistros = new Set(registros.map(item => String(item.data)));
  const datasFrequencias = new Set(frequencias.map(item => String(item.data)));
  const datas = [...new Set([...datasRegistros, ...datasFrequencias])]
    .filter(data => !dataSelecionada || data === dataSelecionada)
    .sort((a, b) => b.localeCompare(a));

  const button = document.getElementById('avaliacao-historico-data-filtro');
  if (button) {
    const label = button.querySelector('span');
    if (label) label.textContent = input && input.value ? formatDateBR(input.value) : 'Selecionar data';
  }

  if (!datas.length) {
    avaliacaoHistoricoPagina = 1;
    container.dataset.totalPaginas = '1';
    container.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-calendar2-x"></i><span style="font-size:13px">Nenhuma avaliação ou frequência registrada</span></div>';
    return;
  }

  const totalPaginas = Math.ceil(datas.length / avaliacaoHistoricoItensPorPagina);
  avaliacaoHistoricoPagina = Math.min(Math.max(1, avaliacaoHistoricoPagina), totalPaginas);
  const inicio = (avaliacaoHistoricoPagina - 1) * avaliacaoHistoricoItensPorPagina;
  const datasPagina = datas.slice(inicio, inicio + avaliacaoHistoricoItensPorPagina);
  const historico = datasPagina.map(data => {
    const frequencia = obterFrequenciaApoio(data);
    const falta = Number(frequencia?.presente) === 0;
    const statusFrequencia = frequencia
      ? `<span class="avaliacao-status ${falta ? 'avaliacao-status--bloqueado' : 'avaliacao-status--ok'}"><i class="bi ${falta ? 'bi-person-x' : 'bi-person-check'}"></i>${falta ? 'Faltou' : 'Presente'}</span>`
      : '';
    const periodos = falta || !avaliacaoDados.quesitos?.length ? '' : `<div class="avaliacao-historico-periodos">${['manha', 'tarde'].map(periodo => montarCardAvaliacao(data, periodo, true)).join('')}</div>`;
    return `<div class="avaliacao-historico-dia"><div class="avaliacao-historico-data">${formatDateBR(data)}${statusFrequencia}</div>${periodos}</div>`;
  }).join('');
  const paginacao = totalPaginas > 1
    ? `<div class="avaliacao-historico-paginacao"><button type="button" class="btn-g" data-avaliacao-historico-pagina="-1" ${avaliacaoHistoricoPagina === 1 ? 'disabled' : ''}><i class="bi bi-chevron-left"></i> Anterior</button><span aria-live="polite">Página ${avaliacaoHistoricoPagina} de ${totalPaginas}</span><button type="button" class="btn-g" data-avaliacao-historico-pagina="1" ${avaliacaoHistoricoPagina === totalPaginas ? 'disabled' : ''}>Próxima <i class="bi bi-chevron-right"></i></button></div>`
    : '';
  container.dataset.totalPaginas = String(totalPaginas);
  container.innerHTML = historico + paginacao;
  container.querySelectorAll('[data-avaliacao-historico-pagina]').forEach(botao => {
    botao.addEventListener('click', () => mudarPaginaHistoricoAvaliacao(Number(botao.dataset.avaliacaoHistoricoPagina)));
  });
}

function renderizarPresencaAvaliacao() {
  const fieldset = document.getElementById('avaliacao-presenca');
  const status = document.getElementById('avaliacao-presenca-status');
  if (!fieldset || !status) return;
  const radios = fieldset.querySelectorAll('input[name="avaliacao-presenca-radio"]');
  const presente = avaliacaoDados.frequencia;
  radios.forEach(radio => {
    radio.checked = presente !== null && presente !== undefined && String(presente) === radio.value;
  });
  fieldset.disabled = !avaliacaoDados.aluno || fieldset.dataset.salvando === 'true';
  if (fieldset.dataset.salvando === 'true') {
    status.textContent = 'Salvando presença...';
  } else if (!avaliacaoDados.aluno) {
    status.textContent = 'Nenhum aluno disponível.';
  } else if (presente === null || presente === undefined) {
    status.textContent = 'Selecione se o aluno veio ou faltou.';
  } else {
    status.textContent = `Presença registrada: ${Number(presente) === 1 ? 'veio' : 'faltou'}.`;
  }
}

function salvarPresencaAvaliacao(presente) {
  const aluno = avaliacaoDados.aluno;
  const fieldset = document.getElementById('avaliacao-presenca');
  const status = document.getElementById('avaliacao-presenca-status');
  if (!aluno || !fieldset || !status || !['0', '1'].includes(presente)) return;
  const valorAnterior = avaliacaoDados.frequencia;
  fieldset.dataset.salvando = 'true';
  renderizarPresencaAvaliacao();
  fetch('controllers/frequencia_apoio.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aluno_id: Number(aluno.id), data: dataLocalAvaliacao(), presente: Number(presente) })
  })
    .then(response => response.json().then(data => ({ ok: response.ok, data })))
    .then(({ ok, data }) => {
      if (!ok || !data.success) throw new Error(data.message || 'Não foi possível registrar a presença.');
      avaliacaoDados.frequencia = Number(presente);
      toast(data.message || 'Presença registrada com sucesso.', 'bi-check-circle', 'success');
    })
    .catch(error => {
      avaliacaoDados.frequencia = valorAnterior;
      toast(error.message || 'Erro ao registrar presença.', 'bi-x-circle', 'danger');
    })
    .finally(() => {
      fieldset.dataset.salvando = 'false';
      renderizarPresencaAvaliacao();
    });
}

function renderizarPaginaAvaliacao() {
  const dia = document.getElementById('avaliacao-dia');
  const historico = document.getElementById('avaliacao-historico');
  inicializarCalendarioAvaliacao();
  const dataAtual = dataLocalAvaliacao();
  const seletorData = document.getElementById('avaliacao-data-selecionada');
  if (seletorData) {
    seletorData.max = dataAtual;
    if (!seletorData.value || seletorData.value > dataAtual) seletorData.value = dataAtual;
  }
  const dataSelecionada = seletorData?.value || dataAtual;
  const aluno = avaliacaoDados.aluno;
  const avatar = document.getElementById('avaliacao-aluno-avatar');
  const nome = document.getElementById('avaliacao-aluno-nome');
  const condicao = document.getElementById('avaliacao-aluno-condicao');
  if (avatar) avatar.innerHTML = aluno ? renderAvatarAluno(aluno) : '?';
  if (nome) nome.textContent = aluno?.nome || 'Nenhum aluno';
  if (condicao) condicao.innerHTML = aluno ? renderCondicoes(aluno.diagnostico) : '<span class="tag">Aluno</span>';
  ['matricula', 'turma', 'curso', 'sexo'].forEach(campo => {
    const elemento = document.getElementById(`avaliacao-aluno-${campo}`);
    if (elemento) elemento.textContent = aluno?.[campo] || '—';
  });
  const nascimento = document.getElementById('avaliacao-aluno-nascimento');
  if (nascimento) nascimento.textContent = aluno?.data_nascimento ? formatDateBR(aluno.data_nascimento) : '—';
  const apoio = document.getElementById('avaliacao-aluno-apoio');
  if (apoio) apoio.textContent = aluno?.apoio_nome || '—';
  renderizarFrequenciaApoio();
  if (!aluno) {
    if (dia) dia.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:34px 0"><i class="bi bi-person-x"></i><span style="font-size:13px">Nenhum aluno vinculado ao seu perfil.</span></div>';
    if (historico) historico.innerHTML = '';
    return;
  }
  if (!avaliacaoDados.quesitos.length) {
    if (dia) dia.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:34px 0"><i class="bi bi-ui-checks"></i><span style="font-size:13px">Nenhum quesito associado a este aluno.</span></div>';
    if (historico) renderizarHistoricoAvaliacao();
    return;
  }
  if (dia) dia.innerHTML = ['manha', 'tarde'].map(periodo => montarCardAvaliacao(dataSelecionada, periodo)).join('');
  if (historico) renderizarHistoricoAvaliacao();
}

window.inicializarCalendarioAvaliacao = inicializarCalendarioAvaliacao;
window.limparFiltroHistoricoAvaliacao = limparFiltroHistoricoAvaliacao;
window.renderizarHistoricoAvaliacao = renderizarHistoricoAvaliacao;
window.mudarPaginaHistoricoAvaliacao = mudarPaginaHistoricoAvaliacao;
window.renderizarPaginaAvaliacao = renderizarPaginaAvaliacao;
window.carregarPaginaAvaliacao = carregarPaginaAvaliacao;
window.abrirAvaliacao = abrirAvaliacao;
window.fecharModalAvaliacao = fecharModalAvaliacao;
window.salvarAvaliacaoAtual = salvarAvaliacaoAtual;
window.excluirAvaliacaoAtual = excluirAvaliacaoAtual;
window.alterarSelecaoFrequenciaApoio = alterarSelecaoFrequenciaApoio;
window.salvarFrequenciaApoio = salvarFrequenciaApoio;

function carregarPaginaAvaliacao() {
  const alvo = document.getElementById('avaliacao-dia');
  if (!alvo || window.usuarioTipo !== 'apoio') return;
  const seletorData = document.getElementById('avaliacao-data-selecionada');
  if (seletorData) {
    seletorData.max = dataLocalAvaliacao();
    if (!seletorData.value || seletorData.value > dataLocalAvaliacao()) seletorData.value = dataLocalAvaliacao();
  }
  alvo.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:34px 0"><i class="bi bi-hourglass-split"></i><span style="font-size:13px">Carregando avaliações...</span></div>';
  avaliacaoDados.frequenciaErro = '';
  fetch('controllers/avaliacao.php')
    .then(response => response.json().then(data => ({ ok: response.ok, data })))
    .then(async ({ ok, data }) => {
      if (!ok || !data.success) throw new Error(data.message || 'Não foi possível carregar as avaliações.');
      avaliacaoDados = data;
      avaliacaoDados.frequencia = null;
      await carregarFrequenciaDataAvaliacao(seletorData?.value || dataLocalAvaliacao());
      renderizarPaginaAvaliacao();
    })
    .catch(error => { alvo.innerHTML = `<div class="empty" style="grid-column:1/-1;padding:34px 0"><i class="bi bi-exclamation-circle"></i><span style="font-size:13px">${escaparUsuario(error.message)}</span></div>`; });
}

async function carregarFrequenciaDataAvaliacao(data) {
  const requestId = ++avaliacaoFrequenciaRequest;
  avaliacaoDados.frequencias = Array.isArray(avaliacaoDados.frequencias) ? avaliacaoDados.frequencias : [];
  avaliacaoDados.frequencia = obterFrequenciaApoio(data);
  avaliacaoDados.frequenciaErro = '';
  renderizarFrequenciaApoio();
  if (!avaliacaoDados.aluno?.id) return;

  try {
    const parametros = new URLSearchParams({ aluno_id: avaliacaoDados.aluno.id, data });
    const resposta = await fetch(`controllers/frequencia_apoio.php?${parametros.toString()}`);
    const resultado = await resposta.json();
    if (!resposta.ok || !resultado.success) throw new Error(resultado.message || 'Não foi possível carregar a frequência.');
    if (requestId !== avaliacaoFrequenciaRequest) return;
    avaliacaoDados.frequencias = avaliacaoDados.frequencias.filter(item => item.data !== data);
    if (resultado.frequencia) avaliacaoDados.frequencias.push(resultado.frequencia);
    avaliacaoDados.frequencia = resultado.frequencia;
  } catch (error) {
    if (requestId !== avaliacaoFrequenciaRequest) return;
    avaliacaoDados.frequenciaErro = error.message || 'Não foi possível carregar a frequência.';
  }
  renderizarPaginaAvaliacao();
}

function alterarDataAvaliacao() {
  const seletorData = document.getElementById('avaliacao-data-selecionada');
  if (!seletorData) return;
  const hoje = dataLocalAvaliacao();
  seletorData.max = hoje;
  if (!seletorData.value || seletorData.value > hoje) {
    seletorData.value = hoje;
    toast('Não é possível selecionar uma data futura.', 'bi-exclamation-triangle', 'amber');
  }
  carregarFrequenciaDataAvaliacao(seletorData.value);
  renderizarPaginaAvaliacao();
}

function renderizarFrequenciaApoio() {
  const veio = document.getElementById('frequencia-apoio-veio');
  const faltou = document.getElementById('frequencia-apoio-faltou');
  const botao = document.getElementById('frequencia-apoio-salvar');
  const status = document.getElementById('frequencia-apoio-status');
  if (!veio || !faltou || !botao || !status) return;

  const frequencia = avaliacaoDados.frequencia;
  const valor = frequencia ? String(frequencia.presente) : '';
  veio.checked = valor === '1';
  faltou.checked = valor === '0';
  veio.disabled = !avaliacaoDados.aluno || Boolean(avaliacaoDados.frequenciaErro);
  faltou.disabled = veio.disabled;
  botao.disabled = veio.disabled || !document.querySelector('input[name="frequencia-apoio-presente"]:checked');
  status.textContent = avaliacaoDados.frequenciaErro
    ? avaliacaoDados.frequenciaErro
    : frequencia
      ? `Frequência registrada: ${valor === '1' ? 'Veio' : 'Faltou'}.`
      : avaliacaoDados.aluno ? 'Selecione se o aluno veio ou faltou.' : 'Nenhum aluno vinculado.';
}

function alterarSelecaoFrequenciaApoio() {
  const selecao = document.querySelector('input[name="frequencia-apoio-presente"]:checked');
  const botao = document.getElementById('frequencia-apoio-salvar');
  const status = document.getElementById('frequencia-apoio-status');
  if (botao) botao.disabled = !avaliacaoDados.aluno || Boolean(avaliacaoDados.frequenciaErro) || !selecao;
  if (status && !avaliacaoDados.frequenciaErro) status.textContent = selecao ? 'Confirme a frequência selecionada.' : 'Selecione se o aluno veio ou faltou.';
}

function salvarFrequenciaApoio() {
  const presente = document.querySelector('input[name="frequencia-apoio-presente"]:checked')?.value;
  const botao = document.getElementById('frequencia-apoio-salvar');
  if (!avaliacaoDados.aluno?.id || !['0', '1'].includes(presente || '')) {
    toast('Selecione se o aluno veio ou faltou.', 'bi-exclamation-triangle', 'amber');
    return;
  }
  if (botao) botao.disabled = true;
  fetch('controllers/frequencia_apoio.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aluno_id: avaliacaoDados.aluno.id, data: document.getElementById('avaliacao-data-selecionada')?.value || dataLocalAvaliacao(), presente: Number(presente) })
  })
    .then(response => response.json().then(data => ({ ok: response.ok, data })))
    .then(({ ok, data }) => {
      if (!ok || !data.success) throw new Error(data.message || 'Não foi possível salvar a frequência.');
      avaliacaoDados.frequencia = data.frequencia;
      avaliacaoDados.frequenciaErro = '';
      avaliacaoDados.frequencias = (avaliacaoDados.frequencias || []).filter(item => item.data !== data.frequencia.data);
      avaliacaoDados.frequencias.push(data.frequencia);
      renderizarFrequenciaApoio();
      renderizarPaginaAvaliacao();
      toast(data.message || 'Frequência salva com sucesso.', 'bi-check-circle', 'success');
    })
    .catch(error => {
      toast(error.message || 'Erro ao salvar a frequência.', 'bi-x-circle', 'danger');
    })
    .finally(() => {
      if (botao) botao.disabled = !document.querySelector('input[name="frequencia-apoio-presente"]:checked');
    });
}

function abrirAvaliacao(data, periodo, modo) {
  const registro = obterAvaliacao(data, periodo);
  if (modo === 'editar' && data === dataLocalAvaliacao() && !podeEditarAvaliacao(data, periodo)) modo = 'visualizar';
  const titulo = document.getElementById('avaliacao-modal-titulo');
  const meta = document.getElementById('avaliacao-modal-meta');
  const quesitos = document.getElementById('avaliacao-modal-quesitos');
  const observacao = document.getElementById('avaliacao-modal-observacao');
  const salvar = document.getElementById('avaliacao-modal-salvar');
  if (!titulo || !meta || !quesitos || !observacao || !salvar) return;
  avaliacaoModalAtual = { data, periodo, modo };
  const somenteLeitura = modo === 'visualizar';
  titulo.textContent = `${somenteLeitura ? 'Visualização' : registro ? 'Editar' : 'Avaliação'} - ${rotuloPeriodoAvaliacao(periodo)}`;
  meta.textContent = `${avaliacaoDados.aluno?.nome || 'Aluno'} · ${formatDateBR(data)} · ${rotuloPeriodoAvaliacao(periodo)}`;
  quesitos.innerHTML = avaliacaoDados.quesitos.map(item => {
    const resposta = registro?.respostas?.[String(item.id)]?.avaliacao || '';
    const nome = `avaliacao-quesito-${item.id}`;
    return `<fieldset style="border:0;padding:0;margin:0 0 16px"><legend style="font-size:13px;font-weight:800;margin-bottom:4px">${escaparUsuario(item.titulo)}</legend><div style="font-size:11px;color:var(--text-muted);margin-bottom:9px">${escaparUsuario(item.descricao || '')}</div><div class="avaliacao-opcoes">${[['feliz','😊','Feliz'],['neutro','😐','Neutro'],['triste','😔','Triste']].map(([valor, emoji, rotulo]) => `<div class="avaliacao-opcao"><input type="radio" id="${nome}-${valor}" name="${nome}" value="${valor}" ${resposta === valor ? 'checked' : ''} ${somenteLeitura ? 'disabled' : ''}><label for="${nome}-${valor}"><span class="avaliacao-opcao-emoji">${emoji}</span><span>${rotulo}</span></label></div>`).join('')}</div></fieldset>`;
  }).join('');
  observacao.value = registro?.observacao_geral || '';
  observacao.disabled = somenteLeitura;
  salvar.style.display = somenteLeitura ? 'none' : 'inline-flex';
  const cancelar = salvar.parentElement.querySelector('.btn-g');
  if (cancelar) cancelar.innerHTML = somenteLeitura ? '<i class="bi bi-x-lg"></i> Fechar' : 'Cancelar';
  openM('avaliacao-modal');
}

function fecharModalAvaliacao() { closeM('avaliacao-modal'); avaliacaoModalAtual = null; }

function salvarAvaliacaoAtual() {
  if (!avaliacaoModalAtual || avaliacaoModalAtual.modo === 'visualizar') return;
  const respostas = avaliacaoDados.quesitos.map(item => ({ quesito_id: Number(item.id), avaliacao: document.querySelector(`input[name="avaliacao-quesito-${item.id}"]:checked`)?.value || '' }));
  if (respostas.some(item => !item.avaliacao)) { toast('Selecione uma opção para cada quesito.', 'bi-exclamation-triangle', 'amber'); return; }
  const botao = document.getElementById('avaliacao-modal-salvar');
  if (botao) botao.disabled = true;
  fetch('controllers/avaliacao.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aluno_id: avaliacaoDados.aluno?.id, data: avaliacaoModalAtual.data, periodo: avaliacaoModalAtual.periodo, observacao_geral: document.getElementById('avaliacao-modal-observacao')?.value.trim() || '', respostas }) })
    .then(response => response.json().then(data => ({ ok: response.ok, data })))
    .then(({ ok, data }) => { if (!ok || !data.success) throw new Error(data.message || 'Não foi possível salvar a avaliação.'); fecharModalAvaliacao(); toast(data.message || 'Avaliação salva com sucesso.', 'bi-check-circle', 'success'); carregarPaginaAvaliacao(); })
    .catch(error => toast(error.message || 'Erro ao salvar avaliação.', 'bi-x-circle', 'danger'))
    .finally(() => { if (botao) botao.disabled = false; });
}

function excluirAvaliacaoAtual(registroId, periodo) {
  const registro = obterAvaliacao(dataLocalAvaliacao(), periodo);
  if (!registroId || !registro || Number(registro.id) !== Number(registroId)) return;
  openConfirm(`Excluir a avaliação da ${rotuloPeriodoAvaliacao(periodo)} de hoje? Esta ação não pode ser desfeita.`, function() {
    fetch('controllers/avaliacao.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registro_id: Number(registroId) })
    })
      .then(response => response.json().then(data => ({ ok: response.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data.success) throw new Error(data.message || 'Não foi possível excluir a avaliação.');
        avaliacaoDados.avaliacoes = avaliacaoDados.avaliacoes.filter(item => Number(item.id) !== Number(registroId));
        carregarPaginaAvaliacao();
        toast(data.message || 'Avaliação excluída com sucesso.', 'bi-trash3', 'danger');
      })
      .catch(error => toast(error.message || 'Erro ao excluir avaliação.', 'bi-x-circle', 'danger'));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  inicializarModoEscuro();
  document.getElementById('evolucao-grafico-expandir')?.addEventListener('click', alternarGraficoExpandido);
  document.addEventListener('fullscreenchange', () => {
    const stage = document.getElementById('evolucao-grafico-mobile-stage');
    if (document.fullscreenElement !== stage && stage) {
      stage.classList.remove('is-expanded-fallback', 'is-landscape-fallback');
      document.documentElement.classList.remove('chart-expanded');
      document.body.classList.remove('chart-expanded');
      if (screen.orientation && typeof screen.orientation.unlock === 'function') screen.orientation.unlock();
    }
    atualizarControleGraficoExpandido();
  });
  document.getElementById('evolucao-aluno')?.addEventListener('change', () => { atualizarQuesitosEvolucao(); renderRelatorioEvolucao(); });
  document.getElementById('evolucao-quesito')?.addEventListener('change', renderRelatorioEvolucao);
  document.getElementById('evolucao-grafico-periodo')?.addEventListener('change', () => {
    atualizarFiltrosPeriodoEvolucao();
    renderRelatorioEvolucao();
  });
  document.querySelectorAll('input[name="evolucao-periodo"]').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      const periodos = [...document.querySelectorAll('input[name="evolucao-periodo"]')];
      const selecionados = periodos.filter(opcao => opcao.checked);
      if (!selecionados.length) {
        checkbox.checked = true;
      }
      atualizarFiltrosPeriodoEvolucao();
      renderRelatorioEvolucao();
    });
  });
  document.getElementById('evolucao-inicio')?.addEventListener('change', renderRelatorioEvolucao);
  document.getElementById('evolucao-fim')?.addEventListener('change', renderRelatorioEvolucao);
  document.getElementById('evolucao-geral-periodo')?.addEventListener('change', renderEvolucaoDashboard);
  document.getElementById('avaliacao-data-selecionada')?.addEventListener('change', alterarDataAvaliacao);
  atualizarFiltrosPeriodoEvolucao();
});

  const escalaOperacionalDesempenho = [
    { minimo: 0, maximo: 20, limite: 20, descricao: 'Predominância negativa', faixa: '0%–20%', cor: 'var(--escala-predominancia-negativa)' },
    { minimo: 20, maximo: 40, limite: 40, descricao: 'Tendência negativa', faixa: '21%–40%', cor: 'var(--escala-tendencia-negativa)' },
    { minimo: 40, maximo: 50, limite: 49.99, descricao: 'Equilíbrio com Tendência Negativa', faixa: '41%–49,99%', cor: 'var(--escala-equilibrio-negativo)' },
    { minimo: 50, maximo: 60, limite: 60, descricao: 'Equilíbrio com Tendência Positiva', faixa: '50%–60%', cor: 'var(--escala-equilibrio-positivo)' },
    { minimo: 60, maximo: 80, limite: 80, descricao: 'Tendência positiva', faixa: '61%–80%', cor: 'var(--escala-tendencia-positiva)' },
    { minimo: 80, maximo: 100, limite: 100, descricao: 'Predominância positiva', faixa: '81%–100%', cor: 'var(--escala-predominancia-positiva)' },
  ];

  function interpretarIndiceDesempenho(indice) {
    const arredondado = Math.round(indice * 100) / 100;
    return escalaOperacionalDesempenho.find(faixa => arredondado <= faixa.limite) || escalaOperacionalDesempenho[escalaOperacionalDesempenho.length - 1];
  }

  function renderEvolucaoDashboard() {
    const container = document.getElementById('dash-evolucao');
    if (!container) return;
    if (!evolucaoGeralDashboard.length) {
      container.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-bar-chart-line"></i><span>Nenhuma avaliação registrada</span><span style="font-size:11.5px;margin-top:3px">Os índices aparecerão após os registros.</span></div>';
      return;
    }

    const periodoSelecionado = document.getElementById('evolucao-geral-periodo')?.value || 'diario';
    const alunosMap = new Map((Array.isArray(students) ? students : []).map(aluno => [String(aluno.id), aluno]));
    const resumos = evolucaoGeralDashboard.filter(resumo => resumo.periodo === periodoSelecionado && alunosMap.has(String(resumo.aluno_id)));

    const formatarPercentual = valor => `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    const formatarNumero = valor => valor.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    const formatarData = data => String(data || '').split('-').reverse().join('/');
    let html = '<div class="evolucao-dashboard-list">';
    resumos.forEach(resumo => {
      const aluno = alunosMap.get(String(resumo.aluno_id));
      const diasAvaliados = Number(resumo.dias_avaliados) || 0;
      const diasUteisAvaliados = Number(resumo.dias_uteis_avaliados) || 0;
      const diasUteisEsperados = Number(resumo.dias_uteis_esperados) || 0;
      const periodosAvaliados = Number(resumo.periodos_avaliados) || 0;
      const dataReferencia = formatarData(resumo.data_fim);
      const dataInicial = formatarData(resumo.data_inicio);
      const faixaData = dataInicial === dataReferencia ? dataReferencia : `${dataInicial} a ${dataReferencia}`;
      const cabecalho = `<div class="evolucao-dashboard-aluno-nome">
        <span><i class="bi bi-person-check-fill"></i><span>${escaparUsuario(aluno.nome)}</span></span>
        <span class="evolucao-dashboard-range">${diasAvaliados} ${diasAvaliados === 1 ? 'dia avaliado' : 'dias avaliados'} · ${faixaData}</span>
      </div>`;
      const temDadosSuficientes = periodoSelecionado === 'diario'
        ? diasAvaliados >= 1
        : diasUteisEsperados > 0 && diasUteisAvaliados >= diasUteisEsperados;
      if (!temDadosSuficientes) {
        html += `<section class="evolucao-dashboard-aluno">${cabecalho}
          <div class="empty" style="padding:20px 10px">
            <i class="bi bi-calendar-x"></i>
            <span>O período selecionado não possui avaliações suficientes para exibir o gráfico.</span>
            <span style="font-size:11px;margin-top:3px">São necessárias avaliações em todos os ${diasUteisEsperados} dias úteis do período; encontrados ${diasUteisAvaliados}.</span>
          </div>
        </section>`;
        return;
      }

      const quesitos = Array.isArray(resumo.quesitos) ? resumo.quesitos : [];
      const indice = Math.max(0, Math.min(100, Number(resumo.indice) || 0));
      const status = interpretarIndiceDesempenho(indice);
      const temComparacaoSuficiente = diasAvaliados > 1 || (periodoSelecionado === 'diario' && periodosAvaliados >= 2);
      const classeComparacao = temComparacaoSuficiente ? ' evolucao-dashboard-aluno--comparavel' : '';
      const rotuloStatus = escala => `${escaparUsuario(escala.descricao)} (${escaparUsuario(escala.faixa)})`;

      html += `<section class="evolucao-dashboard-aluno${classeComparacao}">
        ${cabecalho}
        <div class="evolucao-dashboard-general">
          <div class="evolucao-dashboard-item-top"><span class="evolucao-dashboard-item-title">Índice geral</span><strong class="evolucao-dashboard-score" style="color:${status.cor}" aria-label="${rotuloStatus(status)}">${rotuloStatus(status)}</strong></div>
          <div class="evolucao-dashboard-track evolucao-dashboard-track--general" role="img" aria-label="Índice geral: ${rotuloStatus(status)}"><span style="--evolucao-dashboard-barra:${indice}%;width:${indice}%;background:${status.cor}"></span></div>
          <div class="evolucao-dashboard-interpretation">Média dos índices diários no período</div>
        </div>
        ${quesitos.map(item => {
          const percentual = Math.max(0, Math.min(100, Number(item.percentual) || 0));
          const statusQuesito = interpretarIndiceDesempenho(percentual);
          const cor = temComparacaoSuficiente ? statusQuesito.cor : '#9ca3af';
          const rotuloPercentual = temComparacaoSuficiente ? rotuloStatus(statusQuesito) : formatarPercentual(percentual);
          const corPercentual = temComparacaoSuficiente ? statusQuesito.cor : '#909090';
          const peso = Number(item.peso) || 0;
          const valenciaNumero = Number(item.valencia) || 0;
          const valencia = valenciaNumero > 0 ? `+${formatarNumero(valenciaNumero)}` : formatarNumero(valenciaNumero);
          const rotuloValencia = periodoSelecionado === 'diario' ? 'Valência' : 'Valência média';
          return `<div class="evolucao-dashboard-item">
            <div class="evolucao-dashboard-item-top"><span class="evolucao-dashboard-item-title">${escaparUsuario(item.titulo)}</span><strong class="evolucao-dashboard-score" style="color:${corPercentual}" aria-label="${rotuloPercentual}">${rotuloPercentual}</strong></div>
            <div class="evolucao-dashboard-track evolucao-dashboard-track--quesito" role="img" aria-label="${escaparUsuario(item.titulo)}: ${formatarPercentual(percentual)}"><span style="--evolucao-dashboard-barra:${percentual}%;width:${percentual}%;background:${cor}"></span></div>
            <div class="evolucao-dashboard-detail">Peso: ${formatarNumero(peso)} · ${rotuloValencia}: ${valencia}</div>
          </div>`;
        }).join('')}
      </section>`;
    });

    container.innerHTML = resumos.length
      ? `${html}</div>`
      : '<div class="empty" style="padding:30px 0"><i class="bi bi-calendar-x"></i><span>O período selecionado não possui avaliações suficientes para exibir o gráfico.</span><span style="font-size:11px;margin-top:3px">Registre avaliações nos dias úteis do período selecionado.</span></div>';
  }

  function carregarEvolucaoDashboard(alunos) {
    const container = document.getElementById('dash-evolucao');
    if (!container) return;
    if (!alunos.length) {
      evolucaoGeralDashboard = [];
      container.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-bar-chart-line"></i><span>Nenhum aluno disponível</span></div>';
      return;
    }

    fetch('controllers/listar_evolucao.php')
      .then(async response => {
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || payload.success === false) {
          throw new Error(payload?.message || `Não foi possível carregar a evolução (HTTP ${response.status}).`);
        }
        return payload;
      })
      .then(payload => {
        evolucaoGeralDashboard = Array.isArray(payload.evolucao_geral_periodos) ? payload.evolucao_geral_periodos : [];
        renderEvolucaoDashboard();
      })
      .catch(error => {
        evolucaoGeralDashboard = [];
        container.innerHTML = `<div class="empty" style="padding:30px 0"><i class="bi bi-exclamation-circle"></i><span>${escaparUsuario(error.message || 'Não foi possível carregar a evolução.')}</span></div>`;
      });
  }

  // ===== DASHBOARD =====
  function refreshDash() {
    const listaAlunos = Array.isArray(students) ? students : [];
    const isApoio = (window.usuarioTipo || 'responsavel') === 'apoio';
    const titleEl = document.getElementById('dash-students-title');
    const subtitleEl = document.getElementById('dash-students-subtitle');
    if (titleEl) titleEl.textContent = isApoio ? 'Alunos Vinculados' : 'Alunos Recentes';
    if (subtitleEl) subtitleEl.textContent = isApoio ? 'Aluno(s) vinculado(s) ao acompanhamento' : 'Últimos cadastros realizados';

    const pcdEl = document.getElementById('s-pcds');
    const acompEl = document.getElementById('s-acomp');
    const turmasEl = document.getElementById('s-turmas');
    if (pcdEl) pcdEl.textContent = String(listaAlunos.length || 0);
    const acompCount = listaAlunos.filter(s => s.apoio_nome && String(s.apoio_nome).trim() !== '').length;
    if (acompEl) acompEl.textContent = String(acompCount || 0);
    if (turmasEl) turmasEl.textContent = String(listaAlunos.length ? [...new Set(listaAlunos.map(s => s.turma))].length : 0);

    carregarEvolucaoDashboard(listaAlunos);

    //  GRID DOS ESTUDANTES
    const sg = document.getElementById('dash-students');
    if (!sg) return;
    if (listaAlunos.length === 0) {
      const emptyLabel = isApoio ? 'Nenhum aluno vinculado' : 'Nenhum aluno cadastrado';
      const emptyHint = isApoio ? 'Ainda não há vínculo de acompanhamento para você.' : 'Cadastre alunos para que apareçam aqui';
      sg.innerHTML = `<div class="empty"><i class="bi bi-person-x"></i><span style="font-size:13.5px;font-weight:600">${emptyLabel}</span><span style="font-size:12px">${emptyHint}</span></div>`;
    } else {
      sg.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">${listaAlunos.slice(-8).map(s => `
        <div onclick="go('aluno',${s.id})" style="padding:14px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);cursor:pointer;transition:all 0.18s" onmouseenter="this.style.borderColor='rgba(76,175,80,0.32)';this.style.background='rgba(76,175,80,0.05)'" onmouseleave="this.style.borderColor='var(--border)';this.style.background='rgba(255,255,255,0.03)'">
          <div class="av" style="width:38px;height:38px;font-size:14px;margin-bottom:9px;overflow:hidden">${renderAvatarAluno(s)}</div>
          <div style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.nome}</div>
          <div style="font-size:10.5px;color:var(--text-muted);margin-top:2px">${s.turma}</div>
          <div class="student-dashboard-block__conditions">${renderCondicoes(s.diagnostico)}</div>
        </div>`).join('')}</div>`;
    }
  }

  // ===== TAG CLASS =====
  function tagC(d) { return d==='TEA'?'t-tea':d==='TDAH'?'t-tdah':'t-out'; }

  const coresCondicoes = new Map();
  let proximaCorCondicao = 0;

  function estiloCondicao(valor) {
    const paleta = [
      ['rgba(37, 99, 235, .12)', '#1d4ed8', 'rgba(37, 99, 235, .30)'],
      ['rgba(124, 58, 237, .12)', '#6d28d9', 'rgba(124, 58, 237, .30)'],
      ['rgba(219, 39, 119, .12)', '#be185d', 'rgba(219, 39, 119, .30)'],
      ['rgba(13, 148, 136, .12)', '#0f766e', 'rgba(13, 148, 136, .30)'],
      ['rgba(234, 88, 12, .12)', '#c2410c', 'rgba(234, 88, 12, .30)'],
      ['rgba(101, 163, 13, .14)', '#4d7c0f', 'rgba(101, 163, 13, .32)'],
      ['rgba(2, 132, 199, .12)', '#0369a1', 'rgba(2, 132, 199, .30)'],
      ['rgba(190, 24, 93, .12)', '#9d174d', 'rgba(190, 24, 93, .30)']
    ];
    const texto = String(valor || 'Sem condição').trim().toUpperCase();
    if (!coresCondicoes.has(texto)) {
      const indice = proximaCorCondicao++;
      if (indice < paleta.length) {
        coresCondicoes.set(texto, paleta[indice]);
      } else {
        const hue = (indice * 137.508) % 360;
        coresCondicoes.set(texto, [`hsla(${hue}, 72%, 45%, .12)`, `hsl(${hue}, 72%, 34%)`, `hsla(${hue}, 72%, 45%, .30)`]);
      }
    }
    const [fundo, cor, borda] = coresCondicoes.get(texto);
    return `background:${fundo};color:${cor};border:1px solid ${borda};`;
  }

  function renderCondicoes(valor) {
    const condicoes = String(valor || '').split(',').map(condicao => condicao.trim()).filter(Boolean);
    if (!condicoes.length) return '<span class="student-profile-block__empty-value">—</span>';
    return condicoes.map(condicao => `<span class="tag ${tagC(condicao)}" style="${estiloCondicao(condicao)}">${escaparUsuario(condicao)}</span>`).join('');
  }

  // ===== TABELA =====
  function renderTable(list) {
    const lista = Array.isArray(list) ? list : [];
    document.getElementById('s-count').textContent = `Alunos: ${lista.length}`;
    const tb = document.getElementById('s-table');
    const em = document.getElementById('s-empty');
    if (lista.length === 0) { tb.innerHTML=''; em.style.display='flex'; return; }
    em.style.display = 'none';
    tb.innerHTML = lista.map(s => `
      <div class="student-profile-block" role="button" tabindex="0" onclick="go('aluno',${Number(s.id)})" onkeydown="if(event.key==='Enter'||event.key===' ')go('aluno',${Number(s.id)})">
        <div class="student-profile-block__top">
          <div class="student-profile-block__identity">
            <div class="av student-profile-block__avatar">${renderAvatarAluno(s)}</div>
            <div class="student-profile-block__name">${escaparUsuario(s.nome)}</div>
          </div>
          <i class="bi bi-chevron-right student-profile-block__arrow"></i>
        </div>
        <div class="student-profile-block__condition"><span class="student-profile-block__label">Condição geral</span><div class="student-profile-block__conditions">${renderCondicoes(s.diagnostico)}</div></div>
        <div class="student-profile-block__details">
          <div><span class="student-profile-block__label">Turma</span><strong>${escaparUsuario(s.turma || '—')}</strong></div>
          <div><span class="student-profile-block__label">Curso</span><strong>${escaparUsuario(s.curso || '—')}</strong></div>
          <div><span class="student-profile-block__label">Matrícula</span><strong>${escaparUsuario(s.matricula || '—')}</strong></div>
        </div>
      </div>`).join('');
  }

  function filterS(q) {
    const base = Array.isArray(students) ? students : [];
    const t = document.getElementById('fil-turma').value;
    const d = document.getElementById('fil-diag').value;
    filtered = base.filter(s =>
      (s.nome.toLowerCase().includes(q.toLowerCase()) || s.matricula.includes(q)) &&
      (!t || s.turma === t) && (!d || (s.diagnostico || '').split(',').map(condicao => condicao.trim()).includes(d))
    );
    renderTable(filtered);
  }

  function atualizarFiltrosPerfis() {
    const filtroTurma = document.getElementById('fil-turma');
    const filtroDiagnostico = document.getElementById('fil-diag');
    if (!filtroTurma || !filtroDiagnostico) return;

    const turmaAtual = filtroTurma.value;
    const turmas = [...new Set(students.map(aluno => String(aluno.turma || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
    filtroTurma.innerHTML = '<option value="">Todas as Turmas</option>' + turmas.map(turma => `<option value="${escaparUsuario(turma)}">${escaparUsuario(turma)}</option>`).join('');
    filtroTurma.value = turmas.includes(turmaAtual) ? turmaAtual : '';

    const diagnosticoAtual = filtroDiagnostico.value;
    fetch('controllers/listar_opcoes_alunos.php')
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar as condições gerais.');
        const diagnosticos = data.diagnosticos || [];
        filtroDiagnostico.innerHTML = '<option value="">Todas as condições gerais</option>' + diagnosticos.map(item => { const valor = item.sigla || item.nome; return `<option value="${escaparUsuario(valor)}">${escaparUsuario(item.nome)} (${escaparUsuario(valor)})</option>`; }).join('');
        filtroDiagnostico.value = diagnosticos.some(item => (item.sigla || item.nome) === diagnosticoAtual) ? diagnosticoAtual : '';
      })
      .catch(error => {
        console.error(error);
        filtroDiagnostico.innerHTML = '<option value="">Todas as condições gerais</option>';
      });
  }

  function exportCSV() {
    if (!filtered.length) { toast('Nenhum aluno para exportar','bi-exclamation-circle','amber'); return; }
    const h = 'Nome,Matrícula,CPF,Sexo,Turma,Curso,Condição geral,Nascimento\n';
    const r = filtered.map(s=>`${s.nome},${s.matricula},${s.cpf},${s.sexo},${s.turma},${s.curso},${s.diagnostico},${s.data_nascimento || s.nasc || ''}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([h+r],{type:'text/csv;charset=utf-8;'}));
    a.download = 'alunos_pcd.csv'; a.click();
    toast('Lista exportada!');
  }

  function renderAvatarAluno(aluno) {
    const nome = (aluno?.nome || 'U').trim();
    const inicial = nome ? nome.charAt(0).toUpperCase() : '?';
    return aluno?.foto ? `<img src="${escaparUsuario(aluno.foto)}?v=${Date.now()}" alt="Foto do aluno" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : inicial;
  }

  let fotoAlunoPreviewObjectUrl = null;
  function renderFotoEdicaoAluno(aluno, fotoTemporaria = '') {
    const preview = document.getElementById('editar-aluno-foto-preview');
    if (!preview) return;
    if (fotoAlunoPreviewObjectUrl) {
      URL.revokeObjectURL(fotoAlunoPreviewObjectUrl);
      fotoAlunoPreviewObjectUrl = null;
    }
    if (fotoTemporaria) {
      fotoAlunoPreviewObjectUrl = fotoTemporaria.startsWith('blob:') ? fotoTemporaria : null;
      preview.innerHTML = `<img src="${escaparUsuario(fotoTemporaria)}" alt="Prévia da foto" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    } else {
      preview.innerHTML = renderAvatarAluno(aluno);
    }
  }

  function renderOpcoesDiagnosticoEdicao(opcoes, selecionados = []) {
    const select = document.getElementById('editar-aluno-diagnostico');
    const menu = document.getElementById('editar-aluno-diagnosticos-opcoes');
    const aviso = document.getElementById('editar-aluno-diagnosticos-aviso');
    if (!select || !menu || !aviso) return;

    select.innerHTML = '';
    menu.innerHTML = '';
    opcoes.forEach(opcao => {
      const option = new Option(`${opcao.nome} (${opcao.sigla})`, opcao.sigla);
      option.selected = selecionados.includes(opcao.sigla);
      select.add(option);

      const label = document.createElement('label');
      label.className = `multi-select-option${option.selected ? ' selected' : ''}`;
      label.setAttribute('role', 'option');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = opcao.sigla;
      checkbox.checked = option.selected;
      checkbox.addEventListener('change', () => selecionarDiagnosticoEdicao(checkbox));
      const texto = document.createElement('span');
      texto.className = `tag ${tagC(opcao.sigla)}`;
      texto.setAttribute('style', estiloCondicao(opcao.sigla));
      texto.textContent = `${opcao.nome} (${opcao.sigla})`;
      label.append(checkbox, texto);
      menu.append(label);
    });

    aviso.textContent = opcoes.length ? '' : 'Nenhuma condição cadastrada está disponível. Cadastre uma condição geral antes de editar o aluno.';
    aviso.style.display = aviso.textContent ? 'block' : 'none';
    renderDiagnosticosEdicaoSelecionados();
  }

  function renderDiagnosticosEdicaoSelecionados() {
    const select = document.getElementById('editar-aluno-diagnostico');
    const valores = document.getElementById('editar-aluno-diagnosticos-selecionados');
    const menu = document.getElementById('editar-aluno-diagnosticos-opcoes');
    if (!select || !valores || !menu) return;

    const selecionados = Array.from(select.selectedOptions);
    valores.innerHTML = selecionados.length
      ? selecionados.map(option => `<span class="tag ${tagC(option.value)}" style="${estiloCondicao(option.value)}">${escaparUsuario(option.textContent)}</span>`).join('')
      : '<span class="multi-select-placeholder">Selecione uma ou mais condições</span>';
    menu.querySelectorAll('.multi-select-option').forEach(item => {
      const checkbox = item.querySelector('input');
      const marcado = selecionados.some(option => option.value === checkbox.value);
      checkbox.checked = marcado;
      item.classList.toggle('selected', marcado);
    });
  }

  function toggleDiagnosticosEdicao() {
    const seletor = document.getElementById('editar-aluno-diagnosticos');
    if (!seletor) return;
    const aberto = seletor.classList.toggle('open');
    seletor.querySelector('.multi-select-toggle')?.setAttribute('aria-expanded', String(aberto));
  }

  function selecionarDiagnosticoEdicao(input) {
    const select = document.getElementById('editar-aluno-diagnostico');
    const option = Array.from(select?.options || []).find(item => item.value === input.value);
    if (option) option.selected = input.checked;
    renderDiagnosticosEdicaoSelecionados();
  }

  async function abrirEdicaoPerfilAluno() {
    if (!['master', 'aee'].includes(String(window.usuarioTipo || '').trim().toLowerCase()) || !curSid) return;
    const aluno = students.find(item => Number(item.id) === Number(curSid));
    if (!aluno) return;

    document.getElementById('editar-aluno-nome').value = aluno.nome || '';
    document.getElementById('editar-aluno-matricula').value = aluno.matricula || '';
    document.getElementById('editar-aluno-cpf').value = aluno.cpf || '';
    document.getElementById('editar-aluno-nascimento').value = aluno.data_nascimento || aluno.nasc || '';
    document.getElementById('editar-aluno-turma').value = aluno.turma || '';
    document.getElementById('editar-aluno-curso').value = aluno.curso || '';
    const diagnosticosSalvos = String(aluno.diagnostico || '').split(',').map(item => item.trim()).filter(Boolean);
    renderOpcoesDiagnosticoEdicao([], []);
    document.getElementById('editar-aluno-foto').value = '';
    document.getElementById('editar-aluno-remover-foto').checked = false;
    document.getElementById('editar-aluno-remover-foto-wrap').style.display = aluno.foto ? 'flex' : 'none';
    renderFotoEdicaoAluno(aluno);

    const sexo = document.getElementById('editar-aluno-sexo');
    const sexoAtual = String(aluno.sexo || '');
    if (sexoAtual && !Array.from(sexo.options).some(option => option.value === sexoAtual)) {
      sexo.add(new Option(sexoAtual, sexoAtual));
    }
    sexo.value = sexoAtual;

    const apoio = document.getElementById('editar-aluno-apoio');
    const apoioAtual = String(aluno.id_apoio || '');
    apoio.innerHTML = '<option value="">Sem apoio definido</option>';
    if (apoioAtual) {
      apoio.add(new Option(aluno.apoio_nome || 'Apoio atualmente vinculado', apoioAtual));
    }
    apoio.value = apoioAtual;
    openM('editar-perfil-aluno-modal');

    try {
      const response = await fetch('controllers/listar_opcoes_alunos.php');
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Não foi possível carregar condições e profissionais de apoio.');
      const diagnosticos = Array.isArray(data.diagnosticos) ? data.diagnosticos : [];
      const diagnosticosSelecionados = diagnosticos
        .filter(item => diagnosticosSalvos.some(salvo => {
          const salvoNormalizado = salvo.toLocaleLowerCase('pt-BR');
          return salvoNormalizado === String(item.sigla || item.nome).toLocaleLowerCase('pt-BR')
            || salvoNormalizado === String(item.nome).toLocaleLowerCase('pt-BR');
        }))
        .map(item => item.sigla || item.nome);
      renderOpcoesDiagnosticoEdicao(diagnosticos, diagnosticosSelecionados);
      const diagnosticosNaoEncontrados = diagnosticosSalvos.filter(salvo => !diagnosticos.some(item =>
        salvo.toLocaleLowerCase('pt-BR') === String(item.sigla || item.nome).toLocaleLowerCase('pt-BR')
        || salvo.toLocaleLowerCase('pt-BR') === String(item.nome).toLocaleLowerCase('pt-BR')
      ));
      if (diagnosticosNaoEncontrados.length) {
        const aviso = document.getElementById('editar-aluno-diagnosticos-aviso');
        aviso.textContent = `Condição(ões) não cadastrada(s): ${diagnosticosNaoEncontrados.join(', ')}. Selecione as condições cadastradas para atualizar o perfil.`;
        aviso.style.display = 'block';
      }
      const apoios = Array.isArray(data.apoios) ? data.apoios : [];
      apoio.innerHTML = '<option value="">Sem apoio definido</option>';
      apoios.forEach(item => apoio.add(new Option(item.nome, String(item.id))));
      if (apoioAtual && !apoios.some(item => String(item.id) === apoioAtual)) {
        apoio.add(new Option(aluno.apoio_nome || 'Apoio atualmente vinculado', apoioAtual));
      }
      apoio.value = apoioAtual;
    } catch (error) {
      console.error(error);
      toast(error.message || 'Erro ao carregar profissionais de apoio.', 'bi-x-circle', 'danger');
    }
  }

  async function salvarEdicaoPerfilAluno() {
    if (!['master', 'aee'].includes(String(window.usuarioTipo || '').trim().toLowerCase()) || !curSid) return;
    const aluno = students.find(item => Number(item.id) === Number(curSid));
    if (!aluno) return;

    const nome = document.getElementById('editar-aluno-nome').value.trim();
    const matricula = document.getElementById('editar-aluno-matricula').value.trim();
    const cpf = document.getElementById('editar-aluno-cpf').value.trim();
    const dataNascimento = document.getElementById('editar-aluno-nascimento').value;
    const sexo = document.getElementById('editar-aluno-sexo').value;
    const turma = document.getElementById('editar-aluno-turma').value.trim();
    const curso = document.getElementById('editar-aluno-curso').value.trim();
    const diagnosticos = Array.from(document.getElementById('editar-aluno-diagnostico').selectedOptions).map(option => option.value);
    const arquivoFoto = document.getElementById('editar-aluno-foto').files?.[0];
    if (!nome || !/^\d{7}$/.test(matricula) || cpf.replace(/\D/g, '').length !== 11 || !dataNascimento || !sexo || !turma || !curso || !diagnosticos.length) {
      toast('Confira os campos obrigatórios e informe matrícula com 7 números e CPF com 11 números.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    if (dataNascimento > document.getElementById('editar-aluno-nascimento').max) {
      toast('A data de nascimento não pode ser futura.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    if (arquivoFoto && arquivoFoto.size > 5 * 1024 * 1024) {
      toast('A foto deve ter no máximo 5 MB.', 'bi-exclamation-triangle', 'amber');
      return;
    }

    const botao = document.getElementById('editar-aluno-salvar');
    botao.disabled = true;
    try {
      const dados = new FormData();
      dados.append('id', String(aluno.id));
      dados.append('nome', nome);
      dados.append('matricula', matricula);
      dados.append('cpf', cpf);
      dados.append('data_nascimento', dataNascimento);
      dados.append('sexo', sexo);
      dados.append('turma', turma);
      dados.append('curso', curso);
      diagnosticos.forEach(diagnostico => dados.append('diagnostico[]', diagnostico));
      dados.append('id_apoio', document.getElementById('editar-aluno-apoio').value);
      dados.append('remover_foto', document.getElementById('editar-aluno-remover-foto').checked ? '1' : '0');
      if (arquivoFoto) dados.append('foto', arquivoFoto);

      const response = await fetch('controllers/salvar_aluno.php?action=atualizar_perfil_aluno', { method: 'POST', body: dados });
      const resultado = await response.json();
      if (!response.ok || !resultado.success) throw new Error(resultado.message || 'Não foi possível atualizar o perfil.');

      const selectApoio = document.getElementById('editar-aluno-apoio');
      aluno.nome = nome;
      aluno.matricula = matricula;
      aluno.cpf = cpf.replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
      aluno.data_nascimento = dataNascimento;
      aluno.sexo = sexo;
      aluno.turma = turma;
      aluno.curso = curso;
      aluno.diagnostico = diagnosticos.join(', ');
      aluno.id_apoio = selectApoio.value ? Number(selectApoio.value) : null;
      aluno.apoio_nome = selectApoio.value ? selectApoio.options[selectApoio.selectedIndex].textContent : '';
      aluno.foto = resultado.foto || null;

      closeM('editar-perfil-aluno-modal');
      renderTable(filtered);
      openProfile(aluno.id);
      carregarAlunos();
      toast(resultado.message || 'Perfil atualizado com sucesso.', 'bi-check-circle', 'success');
    } catch (error) {
      console.error(error);
      toast(error.message || 'Erro ao atualizar o perfil do aluno.', 'bi-x-circle', 'danger');
    } finally {
      botao.disabled = false;
    }
  }

  document.getElementById('editar-aluno-foto')?.addEventListener('change', event => {
    const arquivo = event.target.files?.[0];
    if (!arquivo) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      event.target.value = '';
      toast('Selecione uma imagem JPG, PNG ou WEBP.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    document.getElementById('editar-aluno-remover-foto').checked = false;
    renderFotoEdicaoAluno(null, URL.createObjectURL(arquivo));
  });

  document.getElementById('editar-aluno-remover-foto')?.addEventListener('change', event => {
    const aluno = students.find(item => Number(item.id) === Number(curSid));
    if (event.target.checked) {
      renderFotoEdicaoAluno({ nome: document.getElementById('editar-aluno-nome').value });
      document.getElementById('editar-aluno-foto').value = '';
    } else if (aluno) {
      renderFotoEdicaoAluno(aluno);
    }
  });

  // ===== PERFIL =====
  let perfilAlunoResizeObserver = null;
  function sincronizarAlturaPainelPerfil() {
    const sidebar = document.getElementById('perfil-aluno-sidebar');
    const painel = document.getElementById('perfil-aluno-documentos');
    if (!sidebar || !painel) return;
    if (window.innerWidth <= 768) {
      painel.style.height = '';
      return;
    }
    const altura = sidebar.getBoundingClientRect().height;
    if (altura > 0) painel.style.height = `${altura}px`;
  }

  window.addEventListener('resize', sincronizarAlturaPainelPerfil);

  function openProfile(id) {
    const s = students.find(x=>x.id===id); if(!s) return;
    curSid = id;
    const av = document.getElementById('a-av');
    av.style.backgroundImage = '';
    av.innerHTML = renderAvatarAluno(s);
    document.getElementById('a-nome').textContent = s.nome;
    document.getElementById('a-mat').textContent = s.matricula;
    document.getElementById('a-turma').textContent = s.turma;
    document.getElementById('a-curso').textContent = s.curso;
    document.getElementById('a-sexo').textContent = s.sexo;
    const dataNascimento = s.data_nascimento || s.nasc || '';
    document.getElementById('a-nasc').textContent = dataNascimento ? new Date(dataNascimento + 'T12:00:00').toLocaleDateString('pt-BR') : '—';
    const tag = document.getElementById('a-diag-tag');
    tag.innerHTML = renderCondicoes(s.diagnostico); tag.className = 'student-profile-block__conditions';
    const ac = document.getElementById('a-acompanhante'); if(ac) ac.textContent = s.apoio_nome || '—';
    prepararVinculoApoio(s);
    const ehGestorAvaliacao = ['master', 'aee', 'apoio'].includes(String(window.usuarioTipo || '').trim().toLowerCase());
    const abaInicial = ehGestorAvaliacao ? 'apoio' : 'pei';
    swTab(abaInicial, document.getElementById(`tb-${abaInicial}`));
    renderProfileForms();
    aplicarModoSomenteLeitura();
    loadPEI(id);
    loadPAEE(id);
    renderLaudos(id);
    if (ehGestorAvaliacao) carregarAssociacaoQuesitos(id);
    requestAnimationFrame(sincronizarAlturaPainelPerfil);
    if (perfilAlunoResizeObserver) perfilAlunoResizeObserver.disconnect();
    if ('ResizeObserver' in window) {
      perfilAlunoResizeObserver = new ResizeObserver(sincronizarAlturaPainelPerfil);
      perfilAlunoResizeObserver.observe(document.getElementById('perfil-aluno-sidebar'));
    }
  }

  function aplicarModoSomenteLeitura() {
    if (String(window.usuarioTipo || '').trim().toLowerCase() !== 'apoio') return;
    ['tc-pei', 'tc-paee', 'tc-lau'].forEach(id => {
      const area = document.getElementById(id);
      if (!area) return;
      area.querySelectorAll('input, textarea').forEach(campo => { campo.disabled = true; campo.readOnly = true; });
      area.querySelectorAll('button.btn-p').forEach(botao => { botao.style.display = 'none'; });
    });
  }

  function prepararVinculoApoio(aluno) {
    const area = document.getElementById('apoio-vinculo-area');
    const select = document.getElementById('perfil-apoio-select');
    if (!area || !select) return;
    const controles = document.getElementById('apoio-vincular-controls');
    const desvincular = document.getElementById('apoio-desvincular-btn');
    const label = document.getElementById('apoio-vinculo-label');
    area.style.display = 'block';
    if (aluno.id_apoio) {
      if (controles) controles.style.display = 'none';
      if (desvincular) desvincular.style.display = 'inline-flex';
      if (label) label.textContent = 'Apoio vinculado';
      return;
    }
    if (controles) controles.style.display = 'flex';
    if (desvincular) desvincular.style.display = 'none';
    if (label) label.textContent = 'Definir apoio';
    select.innerHTML = '<option value="">Selecione um apoio</option>';
    fetch('controllers/listar_opcoes_alunos.php')
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os apoios.');
        select.innerHTML = '<option value="">Selecione um apoio</option>' + (data.apoios || []).map(item => `<option value="${Number(item.id)}">${escaparUsuario(item.nome)}</option>`).join('');
      })
      .catch(error => toast(error.message || 'Erro ao carregar apoios.', 'bi-x-circle', 'danger'));
  }

  function vincularApoioAluno() {
    const select = document.getElementById('perfil-apoio-select');
    const apoioId = Number(select?.value || 0);
    if (!curSid || !apoioId) {
      toast('Selecione um apoio antes de vincular.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    fetch('controllers/vincular_apoio.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aluno_id: curSid, id_apoio: apoioId })
    })
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível vincular o apoio.');
        const aluno = students.find(item => Number(item.id) === Number(curSid));
        const nomeApoio = select.options[select.selectedIndex]?.textContent || '—';
        if (aluno) { aluno.id_apoio = apoioId; aluno.apoio_nome = nomeApoio; }
        const acompanhante = document.getElementById('a-acompanhante');
        if (acompanhante) acompanhante.textContent = nomeApoio;
        const area = document.getElementById('apoio-vinculo-area');
        if (area) area.style.display = 'none';
        toast(data.message || 'Apoio vinculado com sucesso.', 'bi-check-circle', 'success');
        carregarAlunos();
      })
      .catch(error => toast(error.message || 'Erro ao vincular apoio.', 'bi-x-circle', 'danger'));
  }

  function desvincularApoioAluno() {
    if (!curSid) return;
    openConfirm('Deseja desvincular o apoio deste aluno?', function() {
      fetch('controllers/vincular_apoio.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aluno_id: curSid, acao: 'desvincular' })
      })
        .then(response => response.json())
        .then(data => {
          if (!data.success) throw new Error(data.message || 'Não foi possível desvincular o apoio.');
          const aluno = students.find(item => Number(item.id) === Number(curSid));
          if (aluno) { aluno.id_apoio = null; aluno.apoio_nome = ''; }
          const acompanhante = document.getElementById('a-acompanhante');
          if (acompanhante) acompanhante.textContent = '—';
          prepararVinculoApoio(aluno || {});
          toast(data.message || 'Apoio desvinculado com sucesso.', 'bi-check-circle', 'success');
          carregarAlunos();
        })
        .catch(error => toast(error.message || 'Erro ao desvincular apoio.', 'bi-x-circle', 'danger'));
    });
  }

  function onlyDigits(input, maxLength) {
    input.value = (input.value.replace(/\D/g, '') || '').slice(0, maxLength);
  }

  // ===== TABS =====
  function swTab(tab, btn, manterDocumentoAberto = false) {
    ['apoio','pei','paee','lau'].forEach(t => { const e=document.getElementById('tc-'+t); if(e) e.style.display='none'; });
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    document.getElementById('tc-'+tab).style.display='block';
    if(btn) btn.classList.add('active');
    if (tab === 'apoio' && curSid) loadRegistrosApoio(curSid);
    if (window.usuarioTipo === 'apoio' && curSid && !manterDocumentoAberto) {
      if (tab === 'pei') {
        loadPEI(curSid);
      }
      if (tab === 'paee') {
        loadPAEE(curSid);
      }
    }
  }

  function setField(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value || '';
  }

  function renderProfileForms() {
    const ids = [
      'rel-data','rel-responsavel','rel-desenvolvimento','rel-dificuldades',
      'rel-potencialidades','rel-recomendacoes','rel-conclusao',
      'apoio-data','apoio-observacao-geral'
    ];
    ids.forEach(id => setField(id, ''));
    const peiTitulo = document.getElementById('pei-titulo');
    const paeeTitulo = document.getElementById('paee-titulo');
    if (peiTitulo) peiTitulo.textContent = 'PEI - Plano Educacional Individualizado';
    if (paeeTitulo) paeeTitulo.textContent = 'PAEE - Plano de Atendimento Educacional Especializado';
    ['rel-history','pei-history','paee-history','lau-list','lau-viewer','apoio-historico'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '';
    });
  }

  function formatDateBR(value) {
    if (!value) return '—';
    const date = new Date(value + 'T00:00');
    if (isNaN(date)) return value;
    return date.toLocaleDateString('pt-BR');
  }

  // garante estilos e comportamento das áreas de histórico (scroll discreto)
  (function ensureHistoryStyles(){
    try {
      const css = `
        #rel-history, #lau-list { max-height:240px; overflow-y:auto; padding-right:8px; }
        #rel-history::-webkit-scrollbar, #lau-list::-webkit-scrollbar { width:8px; }
        #rel-history::-webkit-scrollbar-thumb, #lau-list::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.06); border-radius:6px; }
        #rel-history::-webkit-scrollbar-track, #lau-list::-webkit-scrollbar-track { background:transparent; }
      `;
      const s=document.createElement('style'); s.appendChild(document.createTextNode(css)); document.head.appendChild(s);
    } catch(e){/* fail silently */}
  })();

  function loadRelatorios(id) {
    const target = document.getElementById('rel-history');
    if (!target) return;
    target.innerHTML = '<div style="padding:14px 0;color:var(--text-muted);font-size:12px">Carregando relatórios...</div>';
    fetch(`controllers/listar_relatorios.php?aluno_id=${id}`)
      .then(r => r.json())
      .then(items => {
        if (!Array.isArray(items) || items.length === 0) {
          target.innerHTML = '<div class="empty" style="padding:20px 0"><i class="bi bi-clipboard2-pulse" style="font-size:32px;margin-bottom:8px"></i><span style="font-size:13px;font-weight:600">Nenhum relatório encontrado</span><span style="font-size:11px;margin-top:3px">Os relatórios salvos aparecerão aqui.</span></div>';
          return;
        }
        target.innerHTML = items.map(item => `
          <div class="doc-item document-summary-block" style="margin-bottom:10px;">
            <div style="display:flex;gap:10px;align-items:center">
              <i class="bi bi-file-earmark-text" style="font-size:18px;color:var(--gold)"></i>
              <div>
                <div style="font-size:13px;font-weight:700;color:#fff">Relatório</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px">${formatDateBR(item.data_atendimento)} • ${item.responsavel_registro || '—'}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <button onclick="openRelatorio(${item.id})" class="btn-g" style="padding:6px 12px;font-size:12px">Abrir</button>
              <button onclick="deleteRelatorio(${item.id})" class="btn-g" style="padding:6px 12px;font-size:12px;background:rgba(255,0,0,0.06);border-color:rgba(255,0,0,0.12)">Excluir</button>
            </div>
          </div>
        `).join('');
      })
      .catch(() => {
        target.innerHTML = '<div class="empty" style="padding:20px 0"><span style="font-size:12px">Erro ao carregar relatórios.</span></div>';
      });
  }

  function openRelatorio(id) {
    fetch(`controllers/abrir_relatorio.php?id=${id}`)
      .then(r => r.json())
      .then(data => {
        if (!data || !Object.keys(data).length) return;
        setField('rel-data', data.data_atendimento || '');
        setField('rel-responsavel', data.responsavel_registro || '');
        setField('rel-desenvolvimento', data.desenvolvimento_observado || '');
        setField('rel-dificuldades', data.dificuldades_observadas || '');
        setField('rel-potencialidades', data.potencialidades || '');
        setField('rel-recomendacoes', data.recomendacoes || '');
        setField('rel-conclusao', data.conclusao || '');
        swTab('rel', document.getElementById('tb-rel'));
      })
      .catch(() => toast('Erro ao abrir relatório.','bi-x-circle','danger'));
  }

  function loadPEI(id) {
    const target = document.getElementById('pei-history');
    if (!target) return;
    target.style.display = 'block';
    target.innerHTML = '<div style="padding:14px 0;color:var(--text-muted);font-size:12px">Carregando PEI...</div>';
    fetch(`controllers/recurso_planos.php?action=peis_aluno&aluno_id=${id}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os documentos PEI.');
        const items = Array.isArray(data.registros) ? data.registros : [];
        target.innerHTML = items.map(item => renderCartaoDocumentoPerfil('pei', item)).join('');
      })
      .catch(error => {
        target.innerHTML = `<div class="empty" style="padding:20px 0"><span style="font-size:12px">${escaparPlano(error.message || 'Erro ao carregar PEI.')}</span></div>`;
      });
  }

  function renderCartaoDocumentoPerfil(tipo, item) {
    const apoio = String(window.usuarioTipo || '').trim().toLowerCase() === 'apoio';
    const pei = tipo === 'pei';
    const titulo = escaparPlano(item.nome_documento || (pei ? 'PEI' : 'PAEE'));
    const data = formatDateBR(item.data_elaboracao || item.data_atendimento);
    const responsavel = escaparPlano(item.responsavel_preenchimento || item.profissional_responsavel || '—');
    const campos = pei
      ? [
          ['Objetivos pedagógicos', item.objetivos_pedagogicos],
          ['Habilidades a desenvolver', item.habilidades_desenvolver],
          ['Estratégias de ensino', item.estrategias_ensino],
          ['Recursos de acessibilidade', item.recursos_acessibilidade],
          ['Adaptações curriculares', item.adaptacoes_curriculares],
          ['Critérios de avaliação', item.criterios_avaliacao],
          ['Observações', item.observacoes]
        ]
      : [
          ['Objetivos pedagógicos', item.objetivos_pedagogicos || item.objetivos_atendimento],
          ['Habilidades a desenvolver', item.habilidades_desenvolver],
          ['Estratégias de ensino', item.estrategias_ensino || item.estrategias_aplicadas],
          ['Recursos de acessibilidade', item.recursos_acessibilidade || item.recursos_utilizados],
          ['Adaptações curriculares', item.adaptacoes_curriculares],
          ['Critérios de avaliação', item.criterios_avaliacao],
          ['Observações', item.observacoes || item.observacoes_gerais],
          ['Necessidades identificadas', item.necessidades_identificadas],
          ['Tecnologias assistivas', item.tecnologias_assistivas],
          ['Resultados observados', item.resultados_observados],
          ['Encaminhamentos', item.encaminhamentos]
        ];
    const blocos = campos.filter(([, valor]) => String(valor || '').trim() !== '').map(([rotulo, valor]) =>
      `<div style="padding:12px;border:1px solid var(--border);border-radius:10px;background:rgba(255,255,255,.02)"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px">${rotulo}</div><div style="font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere">${escaparPlano(valor)}</div></div>`
    ).join('');
    const semInformacoes = item.sem_informacoes || !blocos;
    return `<article style="margin-bottom:14px;padding:16px;border:1px solid var(--border);border-radius:14px;background:var(--surface2)"><div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px"><div style="display:flex;gap:10px;align-items:center;min-width:0"><i class="bi ${pei ? 'bi-journal-text' : 'bi-person-workspace'}" style="font-size:19px;color:${pei ? 'var(--c3)' : 'var(--c4)'}"></i><div style="min-width:0"><div style="font-size:14px;font-weight:700;overflow-wrap:anywhere">${titulo}</div><div style="font-size:11px;color:var(--text-muted);margin-top:3px">${semInformacoes ? 'Não possui informações' : `${escaparPlano(data)} · ${responsavel}`}</div></div></div>${!apoio && Number(item.id) > 0 ? `<button type="button" onclick="delete${pei ? 'PEI' : 'PAEE'}(${Number(item.id)})" class="btn-g" style="padding:6px 12px;font-size:12px;background:rgba(255,0,0,0.06);border-color:rgba(255,0,0,0.12);color:#c62828"><i class="bi bi-trash3"></i> Excluir</button>` : ''}</div>${blocos ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">${blocos}</div>` : '<div style="font-size:12px;color:var(--text-muted)">Não possui informações cadastradas.</div>'}</article>`;
  }

  function loadPAEE(id) {
    const target = document.getElementById('paee-history');
    if (!target) return;
    target.style.display = 'block';
    target.innerHTML = '<div style="padding:14px 0;color:var(--text-muted);font-size:12px">Carregando PAEE...</div>';
    fetch(`controllers/recurso_planos.php?action=paees_aluno&aluno_id=${id}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os documentos PAEE.');
        const registros = Array.isArray(data.registros) && data.registros.length
          ? data.registros
          : [{ id: 0, nome_documento: 'PAEE', sem_informacoes: true }];
        target.innerHTML = registros.map(item => renderCartaoDocumentoPerfil('paee', item)).join('');
      })
      .catch(error => {
        target.innerHTML = `<div class="empty" style="padding:20px 0"><span style="font-size:12px">${escaparPlano(error.message || 'Erro ao carregar PAEE.')}</span></div>`;
      });
  }

  // ===== DELETE DOCUMENTS =====
  function deleteRelatorio(id) {
    openConfirm('Confirma exclusão do relatório?', function(){
      fetch('controllers/excluir_relatorio.php', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id}) })
        .then(r=>r.json()).then(resp=>{ if(resp.success){ toast('Relatório excluído','bi-trash3','danger'); loadRelatorios(curSid);} else toast(resp.message||'Erro ao excluir relatório','bi-x-circle','danger'); })
        .catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
    });
  }

  function deletePEI(id) {
    openConfirm('Confirma exclusão do PEI?', function(){
      fetch('controllers/excluir_pei.php', { method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id}) })
        .then(r=>r.json()).then(resp=>{ if(resp.success){ toast(resp.message || 'PEI excluído','bi-trash3','danger'); loadPEI(curSid);} else toast(resp.message||'Erro ao excluir PEI','bi-x-circle','danger'); })
        .catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
    });
  }

  function deletePAEE(id) {
    openConfirm('Confirma exclusão do PAEE?', function(){
      fetch('controllers/excluir_paee.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id}) })
        .then(r=>r.json()).then(resp=>{ if(resp.success){ toast('PAEE excluído','bi-trash3','danger'); loadPAEE(curSid);} else toast(resp.message||'Erro ao excluir PAEE','bi-x-circle','danger'); })
        .catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
    });
  }

  function deleteLaudo(id) {
    openConfirm('Confirma exclusão do laudo?', function(){
      fetch('controllers/excluir_laudo.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id}) })
        .then(r=>r.json()).then(resp=>{ if(resp.success){ toast('Laudo excluído','bi-trash3','danger'); renderLaudos(curSid);} else toast(resp.message||'Erro ao excluir laudo','bi-x-circle','danger'); })
        .catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
    });
  }

  // ===== GENERIC CONFIRM MODAL HANDLER =====
  function openConfirm(msg, callback) {
    window._confirmCb = callback;
    const el = document.getElementById('confirm-msg'); if (el) el.textContent = msg;
    openM('confirm-modal');
  }

  function confirmAction() {
    try { if (window._confirmCb && typeof window._confirmCb === 'function') window._confirmCb(); }
    catch(e){ console.error(e); }
    window._confirmCb = null;
    closeM('confirm-modal');
  }

  function exportarRelatorio() {
    if (!curSid) return;

    const dados = {
      data: document.getElementById('rel-data').value || '—',
      responsavel: document.getElementById('rel-responsavel').value || '—',
      desenvolvimento: document.getElementById('rel-desenvolvimento').value || '—',
      dificuldades: document.getElementById('rel-dificuldades').value || '—',
      potencialidades: document.getElementById('rel-potencialidades').value || '—',
      recomendacoes: document.getElementById('rel-recomendacoes').value || '—',
      conclusao: document.getElementById('rel-conclusao').value || '—'
    };

    const linhas = [
      '<!DOCTYPE html>',
      '<html lang="pt-BR">',
      '<head>',
      '<meta charset="UTF-8" />',
      '<style>',
      'body{font-family: "Segoe UI", Arial, sans-serif; color:#203123; padding:34px 38px; line-height:1.5; background:#fcfdf9;}',
      '.cabecalho{border:2px solid #2f7d32; border-radius:12px; padding:18px 22px; background:linear-gradient(135deg, #f3fbf0 0%, #e8f5e9 100%); margin-bottom:24px;}',
      'h1{font-size:22px; margin:0 0 6px; color:#2e7d32;}',
      '.sub{font-size:12px; color:#4e6b53; margin:0;}',
      'h2{font-size:14px; margin:20px 0 8px; color:#2e7d32; border-bottom:1px solid #c8e6c9; padding-bottom:4px;}',
      '.campo{margin-bottom:14px;}',
      '.label{font-weight:700; color:#2f4f3f; display:block; margin-bottom:5px;}',
      '.valor{white-space:pre-wrap; background:#ffffff; padding:12px 14px; border-radius:8px; border:1px solid #dcedc8; min-height:44px;}',
      '.linha{height:1px; background:#dcedc8; margin:16px 0 12px;}',
      '.assinatura{margin-top:34px; display:flex; justify-content:space-between; gap:20px;}',
      '.bloco{flex:1; border-top:1px solid #9ccc65; padding-top:8px; font-size:12px; color:#4e6b53;}',
      '.marca{font-size:11px; color:#6b8f6f; margin-top:8px;}',
      '</style>',
      '</head>',
      '<body>',
      '<div class="cabecalho">',
      '<h1>Relatório de Acompanhamento</h1>',
      '<p class="sub">Documento institucional para registro pedagógico e acompanhamento</p>',
      '</div>',
      `<p><strong>Aluno:</strong> ${document.getElementById('a-nome').textContent || '—'}</p>`,
      `<div class="campo"><span class="label">Data do atendimento</span><div class="valor">${dados.data}</div></div>`,
      `<div class="campo"><span class="label">Responsável pelo registro</span><div class="valor">${dados.responsavel}</div></div>`,
      `<h2>Desenvolvimento observado</h2><div class="valor">${dados.desenvolvimento}</div>`,
      `<h2>Dificuldades observadas</h2><div class="valor">${dados.dificuldades}</div>`,
      `<h2>Potencialidades</h2><div class="valor">${dados.potencialidades}</div>`,
      `<h2>Recomendações</h2><div class="valor">${dados.recomendacoes}</div>`,
      `<h2>Conclusão</h2><div class="valor">${dados.conclusao}</div>`,
      '<div class="linha"></div>',
      '<div class="assinatura">',
      '<div class="bloco">____________________________<br>Assinatura do responsável</div>',
      '<div class="bloco">____________________________<br>Nome e função</div>',
      '</div>',
      '<div class="marca">Documento gerado automaticamente pelo sistema</div>',
      '</body>',
      '</html>'
    ].join('');

    const printWindow = window.open('', '', 'width=900,height=700');
    if (!printWindow) {
      toast('Não foi possível abrir a janela de impressão.','bi-x-circle','danger');
      return;
    }

    printWindow.document.write(linhas);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    toast('PDF preparado para impressão!','bi-printer','success');
  }

  function saveRelatorio() {
    console.log("saveRelatorio foi chamada");
    if (!curSid) return;
    const payload = {
      aluno_id: curSid,
      dataAtendimento: document.getElementById('rel-data').value,
      responsavel: document.getElementById('rel-responsavel').value.trim(),
      desenvolvimento: document.getElementById('rel-desenvolvimento').value.trim(),
      dificuldades: document.getElementById('rel-dificuldades').value.trim(),
      potencialidades: document.getElementById('rel-potencialidades').value.trim(),
      recomendacoes: document.getElementById('rel-recomendacoes').value.trim(),
      conclusao: document.getElementById('rel-conclusao').value.trim()
    };
    if (!payload.dataAtendimento || !payload.responsavel) {
      toast('Informe a data do atendimento e o responsável pelo registro.','bi-exclamation-triangle','amber');
      return;
    }
    fetch('controllers/salvar_relatorio.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        toast('Relatório salvo!','bi-check-circle','success');
        loadRelatorios(curSid);
        // limpar formulário somente após sucesso
        ['rel-data','rel-responsavel','rel-desenvolvimento','rel-dificuldades','rel-potencialidades','rel-recomendacoes','rel-conclusao']
          .forEach(id=>{const el=document.getElementById(id); if(el) el.value='';});
      } else {
        toast(data.message || 'Erro ao salvar o relatório.','bi-x-circle','danger');
      }
    })
    .catch(() => toast('Erro de conexão ao salvar o relatório.','bi-x-circle','danger'));
  }

  // ===== REGISTRO DE APOIO =====
  let quesitosApoio = [];
  let respostasApoio = {};
  let quesitoModalAtual = 0;

  function atualizarPeriodoApoio() {
    const campoData = document.getElementById('apoio-data');
    const agora = new Date();
    const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
    const dataAnterior = campoData?.value && campoData.value < hoje;
    const periodoAtual = agora.getHours() < 12 ? 'manha' : 'tarde';
    document.querySelectorAll('input[name="apoio-periodo"]').forEach(radio => {
      radio.disabled = !dataAnterior && radio.value !== periodoAtual;
      if (!dataAnterior) radio.checked = radio.value === periodoAtual;
    });
  }
  setInterval(atualizarPeriodoApoio, 60000);

  function atualizarLimiteDataApoio() {
    const campoData = document.getElementById('apoio-data');
    if (!campoData) return;
    const agora = new Date();
    const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
    campoData.max = hoje;
    if (campoData.value > hoje) campoData.value = hoje;
  }

  function loadRegistrosApoio(id) {
    const lista = document.getElementById('apoio-quesitos');
    if (!lista) return;
    lista.innerHTML = '<div style="padding:12px 0;color:var(--text-muted);font-size:12px">Carregando quesitos...</div>';
    const campoData = document.getElementById('apoio-data');
    campoData.value = '';
    campoData.onchange = atualizarPeriodoApoio;
    atualizarLimiteDataApoio();
    campoData.value = campoData.max;
    atualizarPeriodoApoio();
    document.getElementById('apoio-observacao-geral').value = '';
    fetch(`controllers/registro_apoio.php?aluno_id=${id}`)
      .then(res => res.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os quesitos.');
        quesitosApoio = data.quesitos || [];
        renderizarQuesitosLeituraApoio(quesitosApoio);
        respostasApoio = {};
        quesitosApoio.forEach(item => { respostasApoio[item.id] = { avaliacao: null, nota: null, observacao: '' }; });
        renderizarQuesitosApoio();
        renderHistoricoApoio(data.historico || []);
        if (['master', 'aee', 'apoio'].includes(String(window.usuarioTipo || '').trim().toLowerCase())) carregarAssociacaoQuesitos(id);
      })
      .catch(error => { lista.innerHTML = `<div class="empty" style="padding:20px 0"><span style="font-size:12px">${escaparUsuario(error.message)}</span></div>`; });
  }

  function renderizarQuesitosLeituraApoio(lista) {
    const alvo = document.getElementById('apoio-quesitos-leitura-lista');
    if (!alvo) return;
    if (!lista.length) {
      alvo.innerHTML = '<div style="font-size:11px;color:var(--text-muted)">Nenhum quesito associado a este aluno.</div>';
      return;
    }
    alvo.innerHTML = lista.map(item => `<div class="apoio-quesito-leitura-item"><i class="bi bi-check2-circle"></i><span>${escaparUsuario(item.titulo)}</span></div>`).join('');
  }

  function carregarAssociacaoQuesitos(alunoId) {
    const alvo = document.getElementById('apoio-config-quesitos');
    if (!alvo) return;
    alvo.innerHTML = '<div style="padding:10px 0;color:var(--text-muted);font-size:12px">Carregando quesitos disponíveis...</div>';
    fetch(`controllers/associar_quesitos.php?aluno_id=${alunoId}`)
      .then(res => res.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os quesitos.');
        renderizarAssociacaoQuesitos(data.quesitos || []);
      })
      .catch(error => { alvo.innerHTML = `<div style="font-size:12px;color:#c62828">${escaparUsuario(error.message)}</div>`; });
  }

  function renderizarAssociacaoQuesitos(lista) {
    const alvo = document.getElementById('apoio-config-quesitos');
    if (!alvo) return;
    const isApoio = String(window.usuarioTipo || '').trim().toLowerCase() === 'apoio';
    const podeEditarPeso = String(window.usuarioTipo || '').trim().toLowerCase() === 'aee';
    const listaOrdenada = [...(Array.isArray(lista) ? lista : [])].sort((a, b) => {
      const associadoA = Number(a.associado || 0);
      const associadoB = Number(b.associado || 0);
      if (associadoA !== associadoB) return associadoB - associadoA;
      return String(a.titulo || '').localeCompare(String(b.titulo || ''));
    });
    if (!listaOrdenada.length) {
      alvo.innerHTML = '<div class="empty" style="padding:14px 0"><span style="font-size:12px">Nenhum quesito ativo cadastrado.</span></div>';
      return;
    }
    const titulo = isApoio ? 'Quesitos associados ao aluno' : 'Direcionar requisitos para este PCD';
    const descricao = isApoio ? 'Visualização dos quesitos definidos para este aluno.' : 'Selecione os requisitos que o PCD possui e defina o peso de cada um.';
    const acao = isApoio ? '' : '<button type="button" class="btn-p" style="padding:7px 12px;font-size:11px" onclick="salvarAssociacaoQuesitos()"><i class="bi bi-save2"></i> Salvar</button>';
    alvo.innerHTML = `<div style="border:1px solid var(--border);border-radius:10px;padding:12px;background:rgba(0,166,81,.04)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px"><div><div style="font-size:12px;font-weight:700">${titulo}</div><div style="font-size:11px;color:var(--text-muted)">${descricao}</div></div>${acao}</div>
      <div style="display:flex;flex-direction:column;gap:7px">${listaOrdenada.map(item => `<label style="display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;font-size:12px">${isApoio ? `<input type="checkbox" class="apoio-quesito-check-leitura" ${Number(item.associado) === 1 ? 'checked' : ''} disabled aria-label="${escaparUsuario(item.titulo)}">` : `<input type="checkbox" class="apoio-quesito-check" data-id="${Number(item.id)}" ${Number(item.associado) === 1 ? 'checked' : ''} style="accent-color:var(--c3)">`}<span style="flex:1">${escaparUsuario(item.titulo)}<small style="display:block;color:var(--text-muted)">${escaparUsuario(item.descricao)}</small></span>${podeEditarPeso ? `<input type="number" class="apoio-quesito-peso" data-id="${Number(item.id)}" min="1" max="5" step="1" value="${Number(item.peso || 1)}" style="width:72px;padding:6px 8px" title="Peso de 1 a 5">` : ''}</label>`).join('')}</div>
    </div>`;
  }

  function salvarAssociacaoQuesitos() {
    if (!curSid) return;
    const isApoio = String(window.usuarioTipo || '').trim().toLowerCase() === 'apoio';
    const checks = Array.from(document.querySelectorAll('.apoio-quesito-check')).filter(check => check.checked);
    if (isApoio) {
      toast('Somente o AEE pode definir o peso dos quesitos.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    const quesitos = checks.map(check => {
      const peso = document.querySelector(`.apoio-quesito-peso[data-id="${check.dataset.id}"]`);
      return { quesito_id: Number(check.dataset.id), peso: Number(peso?.value || 1) };
    });
    if (!quesitos.length) {
      toast('Selecione ao menos um quesito para este aluno.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    fetch('controllers/associar_quesitos.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ aluno_id: curSid, quesitos }) })
      .then(res => res.json())
      .then(data => {
        if (!data.success) throw new Error(data.message);
        toast(data.message || 'Quesitos associados.', 'bi-check-circle', 'success');
        if (['master', 'aee'].includes(window.usuarioTipo)) carregarAssociacaoQuesitos(curSid);
        if (window.usuarioTipo === 'apoio') loadRegistrosApoio(curSid);
      })
      .catch(error => toast(error.message || 'Erro ao associar quesitos.', 'bi-x-circle', 'danger'));
  }

  function renderizarQuesitosApoio() {
    const lista = document.getElementById('apoio-quesitos');
    if (!lista) return;
    if (!quesitosApoio.length) {
      lista.innerHTML = '<div class="empty" style="padding:20px 0"><i class="bi bi-ui-checks"></i><span style="font-size:12px">Nenhum quesito associado a este aluno.</span></div>';
      return;
    }
    lista.innerHTML = quesitosApoio.map(item => {
      const resposta = respostasApoio[item.id] || { avaliacao: null, nota: null, observacao: '' };
      const avaliacao = resposta.avaliacao ? `${resposta.avaliacao === 'feliz' ? '😃' : resposta.avaliacao === 'neutro' ? '😐' : '😢'} ${resposta.avaliacao.charAt(0).toUpperCase() + resposta.avaliacao.slice(1)}` : 'Avaliar';
      return `<button type="button" class="apoio-quesito-trigger" data-apoio-quesito-id="${Number(item.id)}">
        <span><strong>${escaparUsuario(item.titulo)}</strong><small>${escaparUsuario(item.descricao)} <em>Peso: ${Number(item.peso || 1)}</em></small></span>
        <span class="apoio-quesito-status${resposta.avaliacao ? ' apoio-quesito-status--filled' : ''}">${avaliacao}<i class="bi bi-chevron-right"></i></span>
      </button>`;
    }).join('');
  }

  function abrirModalQuesito(id) {
    const item = quesitosApoio.find(quesito => Number(quesito.id) === Number(id));
    if (!item) return;
    quesitoModalAtual = Number(item.id);
    const resposta = respostasApoio[item.id] || { avaliacao: null, nota: null, observacao: '' };
    document.getElementById('apoio-modal-quesito-id').value = item.id;
    document.getElementById('apoio-modal-quesito-titulo').textContent = item.titulo || 'Quesito';
    document.getElementById('apoio-modal-quesito-descricao').textContent = item.descricao || '';
    document.getElementById('apoio-modal-quesito-peso').textContent = `Peso: ${Number(item.peso || 1)}`;
    document.getElementById('apoio-modal-observacao').value = resposta.observacao || '';
    document.querySelectorAll('.apoio-avaliacao-btn').forEach(botao => botao.classList.toggle('apoio-avaliacao-btn--active', botao.dataset.apoioAvaliacao === resposta.avaliacao));
    openM('apoio-quesito-modal');
  }

  function fecharModalQuesito() { closeM('apoio-quesito-modal'); }

  function selecionarRespostaApoio(id, valor) {
    if (!respostasApoio[id]) respostasApoio[id] = { avaliacao: null, nota: null, observacao: '' };
    respostasApoio[id].avaliacao = valor;
    document.querySelectorAll('.apoio-avaliacao-btn').forEach(botao => botao.classList.toggle('apoio-avaliacao-btn--active', botao.dataset.apoioAvaliacao === valor));
  }

  function selecionarRespostaModal(valor) {
    if (quesitoModalAtual > 0) selecionarRespostaApoio(quesitoModalAtual, valor);
  }

  document.addEventListener('click', event => {
    const quesito = event.target.closest('.apoio-quesito-trigger');
    if (quesito) {
      event.preventDefault();
      abrirModalQuesito(Number(quesito.dataset.apoioQuesitoId));
      return;
    }
    const botao = event.target.closest('.apoio-avaliacao-btn');
    if (!botao) return;
    event.preventDefault();
    event.stopPropagation();
    selecionarRespostaModal(botao.dataset.apoioAvaliacao);
  });

  function confirmarModalQuesito() {
    const id = quesitoModalAtual;
    if (!id) return;
    if (!respostasApoio[id]?.avaliacao) {
      toast('Selecione Feliz, Neutro ou Triste antes de concluir.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    atualizarObservacaoApoio(id, document.getElementById('apoio-modal-observacao').value);
    fecharModalQuesito();
    renderizarQuesitosApoio();
    quesitoModalAtual = 0;
  }

  function atualizarObservacaoApoio(id, valor) {
    if (!respostasApoio[id]) respostasApoio[id] = { avaliacao: null, nota: null, observacao: '' };
    respostasApoio[id].observacao = valor;
  }

  function salvarRegistroApoio() {
    if (!curSid || !quesitosApoio.length) return;
    const faltando = quesitosApoio.filter(item => !respostasApoio[item.id]?.avaliacao);
    if (faltando.length) { toast('Avalie todos os quesitos antes de salvar.', 'bi-exclamation-triangle', 'amber'); return; }
    atualizarPeriodoApoio();
    atualizarLimiteDataApoio();
    const campoData = document.getElementById('apoio-data');
    if (!campoData.value || campoData.value > campoData.max) {
      toast('A data do registro não pode ser posterior a hoje.', 'bi-exclamation-triangle', 'amber');
      return;
    }
    const payload = {
      aluno_id: curSid,
      periodo: document.querySelector('input[name="apoio-periodo"]:checked')?.value || 'manha',
      data: campoData.value,
      observacao_geral: document.getElementById('apoio-observacao-geral').value.trim(),
      respostas: quesitosApoio.map(item => ({ quesito_id: item.id, avaliacao: respostasApoio[item.id].avaliacao, nota: null, observacao: respostasApoio[item.id].observacao }))
    };
    fetch('controllers/registro_apoio.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) })
      .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); toast('Registro de apoio salvo!', 'bi-check-circle', 'success'); loadRegistrosApoio(curSid); })
      .catch(error => toast(error.message || 'Erro ao salvar registro.', 'bi-x-circle', 'danger'));
  }

  function renderHistoricoApoio(lista) {
    const alvo = document.getElementById('apoio-historico');
    if (!alvo) return;
    alvo.innerHTML = lista.length ? `<div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:8px">Registros anteriores</div>` + lista.map(item => {
      const feliz = Number(item.total_feliz || 0);
      const triste = Number(item.total_triste || 0);
      const neutro = Number(item.total_neutro || 0);
      const pontuacao = Number(item.pontuacao || 0);
      const emoji = pontuacao > 0 ? 'bi-emoji-smile' : pontuacao < 0 ? 'bi-emoji-frown' : 'bi-emoji-neutral';
      const cor = pontuacao > 0 ? 'var(--c3)' : pontuacao < 0 ? '#c62828' : '#757575';
      return `<div class="doc-item" style="margin-bottom:8px"><span><i class="bi ${emoji}" style="color:${cor};margin-right:7px"></i>${formatDateBR(item.data)} • ${item.periodo === 'manha' ? 'Manhã' : 'Tarde'}</span><span style="font-size:11px;color:var(--text-muted)">${Number(item.total_respostas || 0)} quesito(s) • ${pontuacao > 0 ? '+' : ''}${pontuacao} pontos</span></div>`;
    }).join('') : '';
  }
 

function handleLaudoUpload() {
    if (!curSid) return;
    const input = document.getElementById('lau-file');
    const file = input && input.files && input.files[0];
    if (!file) {
      toast('Selecione um arquivo PDF para enviar.','bi-file-earmark-pdf','amber');
      return;
    }
    const isPdf = /\.pdf$/i.test(file.name);
    if (!isPdf) {
      toast('Apenas arquivos PDF são aceitos.','bi-file-earmark-pdf','amber');
      return;
    }
    const formData = new FormData();
    formData.append('aluno_id', curSid);
    formData.append('arquivo', file);
    fetch('controllers/salvar_laudo.php', {
      method: 'POST',
      body: formData
    })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        input.value = '';
        renderLaudos(curSid);
        toast('Laudo enviado com sucesso!','bi-check-circle','success');
      } else {
        toast(data.message || 'Erro ao salvar o laudo.','bi-x-circle','danger');
      }
    })
    .catch(() => toast('Erro de conexão ao enviar o laudo.','bi-x-circle','danger'));
  }

  function renderLaudos(id) {
    const list = document.getElementById('lau-list');
    if (!list) return;
    fetch(`controllers/listar_laudos.php?aluno_id=${id}`)
      .then(r => r.json())
      .then(docs => {
        if (!Array.isArray(docs) || docs.length === 0) {
          list.innerHTML = `
            <div class="empty" style="padding:26px 0">
              <i class="bi bi-file-earmark-pdf" style="font-size:34px;margin-bottom:8px"></i>
              <span style="font-size:13px;font-weight:600">Nenhum laudo enviado</span>
              <span style="font-size:11.5px;margin-top:3px">Os laudos enviados aparecerão aqui.</span>
            </div>`;
          return;
        }
        list.innerHTML = docs.map(doc => {
          const url = doc.url || `uploads/laudos/${encodeURIComponent(doc.arquivo || '')}`;
          const arquivo = escapeEvolucao(doc.arquivo || 'Laudo PDF');
          const urlSegura = escapeEvolucao(url);
          return `
            <div class="doc-item" style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;gap:10px;align-items:center">
                <i class="bi bi-file-earmark-pdf" style="font-size:18px;color:var(--peach)"></i>
                <div>
                  <div style="font-size:13px;font-weight:600">${arquivo}</div>
                  <div style="font-size:11px;color:var(--text-muted);margin-top:2px">Salvo no servidor</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:center">
                <a href="${urlSegura}" target="_blank" rel="noopener noreferrer" class="btn-g" style="padding:6px 12px;font-size:12px">Abrir PDF</a>
                ${String(window.usuarioTipo || '').trim().toLowerCase() !== 'apoio' ? `<button onclick="deleteLaudo(${doc.id})" class="btn-g" style="padding:6px 12px;font-size:12px;background:rgba(255,0,0,0.06);border-color:rgba(255,0,0,0.12)">Excluir</button>` : ''}
              </div>
            </div>`;
        }).join('');
      })
      .catch(() => {
        list.innerHTML = '<div class="empty" style="padding:26px 0"><span style="font-size:12px">Não foi possível carregar os laudos.</span></div>';
      });
  }

let planosEstado = {
  pei: { etapa: 'alunos', aluno: null, disciplina: null, disciplinas: [], registro: null, novaDisciplina: false, token: 0 },
  paee: { etapa: 'alunos', aluno: null, disciplina: null, disciplinas: [], registro: null, novaDisciplina: false, token: 0 }
};

function escaparPlano(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
}

function abrirModuloPlano(modulo, alunoId = null) {
  const estado = planosEstado[modulo];
  estado.etapa = 'alunos'; estado.aluno = null; estado.disciplina = null; estado.disciplinas = []; estado.registro = null; estado.novaDisciplina = false; estado.token += 1;
  document.getElementById(`plano-${modulo}-voltar`)?.style.setProperty('display', 'none');
  if (alunoId != null && Number(alunoId) > 0) {
    selecionarAlunoPlano(modulo, Number(alunoId));
    return;
  }
  carregarAlunosPlano(modulo, estado.token);
}

function carregarAlunosPlano(modulo, token) {
  const alvo = document.getElementById(`plano-${modulo}-conteudo`);
  if (!alvo) return;
  alvo.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-hourglass-split"></i><span>Carregando alunos...</span></div>';
  fetch('controllers/recurso_planos.php?action=alunos')
    .then(r => r.json())
    .then(data => {
      if (planosEstado[modulo].token !== token) return;
      if (!data.success) throw new Error(data.message || 'Não foi possível carregar os alunos.');
      if (!data.alunos.length) { alvo.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-person-x"></i><span>Nenhum aluno disponível para este módulo.</span></div>'; return; }
      if (window.usuarioTipo === 'apoio') { selecionarAlunoPlano(modulo, data.alunos[0].id); return; }
      alvo.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">${data.alunos.map(aluno => `<button type="button" class="card" style="padding:16px;text-align:left;cursor:pointer" onclick="selecionarAlunoPlano('${modulo}',${Number(aluno.id)})"><div style="font-weight:700">${escaparPlano(aluno.nome)}</div><div style="font-size:11px;color:var(--text-muted);margin-top:5px">Matrícula: ${escaparPlano(aluno.matricula || '—')} · Turma: ${escaparPlano(aluno.turma || '—')}</div></button>`).join('')}</div>`;
    })
    .catch(error => { alvo.innerHTML = `<div class="empty" style="padding:30px 0"><i class="bi bi-exclamation-circle"></i><span>${escaparPlano(error.message)}</span></div>`; });
}

function selecionarAlunoPlano(modulo, alunoId) {
  const estado = planosEstado[modulo]; estado.aluno = { id: alunoId }; estado.disciplina = null; estado.registro = null; estado.novaDisciplina = false; estado.etapa = 'disciplinas'; estado.token += 1;
  const token = estado.token;
  const alvo = document.getElementById(`plano-${modulo}-conteudo`);
  document.getElementById(`plano-${modulo}-voltar`)?.style.setProperty('display', window.usuarioTipo === 'apoio' ? 'none' : 'inline-flex');
  alvo.innerHTML = '<div class="empty" style="padding:30px 0"><i class="bi bi-hourglass-split"></i><span>Carregando disciplinas...</span></div>';
  fetch(`controllers/recurso_planos.php?action=disciplinas&aluno_id=${Number(alunoId)}`, { cache: 'no-store' })
    .then(r => r.json())
    .then(data => {
      if (estado.token !== token) return;
      if (!data.success) throw new Error(data.message || 'Falha ao consultar disciplinas.');
      estado.aluno = data.aluno;
      estado.disciplinas = data.disciplinas;
      document.getElementById(`plano-${modulo}-contexto`).textContent = `${data.aluno.nome} · selecione uma disciplina`;
      const gestao = window.usuarioTipo !== 'apoio' ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px"><button class="btn-p" type="button" onclick="cadastrarDisciplinaPlano('${modulo}')"><i class="bi bi-plus-lg"></i> Cadastrar e associar</button></div>` : '';
      const vazio = '<div class="empty" style="padding:26px 0"><i class="bi bi-journal-x"></i><span>Este aluno não possui disciplinas associadas.</span></div>';
      const cards = data.disciplinas.length ? `<div class="plan-discipline-grid">${data.disciplinas.map(d => {
        const cadastrado = Number(modulo === 'pei' ? d.tem_pei : d.tem_paee) === 1;
        const documento = modulo.toUpperCase();
        const inicial = Array.from(String(d.nome || 'D'))[0] || 'D';
        return `<div class="student-profile-block plan-discipline-card" role="button" tabindex="0" onclick="selecionarDisciplinaPlano('${modulo}',${Number(d.id)})" onkeydown="if(event.target===this&&(event.key==='Enter'||event.key===' ')){event.preventDefault();selecionarDisciplinaPlano('${modulo}',${Number(d.id)})}">
          <div class="student-profile-block__top">
            <div class="student-profile-block__identity">
              <span class="plan-discipline-card__avatar" aria-hidden="true">${escaparPlano(inicial)}</span>
              <span class="student-profile-block__name">${escaparPlano(d.nome)}</span>
            </div>
            ${['master', 'aee'].includes(window.usuarioTipo) ? `<button type="button" class="plan-discipline-card__delete" aria-label="Remover ${escaparPlano(d.nome)} deste aluno" title="Remover disciplina" onclick="event.stopPropagation();excluirDisciplinaPlano('${modulo}',${Number(data.aluno.id)},${Number(d.id)},decodeURIComponent('${encodeURIComponent(String(d.nome)).replace(/'/g, '%27')}'))" onkeydown="event.stopPropagation()"><i class="bi bi-trash3" aria-hidden="true"></i></button>` : '<i class="bi bi-chevron-right student-profile-block__arrow" aria-hidden="true"></i>'}
          </div>
          <div class="plan-discipline-card__status">
            <span class="student-profile-block__label">Status do ${documento}</span>
            <span class="plan-discipline-card__badge${cadastrado ? ' is-complete' : ''}">${cadastrado ? `${documento} cadastrado` : 'Pendente'}</span>
          </div>
          <div class="student-profile-block__details">
            <div><span class="student-profile-block__label">Aluno</span><strong>${escaparPlano(data.aluno.nome)}</strong></div>
            <div><span class="student-profile-block__label">Documento</span><strong>${documento}</strong></div>
          </div>
        </div>`;
      }).join('')}</div>` : vazio;
      alvo.innerHTML = gestao + cards;
    }).catch(error => { alvo.innerHTML = `<div class="empty" style="padding:30px 0"><i class="bi bi-exclamation-circle"></i><span>${escaparPlano(error.message)}</span></div>`; });
}

function excluirDisciplinaPlano(modulo, alunoId, disciplinaId, nomeDisciplina) {
  openConfirm(`Remover "${nomeDisciplina}" deste aluno? O documento e o histórico serão preservados.`, function() {
    fetch('controllers/recurso_planos.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'desassociar_disciplina', aluno_id: alunoId, disciplina_id: disciplinaId })
    })
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível remover a disciplina.');
        toast(data.message, 'bi-trash3', 'success');
        selecionarAlunoPlano(modulo, alunoId);
      })
      .catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  });
}

function cadastrarDisciplinaPlano(modulo) {
  const estado = planosEstado[modulo];
  if (!estado.aluno || !['pei', 'paee'].includes(modulo)) return;
  estado.disciplina = null;
  estado.registro = null;
  estado.novaDisciplina = true;
  estado.etapa = 'documento';
  document.getElementById(`plano-${modulo}-contexto`).textContent = `${estado.aluno.nome} · nova disciplina`;
  editarPlano(modulo, 0);
}

function selecionarDisciplinaPlano(modulo, disciplinaId) {
  const estado = planosEstado[modulo];
  const disciplina = estado.disciplinas.find(item => Number(item.id) === Number(disciplinaId));
  estado.disciplina = { id: Number(disciplinaId), nome: disciplina?.nome || '' };
  estado.registro = null; estado.novaDisciplina = false; estado.etapa = 'documento'; estado.token += 1; const token = estado.token; const alvo = document.getElementById(`plano-${modulo}-conteudo`);
  fetch(`controllers/recurso_planos.php?action=historico&modulo=${modulo}&aluno_id=${estado.aluno.id}&disciplina_id=${disciplinaId}`, { cache: 'no-store' }).then(r=>r.json()).then(data => {
    if (estado.token !== token) return;
    if (!data.success) throw new Error(data.message);
    const historico = data.registros || [];
    const recente = historico[0];
    estado.registro = recente || null;
    document.getElementById(`plano-${modulo}-contexto`).textContent = `${estado.aluno.nome} · ${recente?.disciplina_nome || 'Disciplina selecionada'}`;
    document.getElementById('plan-document-modal-title').textContent = `${modulo.toUpperCase()} · ${estado.aluno.nome}`;
    const conteudoModal = document.getElementById('plan-document-modal-content');
    if (!recente && window.usuarioTipo !== 'apoio') editarPlano(modulo, 0);
    else if (modulo === 'paee' && recente && !recente.data_elaboracao && window.usuarioTipo !== 'apoio') editarPlano(modulo, Number(recente.id));
    else {
      conteudoModal.innerHTML = recente
        ? renderDocumentoPlano(modulo, recente, historico)
        : '<div class="empty" style="padding:24px 0"><i class="bi bi-file-earmark-text"></i><span>Este documento ainda não foi cadastrado.</span></div>';
      openM('plan-document-modal');
    }
  }).catch(error => {
    const destino = document.getElementById('plan-document-modal-content');
    destino.innerHTML = `<div class="empty" style="padding:30px 0"><i class="bi bi-exclamation-circle"></i><span>${escaparPlano(error.message)}</span></div>`;
    document.getElementById('plan-document-modal-title').textContent = `${modulo.toUpperCase()} · ${estado.aluno.nome}`;
    openM('plan-document-modal');
  });
}

function renderDocumentoPlano(modulo, registro, historico) {
  const apoio = window.usuarioTipo === 'apoio'; const prefixo = modulo === 'pei' ? 'pei' : 'paee';
  const rascunhoPaee = modulo === 'paee' && registro && !registro.data_elaboracao;
  const campos = modulo === 'pei'
    ? [['data_elaboracao','Data de elaboração'],['responsavel_preenchimento','Responsável pelo preenchimento'],['objetivos_pedagogicos','Objetivos pedagógicos'],['habilidades_desenvolver','Habilidades a desenvolver'],['estrategias_ensino','Estratégias de ensino'],['recursos_acessibilidade','Recursos de acessibilidade'],['adaptacoes_curriculares','Adaptações curriculares'],['criterios_avaliacao','Critérios de avaliação'],['observacoes','Observações']]
    : [['nome_documento','Nome do documento'],['data_elaboracao','Data de elaboração'],['responsavel_preenchimento','Responsável pelo preenchimento'],['objetivos_pedagogicos','Objetivos pedagógicos'],['habilidades_desenvolver','Habilidades a desenvolver'],['estrategias_ensino','Estratégias de ensino'],['recursos_acessibilidade','Recursos de acessibilidade'],['adaptacoes_curriculares','Adaptações curriculares'],['criterios_avaliacao','Critérios de avaliação'],['observacoes','Observações']];
  const form = rascunhoPaee
    ? '<div class="empty" style="padding:20px 0"><i class="bi bi-file-earmark-text"></i><span>Este documento PAEE ainda não foi preenchido.</span></div>'
    : registro
      ? campos.map(([campo, label]) => `<div style="margin-bottom:12px"><label class="lbl">${label}</label><div class="inp" style="min-height:42px;white-space:pre-wrap">${escaparPlano(registro[campo] || '—')}</div></div>`).join('')
      : '<div class="empty" style="padding:20px 0"><i class="bi bi-file-earmark-text"></i><span>Este plano ainda não foi cadastrado.</span></div>';
  const historicoHtml = modulo === 'pei' && historico.length > 1 ? `<div style="margin-top:18px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">Documentos anteriores</div>${historico.slice(1).map(item => `<button type="button" class="btn-g" style="margin:0 6px 6px 0" onclick="abrirHistoricoPlano('${modulo}',${Number(item.id)})">${escaparPlano(formatDateBR(item.data_elaboracao || item.data_atendimento))} #${Number(item.id)}</button>`).join('')}</div>` : '';
  const estado = planosEstado[modulo];
  const contexto = modulo === 'paee'
    ? 'Documento PAEE'
    : escaparPlano(registro?.disciplina_nome || 'Disciplina selecionada');
  const acao = rascunhoPaee ? 'Preencher documento' : registro ? 'Editar' : 'Criar documento';
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:16px;flex-wrap:wrap"><div><div style="font-size:14px;font-weight:700">${prefixo === 'pei' ? 'PEI' : escaparPlano(registro?.nome_documento || 'PAEE')} · ${escaparPlano(estado.aluno.nome)}</div><div style="font-size:11px;color:var(--text-muted)">${contexto}</div></div>${!apoio ? `<button type="button" class="btn-p" onclick="editarPlano('${modulo}',${registro ? Number(registro.id) : 0})"><i class="bi bi-pencil"></i> ${acao}</button>` : ''}</div>${form}${historicoHtml}`;
}

function editarPlano(modulo, id) {
  const estado = planosEstado[modulo]; const registro = id ? estado.registro : null;
  const campos = modulo === 'pei'
    ? [['data_elaboracao','Data de elaboração','date'],['responsavel_preenchimento','Responsável pelo preenchimento','text'],['objetivos_pedagogicos','Objetivos pedagógicos','textarea'],['habilidades_desenvolver','Habilidades a desenvolver','textarea'],['estrategias_ensino','Estratégias de ensino','textarea'],['recursos_acessibilidade','Recursos de acessibilidade','textarea'],['adaptacoes_curriculares','Adaptações curriculares','textarea'],['criterios_avaliacao','Critérios de avaliação','textarea'],['observacoes','Observações','textarea']]
    : [['nome_documento','Nome do documento','text'],['data_elaboracao','Data de elaboração','date'],['responsavel_preenchimento','Responsável pelo preenchimento','text'],['objetivos_pedagogicos','Objetivos pedagógicos','textarea'],['habilidades_desenvolver','Habilidades a desenvolver','textarea'],['estrategias_ensino','Estratégias de ensino','textarea'],['recursos_acessibilidade','Recursos de acessibilidade','textarea'],['adaptacoes_curriculares','Adaptações curriculares','textarea'],['criterios_avaliacao','Critérios de avaliação','textarea'],['observacoes','Observações','textarea']];
  if (estado.novaDisciplina) campos.unshift(['nome_disciplina',modulo === 'pei' ? 'Nome da disciplina' : 'Nome do documento','text']);
  const camposHtml = campos.map(([campo, label, tipo]) => {
    if (campo === 'data_elaboracao') {
      const data = registro?.data_elaboracao || window.pcdDataHoje;
      return `<div style="margin-bottom:12px"><label class="lbl">${label}</label><div class="inp" aria-readonly="true" style="min-height:42px;display:flex;align-items:center">${escaparPlano(formatDateBR(data))}</div></div>`;
    }
    if (modulo === 'paee' && campo === 'nome_documento') {
      if (estado.novaDisciplina) return '';
      const materia = estado.disciplina?.nome || registro?.disciplina_nome || registro?.nome_documento || 'Nome do documento';
      return `<div style="margin-bottom:12px"><label class="lbl">Nome do documento</label><div class="inp" aria-readonly="true" style="min-height:42px;display:flex;align-items:center">${escaparPlano(materia)}</div></div>`;
    }
    if (campo === 'responsavel_preenchimento') {
      const responsavel = window.usuarioNome || registro?.[campo] || '';
      return `<div style="margin-bottom:12px"><label class="lbl">${label}</label><div class="inp" aria-readonly="true" style="min-height:42px;display:flex;align-items:center">${escaparPlano(responsavel || '—')}</div><input type="hidden" class="plano-campo" data-campo="${campo}" value="${escaparPlano(responsavel)}"></div>`;
    }
    const valor = registro?.[campo] || '';
    return `<div style="margin-bottom:12px"><label class="lbl">${label}</label>${tipo === 'textarea' ? `<textarea class="inp plano-campo" data-campo="${campo}" rows="3">${escaparPlano(valor)}</textarea>` : `<input class="inp plano-campo" data-campo="${campo}" type="${tipo}" value="${escaparPlano(valor)}">`}</div>`;
  }).join('');
  const conteudo = `<div class="plan-document-modal__form"><div style="font-size:14px;font-weight:700;margin-bottom:14px">${registro ? 'Editar documento' : 'Novo documento'} · ${escaparPlano(estado.aluno.nome)}</div>${camposHtml}<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button type="button" class="btn-g" onclick="closeM('plan-document-modal')">Cancelar</button><button type="button" class="btn-p" onclick="salvarPlanoModulo('${modulo}',${id})"><i class="bi bi-save2"></i> Salvar</button></div></div>`;
  document.getElementById('plan-document-modal-title').textContent = `${modulo.toUpperCase()} · ${estado.aluno.nome}`;
  document.getElementById('plan-document-modal-content').innerHTML = conteudo;
  openM('plan-document-modal');
  const primeiroCampo = estado.novaDisciplina ? 'nome_disciplina' : 'objetivos_pedagogicos';
  setTimeout(() => document.querySelector(`#plan-document-modal-content [data-campo="${primeiroCampo}"]`)?.focus(), 50);
}

function salvarPlanoModulo(modulo, id) {
  const estado = planosEstado[modulo]; const payload = { action:'salvar', modulo, id, aluno_id:estado.aluno.id, disciplina_id:estado.disciplina?.id || 0 };
  const nomeDisciplina = document.querySelector('#plan-document-modal-content [data-campo="nome_disciplina"]')?.value.trim();
  const responsavel = document.querySelector('#plan-document-modal-content [data-campo="responsavel_preenchimento"]')?.value.trim();
  if (estado.novaDisciplina && (!nomeDisciplina || nomeDisciplina.length > 150)) {
    return toast(`Informe um nome válido para ${modulo === 'pei' ? 'a disciplina' : 'o documento'}.`, 'bi-exclamation-triangle', 'amber');
  }
  if (!responsavel) {
    return toast('Informe o responsável pelo preenchimento.', 'bi-exclamation-triangle', 'amber');
  }
  const formulario = '#plan-document-modal-content';
  document.querySelectorAll(`${formulario} .plano-campo`).forEach(campo => { payload[campo.dataset.campo] = campo.value; });
  fetch('controllers/recurso_planos.php', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) }).then(r=>r.json()).then(data => {
    if (!data.success) throw new Error(data.message);
    toast(data.message, 'bi-check-circle', 'success');
    estado.novaDisciplina = false;
    closeM('plan-document-modal');
    selecionarAlunoPlano(modulo, estado.aluno.id);
  }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
}

function abrirHistoricoPlano(modulo, id) {
  fetch(`controllers/recurso_planos.php?action=abrir&modulo=${modulo}&id=${Number(id)}`).then(r=>r.json()).then(data => {
    if (!data.success) throw new Error(data.message);
    const estado = planosEstado[modulo];
    estado.aluno = { id: Number(data.registro.aluno_id), nome: data.registro.aluno_nome };
    estado.disciplina = data.registro.disciplina_id ? { id: Number(data.registro.disciplina_id), nome: data.registro.disciplina_nome } : null;
    estado.registro = data.registro;
    estado.novaDisciplina = false;
    estado.etapa = 'documento';
    document.getElementById(`plano-${modulo}-contexto`).textContent = modulo === 'paee' ? `${estado.aluno.nome} · documento PAEE` : `${estado.aluno.nome} · ${data.registro.disciplina_nome || 'Disciplina selecionada'}`;
    document.getElementById('plan-document-modal-title').textContent = `${modulo.toUpperCase()} · ${estado.aluno.nome}`;
    document.getElementById('plan-document-modal-content').innerHTML = renderDocumentoPlano(modulo, data.registro, [data.registro]);
    openM('plan-document-modal');
  }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
}

function planoVoltar(modulo) {
  const estado = planosEstado[modulo];
  if (estado.etapa === 'documento') {
    if (modulo === 'paee') { selecionarAlunoPlano(modulo, estado.aluno.id); return; }
    selecionarAlunoPlano(modulo, estado.aluno.id);
    return;
  }
  abrirModuloPlano(modulo);
}

  // ===== DELETE =====
  function openDelModal() {
    if (!curSid) return;
    const s = students.find(x=>x.id===curSid);
    document.getElementById('del-nm').textContent = s?.nome || 'este aluno';
    openM('del-modal');
  }
  function confirmDel() {

  fetch('controllers/excluir_aluno.php', {

    method: 'POST',

    headers: {
      'Content-Type': 'application/json'
    },

    body: JSON.stringify({
      id: curSid
    })

  })

  .then(response => response.json())

  .then(data => {

    if (data.success) {

      closeM('del-modal');

      toast(
        'Aluno removido',
        'bi-trash3',
        'danger'
      );

      carregarAlunos();

      go('perfis');

    } else {

      toast(
        'Erro ao remover aluno',
        'bi-x-circle',
        'danger'
      );

    }

  })

  .catch(error => {

    console.error(error);

    toast(
      'Erro de conexão',
      'bi-x-circle',
      'danger'
    );

  });

}

  // ===== CADASTRAR =====
  function mCPF(inp) {
    let v = inp.value.replace(/\D/g,'').slice(0,11);
    v = v.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
    inp.value = v;
  }
  function clearF() {
    ['f-nome','f-mat','f-cpf','f-curso'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
    limparDiagnosticosSelecionados();
    document.getElementById('f-nasc').value='';
    ['f-sexo','f-turma','f-apoio'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
  }

  function toggleDiagnosticoMenu() {
    const seletor = document.getElementById('diag-multiselect');
    if (!seletor) return;
    const aberto = seletor.classList.toggle('open');
    seletor.querySelector('.multi-select-toggle')?.setAttribute('aria-expanded', String(aberto));
  }

  function renderDiagnosticosSelecionados() {
    const select = document.getElementById('f-diag');
    const valores = document.getElementById('diag-selected-values');
    const menu = document.getElementById('diag-options');
    if (!select || !valores || !menu) return;

    const selecionados = Array.from(select.selectedOptions).map(option => option.value);
    valores.innerHTML = selecionados.length
      ? selecionados.map(nome => `<span class="tag ${tagC(nome)}" style="${estiloCondicao(nome)}" data-value="${escaparUsuario(nome)}" onclick="event.stopPropagation();removerDiagnostico(this.dataset.value)" title="Remover ${escaparUsuario(nome)}">${escaparUsuario(nome)} <i class="bi bi-x"></i></span>`).join('')
      : '<span class="multi-select-placeholder">Selecione uma condição geral</span>';

    menu.querySelectorAll('.multi-select-option').forEach(opcao => {
      const input = opcao.querySelector('input');
      const marcado = selecionados.includes(input.value);
      input.checked = marcado;
      opcao.classList.toggle('selected', marcado);
    });
  }

  function renderOpcoesDiagnostico(opcoes, selecionados = []) {
    const select = document.getElementById('f-diag');
    const menu = document.getElementById('diag-options');
    if (!select || !menu) return;

    select.innerHTML = opcoes.map(item => `<option value="${escaparUsuario(item.sigla || item.nome)}"${selecionados.includes(item.sigla || item.nome) ? ' selected' : ''}>${escaparUsuario(item.nome)} (${escaparUsuario(item.sigla || item.nome)})</option>`).join('');
    menu.innerHTML = opcoes.map(item => { const valor = item.sigla || item.nome; return `<label class="multi-select-option${selecionados.includes(valor) ? ' selected' : ''}" role="option"><input type="checkbox" value="${escaparUsuario(valor)}"${selecionados.includes(valor) ? ' checked' : ''} onchange="selecionarDiagnostico(this)"><span class="tag ${tagC(valor)}" style="${estiloCondicao(valor)}">${escaparUsuario(item.nome)} (${escaparUsuario(valor)})</span></label>`; }).join('');
    renderDiagnosticosSelecionados();
  }

  function selecionarDiagnostico(input) {
    const select = document.getElementById('f-diag');
    const option = Array.from(select?.options || []).find(item => item.value === input.value);
    if (option) option.selected = input.checked;
    renderDiagnosticosSelecionados();
  }

  function removerDiagnostico(nome) {
    const select = document.getElementById('f-diag');
    const option = Array.from(select?.options || []).find(item => item.value === nome);
    if (option) option.selected = false;
    renderDiagnosticosSelecionados();
  }

  function limparDiagnosticosSelecionados() {
    const select = document.getElementById('f-diag');
    if (select) Array.from(select.options).forEach(option => { option.selected = false; });
    renderDiagnosticosSelecionados();
  }

  function abrirModalCadastro() {
    carregarOpcoesAluno();
    openM('modal-cadastrar');
    setTimeout(() => document.getElementById('f-nome')?.focus(), 50);
  }

  function fecharModalCadastro() {
    closeM('modal-cadastrar');
  }

  function carregarOpcoesAluno() {
    const apoio = document.getElementById('f-apoio');
    const cursoSelect = document.getElementById('f-curso');
    const diagnosticoSelect = document.getElementById('f-diag');
    if (!apoio) return;
    return fetch('controllers/listar_opcoes_alunos.php')
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar as opções.');

        const cursos = data.cursos || [];
        const diagnosticos = data.diagnosticos || [];

        if (cursoSelect) {
          const cursoAtual = cursoSelect.value;
          cursoSelect.innerHTML = '<option value="">Selecione um curso</option>' + cursos.map(item => `<option value="${escaparUsuario(item.nome)}" ${cursoAtual === item.nome ? 'selected' : ''}>${escaparUsuario(item.nome)}</option>`).join('');
        }

        if (diagnosticoSelect) {
          const diagnosticosAtuais = Array.from(diagnosticoSelect.selectedOptions).map(option => option.value);
          renderOpcoesDiagnostico(diagnosticos, diagnosticosAtuais);
        }

        apoio.innerHTML = '<option value="">Sem apoio definido</option>' + (data.apoios || []).map(item => `<option value="${item.id}">${escaparUsuario(item.nome)}</option>`).join('');
      })
      .catch(error => { apoio.innerHTML = '<option value="">Sem apoio definido</option>'; if (cursoSelect) cursoSelect.innerHTML = '<option value="">Selecione um curso</option>'; if (diagnosticoSelect) { diagnosticoSelect.innerHTML = ''; renderOpcoesDiagnostico([], []); } toast(error.message, 'bi-x-circle', 'danger'); });
  }

  function excluirOpcaoAluno(tipo, id) {
    if (!id) return;

    const nomeExibicao = tipo === 'curso' ? 'curso' : 'condição geral';
    openConfirm(`Deseja realmente excluir este ${nomeExibicao}?`, function() {
      fetch('controllers/listar_opcoes_alunos.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, acao: 'excluir', id })
      })
        .then(response => response.json())
        .then(data => {
          if (!data.success) throw new Error(data.message || 'Não foi possível excluir a opção.');
          toast(`${nomeExibicao.charAt(0).toUpperCase() + nomeExibicao.slice(1)} removido com sucesso!`, 'bi-trash3', 'danger');
          renderListaOpcoesAluno(tipo);
          carregarOpcoesAluno();
        })
        .catch(error => {
          console.error(error);
          toast(error.message || 'Erro ao excluir opção.', 'bi-x-circle', 'danger');
        });
    });
  }

  function renderListaOpcoesAluno(tipo) {
    const lista = document.getElementById('modal-opcao-lista');
    const subtitulo = document.getElementById('modal-opcao-subtitulo');
    if (!lista || !subtitulo) return;

    const chave = tipo === 'curso' ? 'cursos' : tipo === 'diagnostico' ? 'diagnosticos' : '';
    if (!chave) {
      lista.innerHTML = '';
      subtitulo.textContent = 'Opções cadastradas';
      return;
    }

    fetch('controllers/listar_opcoes_alunos.php')
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar as opções.');

        const itens = data[chave] || [];
        subtitulo.textContent = tipo === 'curso' ? 'Cursos cadastrados' : 'Condições gerais cadastradas';

        if (!itens.length) {
          lista.innerHTML = '<div style="padding:12px 10px;border:1px dashed rgba(7,91,45,0.2);border-radius:10px;color:var(--text-muted);font-size:12px;background:rgba(255,255,255,0.02)">Nenhuma opção cadastrada ainda.</div>';
          return;
        }

        lista.innerHTML = itens.map(item => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid rgba(7,91,45,0.12);border-radius:10px;background:#f7faf6;box-shadow:0 1px 0 rgba(7,91,45,0.04);font-size:13px;color:#1f2a1f;">
            <span style="display:flex;align-items:center;gap:10px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;background:rgba(24,154,89,0.10);color:var(--c3);flex-shrink:0;">
                ${tipo === 'curso' ? '<i class="bi bi-book-half" style="font-size:12px"></i>' : '<i class="bi bi-file-medical" style="font-size:12px"></i>'}
              </span>
              <span style="overflow:hidden;text-overflow:ellipsis;">${escaparUsuario(item.nome)}${tipo === 'diagnostico' ? ` <small style="color:var(--text-muted);font-weight:700">(${escaparUsuario(item.sigla || item.nome)})</small>` : ''}</span>
              ${tipo === 'diagnostico' && item.descricao ? `<small style="display:block;color:var(--text-muted);font-weight:400;margin-top:3px;white-space:normal">${escaparUsuario(item.descricao)}</small>` : ''}
            </span>
            <button type="button" onclick="excluirOpcaoAluno('${tipo}', ${Number(item.id)})" style="border:1px solid rgba(198,40,40,0.18);background:rgba(198,40,40,0.08);color:#c62828;border-radius:8px;padding:7px 10px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s ease;" title="Excluir ${tipo === 'curso' ? 'curso' : 'condição geral'}" onmouseover="this.style.background='rgba(198,40,40,0.14)';this.style.transform='translateY(-1px)'" onmouseout="this.style.background='rgba(198,40,40,0.08)';this.style.transform='translateY(0)';">
              <i class="bi bi-trash3" style="font-size:13px"></i>
            </button>
          </div>
        `).join('');
      })
      .catch(error => {
        console.error(error);
        lista.innerHTML = '<div style="padding:12px 10px;border:1px dashed rgba(198,40,40,0.32);border-radius:10px;color:#c62828;font-size:12px;background:rgba(198,40,40,0.04)">Não foi possível carregar a lista.</div>';
      });
  }

  function abrirModalOpcaoAluno(tipo) {
    const modal = document.getElementById('modal-opcao-aluno');
    const titulo = document.getElementById('modal-opcao-titulo');
    const input = document.getElementById('modal-opcao-nome');
    const siglaInput = document.getElementById('modal-opcao-sigla');
    const siglaWrap = document.getElementById('modal-opcao-sigla-wrap');
    const descricaoInput = document.getElementById('modal-opcao-descricao');
    const descricaoWrap = document.getElementById('modal-opcao-descricao-wrap');
    if (!modal || !titulo || !input) return;

    const label = tipo === 'curso' ? 'Curso' : tipo === 'diagnostico' ? 'Condição geral' : 'Opção';
    modal.dataset.tipo = tipo;
    titulo.textContent = `Adicionar ${label}`;
    input.value = '';
    if (siglaInput) siglaInput.value = '';
    if (descricaoInput) descricaoInput.value = '';
    if (siglaWrap) siglaWrap.style.display = tipo === 'diagnostico' ? 'block' : 'none';
    if (descricaoWrap) descricaoWrap.style.display = tipo === 'diagnostico' ? 'block' : 'none';
    input.placeholder = `Digite o nome do ${label.toLowerCase()}`;
    renderListaOpcoesAluno(tipo);
    openM('modal-opcao-aluno');
    setTimeout(() => input.focus(), 50);
  }

  function fecharModalOpcaoAluno() {
    const modal = document.getElementById('modal-opcao-aluno');
    const input = document.getElementById('modal-opcao-nome');
    const siglaInput = document.getElementById('modal-opcao-sigla');
    const descricaoInput = document.getElementById('modal-opcao-descricao');
    if (modal) {
      closeM('modal-opcao-aluno');
      delete modal.dataset.tipo;
    }
    if (input) input.value = '';
    if (siglaInput) siglaInput.value = '';
    if (descricaoInput) descricaoInput.value = '';
  }

  function salvarOpcaoAluno() {
    const modal = document.getElementById('modal-opcao-aluno');
    const tipo = modal?.dataset.tipo || '';
    const input = document.getElementById('modal-opcao-nome');
    const siglaInput = document.getElementById('modal-opcao-sigla');
    const descricaoInput = document.getElementById('modal-opcao-descricao');
    const nome = (input?.value || '').trim();
    const sigla = (siglaInput?.value || '').trim().toUpperCase();
    const descricao = (descricaoInput?.value || '').trim();

    if (!tipo || !nome || (tipo === 'diagnostico' && (!sigla || !descricao))) {
      toast('Informe nome, sigla e descrição da condição geral.', 'bi-exclamation-triangle', 'amber');
      return;
    }

    fetch('controllers/listar_opcoes_alunos.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, nome, sigla, descricao })
    })
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível salvar a opção.');

        const nomeExibicao = tipo === 'curso' ? 'Curso' : 'Condição geral';
        toast(`${nomeExibicao} adicionado com sucesso!`, 'bi-check-circle', 'success');

        input.value = '';
        if (siglaInput) siglaInput.value = '';
        if (descricaoInput) descricaoInput.value = '';
        renderListaOpcoesAluno(tipo);
        carregarOpcoesAluno().then(() => {
          const campo = tipo === 'curso' ? document.getElementById('f-curso') : document.getElementById('f-diag');
          if (!campo) return;
          const valor = tipo === 'diagnostico' ? (data.sigla || sigla) : (data.nome || nome);
          if (tipo === 'curso') {
            campo.value = valor;
          } else {
            const opcao = Array.from(campo.options).find(item => item.value === valor);
            if (opcao) opcao.selected = true;
            renderDiagnosticosSelecionados();
          }
          campo.focus();
        });
      })
      .catch(error => {
        console.error(error);
        toast(error.message || 'Erro ao salvar opção.', 'bi-x-circle', 'danger');
      });
  }

  function addStudent() {

  const nome  = document.getElementById('f-nome').value.trim();
  const mat   = document.getElementById('f-mat').value.trim();
  const cpf   = document.getElementById('f-cpf').value.trim();
  const nasc  = document.getElementById('f-nasc').value;
  const sexo  = document.getElementById('f-sexo').value;
  const turma = document.getElementById('f-turma').value;
  const curso = document.getElementById('f-curso').value;
  const diag = Array.from(document.getElementById('f-diag').selectedOptions).map(option => option.value).filter(Boolean);
  const apoioId = document.getElementById('f-apoio').value;

  if (!nome || !mat || !cpf || !nasc || !sexo || !turma || !curso || !diag.length) {
toast(
    'Preencha todos os campos!',
    'bi-exclamation-triangle',
    'amber'
  );

  return;

}
  // enviar JSON simples (foto removida)
  fetch('controllers/salvar_aluno.php', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: nome, matricula: mat, cpf: cpf, data_nascimento: nasc, sexo: sexo, turma: turma, curso: curso, diagnostico: diag, id_apoio: apoioId || null })
  }).then(response => response.json()).then(data => handleAlunoSaveResponse(data, nome)).catch(error => { console.error(error); toast('Erro de conexão com o servidor','bi-x-circle','danger'); });

}

function handleAlunoSaveResponse(data, nome) {
  if (data.success) {
    carregarAlunos();
    clearF();
    fecharModalCadastro();
    toast(`"${nome}" cadastrado com sucesso!`,'bi-check-circle','success');
    addNotif(`Novo aluno: ${nome}`);
    setTimeout(() => go('perfis'), 1100);
  } else {
    toast(data.message || 'Erro ao salvar no banco','bi-x-circle','danger');
  }
}

  // ===== CALENDARIO =====
  const MNS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  function renderCal() {
    const y=calDate.getFullYear(), m=calDate.getMonth();
    document.getElementById('cal-title').textContent = `${MNS[m]} ${y}`;
    const fd = new Date(y,m,1).getDay(), dim = new Date(y,m+1,0).getDate();
    const off = fd===0?6:fd-1;
    const today = new Date(); today.setHours(0,0,0,0);
    const todayString = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
    const grid = document.getElementById('cal-grid'); grid.innerHTML='';
    for(let i=0;i<off;i++){const c=document.createElement('div');c.className='cal-cell';c.style.background='rgba(0,0,0,0.1)';grid.appendChild(c);}
    for(let d=1;d<=dim;d++){
      const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isTd = new Date(ds+'T00:00').getTime()===today.getTime();
      const isFuture = ds > todayString;
      const evs = (events||[]).filter(e=>e.data_evento===ds || e.date===ds);
      const cell=document.createElement('div'); cell.className='cal-cell'+(isTd?' today-cell':'')+(isFuture?' cal-cell-future':'');
      if (!isFuture) cell.onclick=()=>quickEv(ds);
      const dn=document.createElement('div'); dn.className='cal-day'+(isTd?' today':''); dn.textContent=d; cell.appendChild(dn);
      evs.forEach(ev=>{
        const chip=document.createElement('span');chip.className='ev-chip';
        const label = (ev.horario||ev.time? (ev.horario||ev.time)+' ':'') + (ev.titulo||ev.title||'');
        chip.textContent = label;
        chip.onclick = e=>{ e.stopPropagation(); toast(label); };
        // pequeno botão de excluir dentro do chip
        const xb = document.createElement('button'); xb.textContent='✕'; xb.style.marginLeft='8px'; xb.style.background='transparent'; xb.style.border='none'; xb.style.color='rgba(255,255,255,0.5)'; xb.style.cursor='pointer'; xb.onclick = evv=>{ evv.stopPropagation(); openConfirm('Deseja realmente excluir este evento?', function(){ deleteEvento(ev.id); }); };
        chip.appendChild(xb);
        cell.appendChild(chip);
      });
      grid.appendChild(cell);
    }
  }
  function prevM(){calDate.setMonth(calDate.getMonth()-1);renderCal();}
  function nextM(){calDate.setMonth(calDate.getMonth()+1);renderCal();}
  function goToday(){calDate=new Date();renderCal();}
  function openEvModal(){document.getElementById('ev-dat').value=dataLocalHoje();openM('ev-modal');setTimeout(()=>document.getElementById('ev-tit').focus(),50);}
  function quickEv(ds){if(ds>dataLocalHoje()){toast('Não é possível selecionar uma data futura.','bi-exclamation-triangle','amber');return;}document.getElementById('ev-dat').value=ds;openM('ev-modal');setTimeout(()=>document.getElementById('ev-tit').focus(),50);}
  function dataLocalHoje(){const hoje=new Date();return `${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}-${String(hoje.getDate()).padStart(2,'0')}`;}
  function saveEv(){
    const t=document.getElementById('ev-tit').value.trim(),d=document.getElementById('ev-dat').value,h=document.getElementById('ev-hor').value,desc=document.getElementById('ev-desc').value.trim();
    if(!t||!d){toast('Título e data são obrigatórios!','bi-exclamation-triangle','amber');return;}
    if(d>document.getElementById('ev-dat').max){toast('Não é possível selecionar uma data futura.','bi-exclamation-triangle','amber');return;}
    fetch('controllers/salvar_evento.php', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ titulo:t, data_evento:d, horario:h || null, descricao: desc }) })
      .then(r=>r.json()).then(res=>{
        if(res.success){ closeM('ev-modal'); loadEventos(); toast('Evento criado!'); addNotif(`Evento: ${t}`); ['ev-tit','ev-hor','ev-desc'].forEach(id=>{const e=document.getElementById(id); if(e) e.value='';}); }
        else toast(res.message||'Erro ao salvar evento','bi-x-circle','danger');
      }).catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
  }

  function loadEventos(){
    fetch('controllers/listar_eventos.php')
      .then(r=>r.json())
      .then(data=>{
        events = Array.isArray(data)?data:[];
        // atualizar views
        renderCal();
        refreshDash();
      })
      .catch(()=>{
        events = [];
        renderCal();
        refreshDash();
      });
  }

  function deleteEvento(id){
    fetch('controllers/excluir_evento.php', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id}) })
      .then(r=>r.json()).then(res=>{ if(res.success){ toast('Evento removido','bi-trash3','danger'); loadEventos(); } else toast(res.message||'Erro ao remover evento','bi-x-circle','danger'); })
      .catch(()=>toast('Erro de conexão','bi-x-circle','danger'));
  }

  // ===== USUÁRIOS =====
  let usuariosGerenciados = [];

  function escaparUsuario(valor) {
    return String(valor ?? '').replace(/[&<>'"]/g, caractere => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[caractere]));
  }

  function carregarUsuarios() {
    const tabela = document.getElementById('usuarios-tabela');
    if (!tabela) return;
    const pesquisa = document.getElementById('usuarios-busca')?.value || '';
    const ativo = document.getElementById('usuarios-status')?.value || '';
    const query = new URLSearchParams({ action: 'listar_usuarios', pesquisa, ativo });
    fetch(`controllers/usuario_controller.php?${query}`)
      .then(res => res.json())
      .then(data => {
        if (!data.sucesso) throw new Error(data.erro || 'Não foi possível carregar os usuários.');
        usuariosGerenciados = data.usuarios || [];
        renderizarUsuarios(usuariosGerenciados);
        renderizarSolicitacoes(data.solicitacoes || []);
      })
      .catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  }

  function renderizarUsuarios(lista) {
    const tabela = document.getElementById('usuarios-tabela');
    const vazio = document.getElementById('usuarios-vazio');
    const total = document.getElementById('usuarios-total');
    if (!tabela) return;
    total.textContent = `(${lista.length})`;
    vazio.style.display = lista.length ? 'none' : 'flex';
    tabela.innerHTML = lista.map(usuario => {
      const ativo = Number(usuario.ativo) === 1;
      const podeAlterar = true;
      return `<tr class="trow">
        <td style="padding:12px 20px"><div style="display:flex;align-items:center;gap:9px"><div class="av" style="width:32px;height:32px;font-size:12px">${escaparUsuario(usuario.nome).charAt(0).toUpperCase()}</div><span style="font-weight:600;font-size:13px">${escaparUsuario(usuario.nome)}</span></div></td>
        <td style="padding:12px 20px;font-size:12px">${escaparUsuario(formatarCpfUsuario(usuario.cpf))}</td>
        <td style="padding:12px 20px;font-size:12px">${escaparUsuario(formatarTelefoneUsuario(usuario.telefone))}</td>
        <td style="padding:12px 20px;font-size:12px">${escaparUsuario(usuario.email)}</td>
        <td style="padding:12px 20px;font-size:12px;color:var(--c2);font-weight:600">${escaparUsuario(rotuloTipoUsuario(usuario.tipo))}</td>
        <td style="padding:12px 20px"><span class="tag ${ativo ? 't-tdah' : 't-out'}">${ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td style="padding:12px 20px;text-align:right;white-space:nowrap">${podeAlterar ? `<button class="btn-g" style="padding:6px 8px" title="Editar" onclick="abrirEditorUsuario(${usuario.id})"><i class="bi bi-pencil"></i></button><button class="btn-g" style="padding:6px 8px" title="Ativar ou desativar" onclick="alternarUsuario(${usuario.id},${ativo ? 0 : 1})"><i class="bi bi-power"></i></button><button class="btn-g" style="padding:6px 8px;color:#c62828" title="Excluir" onclick="excluirUsuario(${usuario.id})"><i class="bi bi-trash3"></i></button>` : '<span style="font-size:11px;color:var(--text-muted)">Conta atual</span>'}</td>
      </tr>`;
    }).join('');
  }

  function rotuloTipoUsuario(tipo) {
    return {master:'Master', aee:'AEE', apoio:'Apoio', responsavel:'Responsável'}[tipo] || tipo;
  }

  function formatarCpfUsuario(valor) {
    const digits = String(valor || '').replace(/\D/g, '');
    return digits.length === 11 ? digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (valor || '—');
  }

  function formatarTelefoneUsuario(valor) {
    const digits = String(valor || '').replace(/\D/g, '');
    if (digits.length === 11) return digits.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    if (digits.length === 10) return digits.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    return valor || '—';
  }

  function renderizarSolicitacoes(lista) {
    const tabela = document.getElementById('usuarios-solicitacoes');
    const vazio = document.getElementById('usuarios-solicitacoes-vazio');
    const contador = document.getElementById('usuarios-pendentes');
    if (!tabela) return;
    contador.textContent = `${lista.length} pendente(s)`;
    vazio.style.display = lista.length ? 'none' : 'flex';
    tabela.innerHTML = lista.map(usuario => `<tr class="trow"><td style="padding:10px;font-size:12px;font-weight:600">${escaparUsuario(usuario.nome)}</td><td style="padding:10px;font-size:12px">${escaparUsuario(formatarCpfUsuario(usuario.cpf))}</td><td style="padding:10px;font-size:12px">${escaparUsuario(formatarTelefoneUsuario(usuario.telefone))}</td><td style="padding:10px;font-size:12px">${escaparUsuario(usuario.email)}</td><td style="padding:10px;font-size:12px;color:var(--c2);font-weight:600">${escaparUsuario(rotuloTipoUsuario(usuario.tipo))}</td><td style="padding:10px;text-align:right;white-space:nowrap"><button class="btn-p" style="padding:6px 9px;font-size:11px" onclick="decidirUsuario(${usuario.id},'aprovar')"><i class="bi bi-check"></i></button> <button class="btn-g" style="padding:6px 9px;font-size:11px;color:#c62828" onclick="decidirUsuario(${usuario.id},'recusar')"><i class="bi bi-x"></i></button></td></tr>`).join('');
  }

  function abrirEditorUsuario(id = 0) {
    document.getElementById('usuario-editor').classList.add('open');
    document.getElementById('usuario-editor-titulo').textContent = id ? 'Editar Usuário' : 'Novo Usuário';
    document.getElementById('usuario-id').value = id || '';
    document.getElementById('usuario-senha').value = '';
    document.getElementById('usuario-senha-ajuda').textContent = id ? '(opcional)' : '*';
    const usuario = usuariosGerenciados.find(item => Number(item.id) === Number(id));
    document.getElementById('usuario-nome').value = usuario?.nome || '';
    document.getElementById('usuario-email').value = usuario?.email || '';
    document.getElementById('usuario-tipo').value = usuario?.tipo || 'responsavel';
  }

  function fecharEditorUsuario() { document.getElementById('usuario-editor')?.classList.remove('open'); }

  function atualizarAvataresPerfil(foto) {
    const inicial = (document.getElementById('perfil-nome')?.textContent || 'U').trim().charAt(0).toUpperCase();
    ['sidebar-avatar', 'perfil-avatar'].forEach(id => {
      const avatar = document.getElementById(id);
      if (!avatar) return;
      avatar.innerHTML = foto ? `<img src="${escaparUsuario(foto)}?v=${Date.now()}" alt="Foto de perfil" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : inicial;
    });
    const remover = document.getElementById('btn-remover-foto');
    if (remover) remover.disabled = !foto;
  }

  function abrirSeletorFoto() { document.getElementById('input-foto-perfil')?.click(); }

  document.getElementById('input-foto-perfil')?.addEventListener('change', event => {
    const arquivo = event.target.files?.[0];
    if (!arquivo) return;
    const dados = new FormData();
    dados.append('foto', arquivo);
    fetch('controllers/usuario_controller.php?action=upload_foto', {method:'POST', body:dados})
      .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); atualizarAvataresPerfil(data.foto); toast('Foto atualizada com sucesso!'); event.target.value = ''; }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  });

  function abrirModalRemoverFoto() {
    if (document.getElementById('btn-remover-foto')?.disabled) return;
    openM('modal-remover-foto');
  }

  function fecharModalRemoverFoto() { closeM('modal-remover-foto'); }

  function removerFotoPerfil() {
    fetch('controllers/usuario_controller.php?action=remover_foto', {method:'POST'})
      .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); fecharModalRemoverFoto(); atualizarAvataresPerfil(''); toast('Foto removida com sucesso!', 'bi-trash3', 'danger'); }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  }

  function salvarUsuario() {
    const id = Number(document.getElementById('usuario-id').value || 0);
    const dados = { id, nome: document.getElementById('usuario-nome').value.trim(), email: document.getElementById('usuario-email').value.trim(), tipo: document.getElementById('usuario-tipo').value, senha: document.getElementById('usuario-senha').value };
    const action = id ? 'atualizar_usuario' : 'cadastrar_usuario';
    fetch(`controllers/usuario_controller.php?action=${action}`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(dados)})
      .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); fecharEditorUsuario(); toast(data.message || 'Operação realizada!'); carregarUsuarios(); }).catch(error => toast(error.message || 'Erro ao salvar usuário.', 'bi-x-circle', 'danger'));
  }

  function decidirUsuario(id, decisao) {
    fetch('controllers/usuario_controller.php?action=decidir_usuario', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, decisao})})
      .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); toast(data.message || 'Solicitação atualizada!'); carregarUsuarios(); }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  }

  function alternarUsuario(id, ativo) {
    openConfirm(`${ativo ? 'Ativar' : 'Desativar'} este usuário?`, function() {
      fetch('controllers/usuario_controller.php?action=alternar_usuario', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, ativo})})
        .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); toast('Status atualizado!'); carregarUsuarios(); }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
    });
  }

  function excluirUsuario(id) {
    openConfirm('Excluir este usuário? Esta ação não pode ser desfeita.', function() {
      fetch('controllers/usuario_controller.php?action=excluir_usuario', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id})})
        .then(res => res.json()).then(data => { if (!data.sucesso) throw new Error(data.erro); toast('Usuário excluído!', 'bi-trash3', 'danger'); carregarUsuarios(); }).catch(error => toast(error.message, 'bi-x-circle', 'danger'));
    });
  }

  // ===== QUESITOS DE AVALIAÇÃO =====
  let condicoesQuesitos = [];
  let quesitosGerenciados = [];

  function carregarQuesitos() {
    const tabela = document.getElementById('quesitos-tabela');
    if (!tabela) return;
    fetch('controllers/quesitos_avaliacao.php')
      .then(res => res.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar os quesitos.');
        quesitosGerenciados = data.quesitos || [];
        renderizarQuesitos(quesitosGerenciados);
      })
      .catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  }

  function renderizarQuesitos(lista) {
    const tabela = document.getElementById('quesitos-tabela');
    const vazio = document.getElementById('quesitos-vazio');
    const total = document.getElementById('quesitos-total');
    if (!tabela) return;
    total.textContent = `(${lista.length})`;
    vazio.style.display = lista.length ? 'none' : 'flex';
    tabela.innerHTML = lista.map(quesito => {
      const ativo = Number(quesito.ativo) === 1;
      return `<tr class="trow" style="opacity:${ativo ? '1' : '.58'}">
        <td style="padding:12px 20px"><div style="font-weight:600;font-size:13px">${escaparUsuario(quesito.titulo)}</div><div style="font-size:11px;color:var(--text-muted);margin-top:4px;max-width:500px">${escaparUsuario(quesito.descricao)}</div></td>
        <td style="padding:12px 20px"><span class="tag ${ativo ? 't-tdah' : 't-out'}">${ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td style="padding:12px 20px;text-align:right;white-space:nowrap"><button class="btn-g" style="padding:6px 8px" title="Editar" onclick="abrirQuesitoEditor(${Number(quesito.id)})"><i class="bi bi-pencil"></i></button><button class="btn-g" style="padding:6px 8px" title="Ativar ou desativar" onclick="alternarQuesito(${Number(quesito.id)},${ativo ? 0 : 1})"><i class="bi bi-power"></i></button><button class="btn-g" style="padding:6px 8px;color:#c62828" title="Excluir" onclick="excluirQuesito(${Number(quesito.id)})"><i class="bi bi-trash3"></i></button></td>
      </tr>`;
    }).join('');
  }

  function abrirQuesitoEditor(id = 0) {
    const quesito = quesitosGerenciados.find(item => Number(item.id) === Number(id));
    document.getElementById('quesito-editor-titulo').textContent = id ? 'Editar quesito' : 'Novo quesito';
    document.getElementById('quesito-id').value = id || '';
    document.getElementById('quesito-titulo').value = quesito?.titulo || '';
    document.getElementById('quesito-descricao').value = quesito?.descricao || '';
    openM('quesito-editor');
  }

  function fecharQuesitoEditor() { closeM('quesito-editor'); }

  function salvarQuesito() {
    const id = Number(document.getElementById('quesito-id').value || 0);
    const dados = { titulo: document.getElementById('quesito-titulo').value.trim(), descricao: document.getElementById('quesito-descricao').value.trim() };
    const method = id ? 'PUT' : 'POST';
    const url = id ? `controllers/quesitos_avaliacao.php?id=${id}` : 'controllers/quesitos_avaliacao.php';
    fetch(url, { method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(dados) })
      .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); fecharQuesitoEditor(); toast(data.message || 'Quesito salvo com sucesso!'); carregarQuesitos(); }).catch(error => toast(error.message || 'Erro ao salvar quesito.', 'bi-x-circle', 'danger'));
  }

  function alternarQuesito(id, ativo) {
    openConfirm(`${ativo ? 'Ativar' : 'Inativar'} este quesito?`, function() {
      fetch(`controllers/quesitos_avaliacao.php?id=${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({acao:'status'}) })
        .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); toast('Status atualizado!'); carregarQuesitos(); }).catch(error => toast(error.message || 'Erro ao atualizar quesito.', 'bi-x-circle', 'danger'));
    });
  }

  function excluirQuesito(id) {
    openConfirm('Excluir este quesito? Ele será inativado e permanecerá no histórico.', function() {
      fetch(`controllers/quesitos_avaliacao.php?id=${id}`, { method:'DELETE' })
        .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); toast('Quesito excluído.', 'bi-trash3', 'danger'); carregarQuesitos(); }).catch(error => toast(error.message || 'Erro ao excluir quesito.', 'bi-x-circle', 'danger'));
    });
  }

  // ===== CONDIÇÕES GERAIS =====
  let condicoesGerenciadas = [];

  function carregarCondicoes() {
    const tabela = document.getElementById('condicoes-tabela');
    if (!tabela) return;
    fetch('controllers/condicoes_gerais.php')
      .then(res => res.json())
      .then(data => {
        if (!data.success) throw new Error(data.message || 'Não foi possível carregar as condições gerais.');
        condicoesGerenciadas = data.condicoes || [];
        renderizarCondicoes(condicoesGerenciadas);
      })
      .catch(error => toast(error.message, 'bi-x-circle', 'danger'));
  }

  function renderizarCondicoes(lista) {
    const tabela = document.getElementById('condicoes-tabela');
    const vazio = document.getElementById('condicoes-vazio');
    const total = document.getElementById('condicoes-total');
    if (!tabela) return;
    total.textContent = `(${lista.length})`;
    vazio.style.display = lista.length ? 'none' : 'flex';
    tabela.innerHTML = lista.map(condicao => {
      const ativo = Number(condicao.ativo) === 1;
      return `<tr class="trow" style="opacity:${ativo ? '1' : '.58'}">
        <td style="padding:12px 20px"><div style="font-weight:600;font-size:13px">${escaparUsuario(condicao.nome)}</div><div style="font-size:11px;color:var(--text-muted);margin-top:4px;max-width:430px">${escaparUsuario(condicao.descricao || '')}</div></td>
        <td style="padding:12px 20px;font-size:12px;font-weight:700">${escaparUsuario(condicao.sigla || '')}</td>
        <td style="padding:12px 20px"><span class="tag ${ativo ? 't-tdah' : 't-out'}">${ativo ? 'Ativa' : 'Inativa'}</span></td>
        <td style="padding:12px 20px;text-align:right;white-space:nowrap"><button class="btn-g" style="padding:6px 8px" title="Editar" onclick="abrirCondicaoEditor(${Number(condicao.id)})"><i class="bi bi-pencil"></i></button><button class="btn-g" style="padding:6px 8px" title="Ativar ou desativar" onclick="alternarCondicao(${Number(condicao.id)},${ativo ? 0 : 1})"><i class="bi bi-power"></i></button><button class="btn-g" style="padding:6px 8px;color:#c62828" title="Excluir" onclick="excluirCondicao(${Number(condicao.id)})"><i class="bi bi-trash3"></i></button></td>
      </tr>`;
    }).join('');
  }

  function abrirCondicaoEditor(id = 0) {
    const condicao = condicoesGerenciadas.find(item => Number(item.id) === Number(id));
    document.getElementById('condicao-editor-titulo').textContent = id ? 'Editar condição geral' : 'Adicionar Condição geral';
    document.getElementById('condicao-id').value = id || '';
    document.getElementById('condicao-nome').value = condicao?.nome || '';
    document.getElementById('condicao-sigla').value = condicao?.sigla || '';
    document.getElementById('condicao-descricao').value = condicao?.descricao || '';
    openM('condicao-editor');
  }

  function fecharCondicaoEditor() { closeM('condicao-editor'); }

  function salvarCondicao() {
    const id = Number(document.getElementById('condicao-id').value || 0);
    const dados = { nome: document.getElementById('condicao-nome').value.trim(), sigla: document.getElementById('condicao-sigla').value.trim(), descricao: document.getElementById('condicao-descricao').value.trim() };
    const method = id ? 'PUT' : 'POST';
    const url = id ? `controllers/condicoes_gerais.php?id=${id}` : 'controllers/condicoes_gerais.php';
    fetch(url, { method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(dados) })
      .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); fecharCondicaoEditor(); toast(data.message || 'Condição geral salva com sucesso!'); carregarCondicoes(); }).catch(error => toast(error.message || 'Erro ao salvar condição geral.', 'bi-x-circle', 'danger'));
  }

  function alternarCondicao(id, ativo) {
    openConfirm(`${ativo ? 'Ativar' : 'Inativar'} esta condição geral?`, function() {
      fetch(`controllers/condicoes_gerais.php?id=${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({acao:'status'}) })
        .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); toast('Status atualizado!'); carregarCondicoes(); }).catch(error => toast(error.message || 'Erro ao atualizar condição geral.', 'bi-x-circle', 'danger'));
    });
  }

  function excluirCondicao(id) {
    openConfirm('Excluir esta condição geral definitivamente? Esta ação não poderá ser desfeita.', function() {
      fetch(`controllers/condicoes_gerais.php?id=${id}`, { method:'DELETE' })
        .then(res => res.json()).then(data => { if (!data.success) throw new Error(data.message); toast(data.message, 'bi-trash3', 'danger'); carregarCondicoes(); }).catch(error => toast(error.message || 'Erro ao excluir condição geral.', 'bi-x-circle', 'danger'));
    });
  }

  // ===== MODAL =====
  function openM(id){document.getElementById(id)?.classList.add('open');}
  function closeM(id){document.getElementById(id)?.classList.remove('open');}
  window.abrirModalQuesito = abrirModalQuesito;
  window.fecharModalQuesito = fecharModalQuesito;
  window.selecionarRespostaModal = selecionarRespostaModal;
  window.confirmarModalQuesito = confirmarModalQuesito;

  // ===== TOAST =====
  function toast(msg, ic='bi-check-circle-fill', type='ok') {
    const el=document.getElementById('toast-el'), icEl=document.getElementById('toast-ic'), txEl=document.getElementById('toast-tx');
    icEl.className=`bi ${ic}`;
    const col=type==='amber'?'var(--amber)':type==='danger'?'#f87171':'var(--c3)';
    icEl.style.color=col; el.style.borderLeftColor=col;
    txEl.textContent=msg; el.classList.add('show');
    clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),3200);
  }

  // ===== NOTIFICAÇOES =====
  function addNotif(msg) {
    notifCount++;
    const b=document.getElementById('notif-badge'); b.textContent=notifCount; b.style.display='flex';
    const li=document.getElementById('notif-list');
    const em=li.querySelector('.empty'); if(em) em.remove();
    const div=document.createElement('div');
    div.className='notif-item';
    const titulo=document.createElement('strong');
    titulo.className='notif-item-title';
    titulo.textContent='Atualização do sistema';
    const mensagem=document.createElement('div');
    mensagem.className='notif-item-message';
    mensagem.textContent=msg;
    const data=document.createElement('time');
    data.dateTime=new Date().toISOString();
    data.textContent=new Intl.DateTimeFormat('pt-BR', {
      year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false
    }).format(new Date());
    div.append(titulo, mensagem, data);
    li.prepend(div);
  }

  function toggleDD(forceOpen) {
    const dd=document.getElementById('notif-dd');
    const button=document.getElementById('bell-btn');
    const currentlyOpen=dd.style.display==='block';
    const open=typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen;
    if(open && button) {
      const desktopPanel=window.innerWidth >= 600;
      const width=desktopPanel
        ? Math.min(320, window.innerWidth - 280)
        : Math.min(320, window.innerWidth - 24);
      const left=desktopPanel ? 266 : Math.max(12, (window.innerWidth - width) / 2);
      dd.style.left=`${left}px`;
      dd.style.width=`${width}px`;
      dd.style.bottom='5.25rem';
      dd.style.maxHeight=desktopPanel
        ? `${Math.max(120, window.innerHeight - 112)}px`
        : `${Math.max(120, window.innerHeight - 32)}px`;
      dd.style.transform=desktopPanel ? 'none' : 'translateX(0)';
    }
    dd.style.display=open?'block':'none';
    button?.setAttribute('aria-expanded', String(open));
    if(open) {
      notifCount=0;
      document.getElementById('notif-badge').style.display='none';
    }
  }

  // ===== GLOBAL CLICKS =====
  function botaoSalvarVisivel(container) {
    if (!container) return null;
    return Array.from(container.querySelectorAll('button[onclick]')).find(button => {
      const acao = button.getAttribute('onclick') || '';
      const visivel = button.offsetParent !== null && getComputedStyle(button).display !== 'none';
      return visivel && /save|salvar|addStudent|handleLaudoUpload/i.test(acao);
    }) || null;
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || e.defaultPrevented) return;
    if (e.target.matches('textarea, [contenteditable="true"]')) return;

    const modal = e.target.closest('.modal-bg.open');
    const aba = e.target.closest('[id^="tc-"]');
    const sessao = e.target.closest('.page.active');
    const escopo = modal?.querySelector('.modal-box') || aba || sessao;
    const botao = botaoSalvarVisivel(escopo);
    if (!botao) return;

    e.preventDefault();
    botao.click();
  });

  document.addEventListener('click', e => {
    const dd=document.getElementById('notif-dd');
    const btn=document.getElementById('bell-btn');
    if(!dd.contains(e.target)&&!btn.contains(e.target)) toggleDD(false);
    const modal = e.target.closest('.modal-bg');
    if (modal && e.target === modal) modal.classList.remove('open');
    const seletor = document.getElementById('diag-multiselect');
    if (seletor && !seletor.contains(e.target)) {
      seletor.classList.remove('open');
      seletor.querySelector('.multi-select-toggle')?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', e => {
    if(e.key==='Escape'){
      document.querySelectorAll('.modal-bg.open').forEach(modal => modal.classList.remove('open'));
      toggleDD(false);
    }
  });

  // ===== INIT =====


carregarAlunos();
loadEventos();
go('dashboard', undefined, false);
if (navegacaoInicialSalva) {
  if (navegacaoInicialSalva.page === 'aluno') {
    if (navegacaoInicialSalva.sid == null) navegacaoInicialSalva = null;
  } else {
    const paginaSalva = document.getElementById('page-' + navegacaoInicialSalva.page);
    if (paginaSalva) {
      go(navegacaoInicialSalva.page, navegacaoInicialSalva.sid, false);
    } else {
      try {
        sessionStorage.removeItem(navegacaoStorageKey);
      } catch (error) {
        console.warn('Não foi possível limpar a última tela salva:', error);
      }
    }
    navegacaoInicialSalva = null;
  }
}