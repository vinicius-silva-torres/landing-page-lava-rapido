const palavrasServicos = ["Lavagem", "Aspiração", "Enxágue", "Secagem"];

function iniciarLinksWhatsapp() {
  const dadosModelo = document.getElementById('dados-modelo');
  const campoModelo = document.getElementById('modelo-veiculo');
  const seletorPorte = document.getElementById('porte-veiculo');
  const seletorProcedimentos = document.getElementById('procedimentos');
  const seletorTurno = document.getElementById('turno-atendimento');
  const botaoOrcamento = document.getElementById('botao-whatsapp');
  if (!seletorPorte || !seletorProcedimentos || !botaoOrcamento) return;

  const destinoOrcamento = new URL(botaoOrcamento.href);
  const mensagemOrcamento = destinoOrcamento.searchParams.get('text');
  const links = [...document.querySelectorAll('.link-whatsapp')];
  const procedimentos = new Set();

  function porteSelecionado() {
    return seletorPorte.querySelector('input:checked')?.value || '';
  }

  function atualizarLinks() {
    const modelo = campoModelo?.value.trim();
    const porte = porteSelecionado();
    const turno = seletorTurno?.querySelector('input:checked')?.value;
    const procedimentosMarcados = [...seletorProcedimentos.querySelectorAll('input:checked')];
    const servicos = new Set([...procedimentos, ...procedimentosMarcados.map(input => input.value)]);
    const dadosVeiculo = [];
    if (modelo) dadosVeiculo.push(`Modelo: ${modelo}.`);
    if (porte) dadosVeiculo.push(`Porte do veículo: ${porte}.`);
    const mensagem = [mensagemOrcamento, ...dadosVeiculo];
    if (servicos.size) mensagem.push(`Serviço(s): ${[...servicos].join(', ')}.`);
    if (turno) mensagem.push(`Turno de preferência: ${turno}.`);
    destinoOrcamento.searchParams.set('text', mensagem.join('\n'));
    botaoOrcamento.href = destinoOrcamento.href;

    links.forEach(link => {
      if (link === botaoOrcamento) return;
      const destino = new URL(link.href);
      const servico = link.dataset.servico;
      const mensagem = [`Olá! Gostaria de consultar o orçamento para *${servico}*.`, ...dadosVeiculo];
      if (turno) mensagem.push(`Turno de preferência: ${turno}.`);
      destino.searchParams.set('text', mensagem.join('\n'));
      link.href = destino.href;
    });
  }

  links.forEach(link => {
    link.addEventListener('click', () => {
      (window.dataLayer ||= []).push({
        event: 'whatsapp_click',
        servico: link.dataset.servico,
        origem: link.dataset.origem,
        porte_veiculo: porteSelecionado() || null
      });
    });
  });

  campoModelo?.addEventListener('input', atualizarLinks);
  seletorPorte.addEventListener('change', atualizarLinks);
  seletorProcedimentos.addEventListener('change', atualizarLinks);
  seletorTurno?.addEventListener('change', atualizarLinks);
  window.addEventListener('pageshow', atualizarLinks);
  if (dadosModelo) dadosModelo.hidden = false;
  seletorPorte.hidden = false;
  seletorProcedimentos.hidden = false;
  if (seletorTurno) seletorTurno.hidden = false;
  iniciarProcedimentos(seletorProcedimentos, procedimentos, atualizarLinks);
  atualizarLinks();
}

function iniciarProcedimentos(seletor, selecionados, atualizarLinks) {
  const esteira = seletor.querySelector('.esteira-procedimentos');
  const trilha = esteira?.querySelector('.trilha-procedimentos');
  const lista = trilha?.querySelector('.lista-procedimentos');
  if (!lista) return;

  const copia = lista.cloneNode(false);
  copia.setAttribute('aria-hidden', 'true');
  for (const botao of lista.children) {
    const chip = document.createElement('span');
    chip.className = botao.className;
    chip.dataset.procedimento = botao.dataset.procedimento;
    chip.textContent = botao.textContent;
    copia.append(chip);
  }
  trilha.append(copia);
  const chips = seletor.querySelectorAll('[data-procedimento]');
  let largura = 0;
  let posicao = 0;
  let quadro;
  let tempoAnterior;
  let gesto;

  function mover(posicaoNova) {
    if (!largura) return;
    posicao = ((posicaoNova % largura) + largura) % largura;
    trilha.style.transform = `translateX(${-posicao}px)`;
  }

  function medir() {
    largura = parseFloat(getComputedStyle(lista).width) || 0;
    mover(posicao);
  }

  function animar(tempo) {
    const intervalo = Math.min(tempo - (tempoAnterior ?? tempo), 40);
    tempoAnterior = tempo;
    mover(posicao + intervalo * .025);
    quadro = requestAnimationFrame(animar);
  }

  function sincronizarMovimento() {
    if (gesto || selecionados.size || lista.querySelector(':focus-visible')) {
      cancelAnimationFrame(quadro);
      quadro = undefined;
      tempoAnterior = undefined;
    } else if (quadro === undefined) {
      quadro = requestAnimationFrame(animar);
    }
  }

  function alternarProcedimento(chip) {
    const nome = chip.dataset.procedimento;
    if (!selecionados.delete(nome)) selecionados.add(nome);
    const ativo = selecionados.has(nome);
    for (const item of chips) {
      if (item.dataset.procedimento !== nome) continue;
      item.classList.toggle('ativo', ativo);
      if (item.matches('button')) item.setAttribute('aria-pressed', String(ativo));
    }
    atualizarLinks();
    sincronizarMovimento();
  }

  seletor.addEventListener('click', evento => {
    const chip = evento.target.closest('[data-procedimento]');
    if (chip && (!esteira.contains(chip) || evento.detail === 0)) alternarProcedimento(chip);
  });

  esteira.addEventListener('pointerdown', evento => {
    if (!evento.isPrimary || evento.button !== 0) return;
    gesto = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      chip: evento.target.closest('[data-procedimento]'),
      posicao,
      arrastou: false
    };
    evento.target.setPointerCapture(evento.pointerId);
    sincronizarMovimento();
  });

  window.addEventListener('pointermove', evento => {
    if (evento.pointerId !== gesto?.id) return;
    const dx = evento.clientX - gesto.x;
    const dy = evento.clientY - gesto.y;
    if (Math.abs(dx) >= 6 && Math.abs(dx) > Math.abs(dy)) gesto.arrastou = true;
    if (gesto.arrastou) mover(gesto.posicao - dx);
  }, { passive: true });

  function encerrarGesto(evento) {
    if (evento.pointerId !== gesto?.id) return;
    const { x, y, chip, arrastou, posicao: posicaoInicial } = gesto;
    gesto = undefined;
    if (evento.type === 'pointerup') {
      const dx = evento.clientX - x;
      const dy = evento.clientY - y;
      if (arrastou) mover(posicaoInicial - dx);
      else if (chip && Math.hypot(dx, dy) < 6) alternarProcedimento(chip);
    }
    sincronizarMovimento();
  }

  window.addEventListener('pointerup', encerrarGesto);
  window.addEventListener('pointercancel', encerrarGesto);
  esteira.addEventListener('lostpointercapture', encerrarGesto);

  lista.addEventListener('focusin', evento => {
    if (gesto || !evento.target.matches(':focus-visible')) return;
    const { offsetLeft, offsetWidth } = evento.target;
    const centro = offsetLeft + (offsetWidth - esteira.clientWidth) / 2;
    mover(Math.max(0, Math.min(largura - esteira.clientWidth, centro)));
    esteira.scrollLeft = 0;
    sincronizarMovimento();
  });
  lista.addEventListener('focusout', () => queueMicrotask(sincronizarMovimento));

  if ('ResizeObserver' in window) new ResizeObserver(medir).observe(lista);
  else window.addEventListener('resize', medir);
  medir();
  sincronizarMovimento();
}

function iniciarPolitriz() {
  const caixa = document.getElementById('caixa-politriz');
  const palavra = document.getElementById('palavra-troca');
  if (!caixa || !palavra) return;
  let indice = 0;
  setInterval(() => {
    caixa.classList.add('polindo');
    setTimeout(() => {
      indice = (indice + 1) % palavrasServicos.length;
      palavra.textContent = palavrasServicos[indice];
    }, 650);
    setTimeout(() => caixa.classList.remove('polindo'), 1300);
  }, 3400);
}

function iniciarCarrossel3D(container) {
  const palco = container.querySelector('.carrossel-palco');
  const indicadores = container.querySelector('.carrossel-indicadores');
  if (!palco || !indicadores) return;

  const cards = [...palco.children];
  const total = cards.length;
  if (total < 2) return;
  let indice = 0;
  let timer;
  let gesto;
  let arrastou = false;

  const botoes = cards.map((card, i) => {
    const titulo = card.querySelector('.legenda-carrossel, .whats-info strong')?.textContent.trim() || `slide ${i + 1}`;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.setAttribute('aria-label', `Mostrar ${titulo}`);
    botao.addEventListener('click', () => selecionar(i));
    indicadores.append(botao);
    return botao;
  });

  function atualizar(proximoIndice) {
    indice = (proximoIndice + total) % total;
    const esquerda = (indice - 1 + total) % total;
    const direita = (indice + 1) % total;
    cards.forEach((card, i) => {
      const ativo = i === indice;
      card.classList.toggle('centro', ativo);
      card.classList.toggle('esquerda', i === esquerda);
      card.classList.toggle('direita', i !== esquerda && i === direita);
      card.setAttribute('aria-hidden', String(!ativo));
      botoes[i].setAttribute('aria-pressed', String(ativo));
    });
  }

  function selecionar(proximoIndice) {
    atualizar(proximoIndice);
    sincronizarRotacao();
  }

  function sincronizarRotacao() {
    clearInterval(timer);
    if (gesto) return;
    timer = setInterval(() => atualizar(indice + 1), 3500);
  }

  palco.addEventListener('click', e => {
    if (arrastou) return;
    const lateral = e.target.closest('.esquerda, .direita');
    if (lateral) selecionar(cards.indexOf(lateral));
  });

  container.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const noPalco = palco.contains(e.target);
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, noPalco };
    arrastou = false;
    sincronizarRotacao();
    if (noPalco) e.target.setPointerCapture(e.pointerId);
  });

  function encerrarGesto(e) {
    if (e.pointerId !== gesto?.id) return;
    const { x, y, noPalco } = gesto;
    gesto = undefined;
    if (noPalco && e.type === 'pointerup') {
      const dx = x - e.clientX;
      const dy = y - e.clientY;
      arrastou = Math.max(Math.abs(dx), Math.abs(dy)) >= 40;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) atualizar(indice + Math.sign(dx));
    }
    sincronizarRotacao();
  }

  window.addEventListener('pointerup', encerrarGesto);
  window.addEventListener('pointercancel', encerrarGesto);
  palco.addEventListener('lostpointercapture', encerrarGesto);

  atualizar(0);
  indicadores.hidden = false;
  sincronizarRotacao();
}

function iniciarComparador() {
  const comparador = document.getElementById('comparador');
  const slider = document.getElementById('slider-comparador');
  if (!comparador || !slider) return;

  const periodo = 7600;
  let posicao = Number(slider.value);
  let fase = faseDaPosicao();
  let quadro;
  let tempoAnterior;
  let ponteiroAtivo = null;
  let retomada;

  function atualizar(valor) {
    if (valor !== posicao) comparador.dataset.direcao = valor > posicao ? 'depois' : 'antes';
    posicao = valor;
    comparador.style.setProperty('--posicao', valor + '%');
    const percentual = String(Math.round(valor));
    const rotulo = percentual + '% da imagem de depois';
    if (slider.value !== percentual) slider.value = percentual;
    if (slider.getAttribute('aria-valuetext') !== rotulo) slider.setAttribute('aria-valuetext', rotulo);
  }

  function faseDaPosicao() {
    const deslocamento = Math.max(-1, Math.min(1, (posicao - 50) / 30));
    const angulo = Math.asin(deslocamento);
    return comparador.dataset.direcao === 'antes' ? Math.PI - angulo : angulo;
  }

  function animar(tempo) {
    const intervalo = Math.min(tempo - (tempoAnterior ?? tempo), 64);
    tempoAnterior = tempo;
    fase += intervalo * 2 * Math.PI / periodo;
    const alvo = 50 + 30 * Math.sin(fase);
    // Limita o salto ao recomeçar a demonstração a partir de uma das bordas.
    const passoMaximo = intervalo * .05;
    atualizar(Math.max(posicao - passoMaximo, Math.min(posicao + passoMaximo, alvo)));
    quadro = requestAnimationFrame(animar);
  }

  function sincronizar() {
    cancelAnimationFrame(quadro);
    tempoAnterior = undefined;
    if (ponteiroAtivo === null && !retomada) quadro = requestAnimationFrame(animar);
  }

  function agendarRetomada() {
    if (ponteiroAtivo !== null) return;
    clearTimeout(retomada);
    retomada = setTimeout(() => {
      retomada = undefined;
      fase = faseDaPosicao();
      sincronizar();
    }, 1000);
    sincronizar();
  }

  function encerrarArrasto(evento) {
    if (evento.pointerId !== ponteiroAtivo) return;
    ponteiroAtivo = null;
    agendarRetomada();
  }

  slider.addEventListener('pointerdown', evento => {
    if (!evento.isPrimary || evento.button !== 0) return;
    ponteiroAtivo = evento.pointerId;
    clearTimeout(retomada);
    retomada = undefined;
    sincronizar();
  });
  window.addEventListener('pointerup', encerrarArrasto);
  window.addEventListener('pointercancel', encerrarArrasto);
  slider.addEventListener('lostpointercapture', encerrarArrasto);
  slider.addEventListener('input', () => {
    atualizar(Number(slider.value));
    agendarRetomada();
  });
  atualizar(posicao);
  sincronizar();
}



function iniciarBolhaWhatsapp() {
  const botao = document.querySelector('.whatsapp-inteligente');
  const botaoHero = document.querySelector('[data-origem="hero"]');
  const orcamento = document.getElementById('orcamento');
  const bolha = document.getElementById('frase-bolha-whatsapp');
  if (!botao || !bolha) return;
  let timerMensagem;
  let mensagemPermitida = false;

  function atingiuLimiteDeRolagem() {
    const alturaRolavel = document.documentElement.scrollHeight - window.innerHeight;
    return alturaRolavel > 0 && window.scrollY >= alturaRolavel * 0.3;
  }

  function exibirMensagem() {
    if (botao.inert || !atingiuLimiteDeRolagem()) return;
    clearTimeout(timerMensagem);
    bolha.textContent = 'Consultar lavagem';
    bolha.classList.add('visivel');
    timerMensagem = setTimeout(() => bolha.classList.remove('visivel'), 6000);
  }

  function sincronizarMensagem() {
    const permitir = !botao.inert && atingiuLimiteDeRolagem();
    if (mensagemPermitida === permitir) return;
    mensagemPermitida = permitir;
    if (permitir) {
      exibirMensagem();
    } else {
      clearTimeout(timerMensagem);
      bolha.classList.remove('visivel');
    }
  }

  function alternarBotao(mostrar) {
    if (botao.inert === mostrar) {
      botao.inert = !mostrar;
      botao.classList.toggle('visivel', mostrar);
    }
    sincronizarMensagem();
  }

  function verificarVisibilidade() {
    const passouHero = !botaoHero || botaoHero.getBoundingClientRect().bottom <= 0;
    const areaOrcamento = passouHero && orcamento?.getBoundingClientRect();
    const orcamentoVisivel = areaOrcamento && areaOrcamento.bottom > 0 &&
      areaOrcamento.top < window.innerHeight;
    alternarBotao(passouHero && !orcamentoVisivel);
  }

  if ('IntersectionObserver' in window) {
    const observador = new IntersectionObserver(verificarVisibilidade);
    if (botaoHero) observador.observe(botaoHero);
    if (orcamento) observador.observe(orcamento);
  }
  window.addEventListener('scroll', verificarVisibilidade, { passive: true });
  window.addEventListener('resize', verificarVisibilidade);
  window.addEventListener('load', verificarVisibilidade, { once: true });
  botao.addEventListener('pointerenter', evento => {
    if (evento.pointerType === 'mouse') exibirMensagem();
  });
  botao.addEventListener('focus', exibirMensagem);
  window.addEventListener('pageshow', verificarVisibilidade);
  verificarVisibilidade();
}

function iniciarSecaoProfissional() {
  const secao = document.querySelector('.secao-profissional');
  const foto = secao?.querySelector('.profissional-foto img');
  if (!foto || !('IntersectionObserver' in window)) return;

  const limiar = .18;
  let naTela = false;
  let fotoPronta = false;
  secao.classList.add('animacao-rolagem');

  function revelarSecao() {
    secao.classList.toggle('revelado', naTela && fotoPronta);
  }

  const observador = new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) naTela = false;
    if (entrada.intersectionRatio >= limiar) naTela = true;
    revelarSecao();
  }, { threshold: [0, limiar] });
  observador.observe(secao);

  foto.decode().catch(() => {}).then(() => {
    fotoPronta = true;
    revelarSecao();
  });
}

function iniciarAnimacoesRolagem() {
  if (CSS.supports('animation-timeline', 'view()')) return;
  document.documentElement.classList.add('sem-timeline');
  const elementos = document.querySelectorAll('.destaque-animado, .destaque-animado-mudar-cor, .coracao-linha, .titulo-2, .subtitulo-secao, .comparador-container, .card-bordado, .card-bordado img, .titulos-secundarios, .vantagem, .CTA-Whatsapp, .CTA-Whatsapp-espaco, .info-local, .maps');
  elementos.forEach(el => el.classList.add('animacao-rolagem'));
  if (!('IntersectionObserver' in window)) {
    elementos.forEach(el => el.classList.add('revelado'));
    return;
  }
  const observador = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('revelado');
      observador.unobserve(entry.target);
    });
  }, { threshold: 0.1 });
  elementos.forEach(el => observador.observe(el));
}

document.addEventListener('DOMContentLoaded', iniciarBolhaWhatsapp, { once: true });
document.addEventListener('DOMContentLoaded', iniciarComparador, { once: true });

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.carrossel').forEach(iniciarCarrossel3D);

  const ano = document.getElementById('ano-atual');
  if (ano) ano.textContent = new Date().getFullYear();

  iniciarLinksWhatsapp();
  iniciarPolitriz();
  iniciarSecaoProfissional();
  iniciarAnimacoesRolagem();
}, { once: true });
