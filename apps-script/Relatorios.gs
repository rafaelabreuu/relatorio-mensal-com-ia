// =====================================================================
// Relatorios.gs — camada de formatação do relatório mensal
//
// Projeto final · Geração Tech · Inteligência Artificial Aplicada
//
// Este arquivo roda no Google Apps Script, dentro da conta Google da
// consultoria. Ele é chamado pelo n8n por HTTP POST e faz o que o n8n
// não consegue fazer sozinho: aplicar fonte, cores, títulos e a logo do
// cliente num Google Doc.
//
// Duas ações:
//   relatorioCriar  — copia o modelo, preenche e salva o documento
//   relatorioPdf    — depois da aprovação, gera o PDF ao lado do documento
//
// Anonimizado para entrega: o nome da empresa foi trocado por "a
// consultoria" e o ID do documento-modelo por um marcador.
// =====================================================================

// ============================== RELATÓRIO MENSAL (IA) ==============================
// Chamado pelo n8n (workflows "Relatório mensal (IA) — gerar" e "Relatório mensal (IA) — PDF"):
//  • acao "relatorioCriar": copia o modelo, preenche e salva o Google Doc na pasta do cliente
//    (Cliente › 00. Gestão do Cliente e Projeto › Status e Sprints). Sem pasta do cliente, usa uma
//    pasta reserva no Meu Drive.
//  • acao "relatorioPdf": depois da aprovação, gera o PDF ao lado do documento.
// Depois de colar este arquivo, rode uma vez a função autorizarRelatorios() (o Google pede a permissão de Documentos)
// e publique uma NOVA VERSÃO da implantação (Implantar › Gerenciar implantações › editar › Nova versão).

const RELATORIO = {
  MODELO_ID: 'COLE_AQUI_O_ID_DO_MODELO', // Google Doc "MODELO - Relatório mensal (usado pela automação, não apagar)"
  PASTA_RESERVA: 'Relatórios mensais — sem pasta do cliente', // criada no Meu Drive quando o projeto não tem a pasta no ClickUp
  FONTE: 'Montserrat',
  COR_TITULO: '#990099',
  COR_TEXTO: '#262626',
  COR_CINZA: '#6B6B6B',
};

/** Cria o Google Doc do relatório. d = {cliente, mes:'AAAA-MM', mesTitulo, mesNome, dataExtenso, pastasProjeto:[links], resumo,
 *  projetos:[{nome, responsavel, lider, andamento, realizado[], concluidas[], proximosPassos[], proximasEtapas[]}], substituirDocId} */
function criarRelatorioMensal(d) {
  const cliente = String(d.cliente || '').trim();
  const mes = String(d.mes || '').trim();
  if (!cliente || !/^\d{4}-\d{2}$/.test(mes)) return { ok: false, erro: 'Faltou o cliente ou o mês (AAAA-MM).' };
  const projetos = (Array.isArray(d.projetos) ? d.projetos : []).filter((p) => p && p.nome);
  if (!projetos.length) return { ok: false, erro: 'Nenhum projeto para colocar no relatório.' };

  let modelo;
  try { modelo = DriveApp.getFileById(RELATORIO.MODELO_ID); modelo.getName(); }
  catch (e) { return { ok: false, erro: 'Não achei o modelo do relatório no Drive (RELATORIO.MODELO_ID em Relatorios.gs).' }; }

  // 1) pasta de destino
  const destino = pastaDosRelatorios(d.pastasProjeto || []);
  const avisos = destino.avisos.slice();

  // 2) refazer: o documento anterior e o PDF dele vão para a lixeira (dá para recuperar por 30 dias)
  const nome = limparNomeArquivo(`Relatório mensal ${mes} - ${cliente}`);
  if (d.substituirDocId) {
    try {
      const antigo = DriveApp.getFileById(String(d.substituirDocId));
      const pais = antigo.getParents();
      if (pais.hasNext()) lixeiraPorNome(pais.next(), antigo.getName() + '.pdf');
      antigo.setTrashed(true);
    } catch (e) { avisos.push('Não consegui mandar o documento anterior para a lixeira.'); }
  }
  lixeiraPorNome(destino.pasta, nome + '.pdf');
  const nomeFinal = nomeLivre(destino.pasta, nome);

  // 3) cópia do modelo, preenchida
  const copia = modelo.makeCopy(nomeFinal, destino.pasta);
  const doc = DocumentApp.openById(copia.getId());
  const body = doc.getBody();
  substituirTexto(body, '{{CLIENTE}}', cliente);
  substituirTexto(body, '{{MES}}', String(d.mesTitulo || mes));
  substituirTexto(body, '{{DATA}}', String(d.dataExtenso || ''));
  colocarLogoDoCliente(body, cliente);
  colocarParagrafos(body, '{{RESUMO}}', String(d.resumo || '').trim() || '[Escreva aqui o resumo do mês.]');
  colocarProjetos(body, '{{PROJETOS}}', projetos, String(d.mesNome || ''));
  doc.saveAndClose();

  return {
    ok: true, docId: copia.getId(), docUrl: copia.getUrl(), nome: nomeFinal,
    pastaId: destino.pasta.getId(), pastaUrl: destino.pasta.getUrl(), caminho: destino.caminho, reserva: destino.reserva, avisos,
  };
}

/** Gera o PDF do relatório aprovado na mesma pasta do documento (troca o PDF anterior, se houver). d = {docId} */
function gerarPdfDoRelatorio(d) {
  const id = String(d.docId || '').trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) return { ok: false, erro: 'Não achei o link do documento na descrição da tarefa.' };
  let arq;
  try { arq = DriveApp.getFileById(id); arq.getName(); }
  catch (e) { return { ok: false, erro: 'Não consegui abrir o documento do relatório (link errado ou sem acesso).' }; }
  if (arq.isTrashed()) return { ok: false, erro: 'O documento do relatório está na lixeira do Drive.' };
  const pais = arq.getParents();
  const pasta = pais.hasNext() ? pais.next() : DriveApp.getRootFolder();
  const nome = arq.getName().replace(/\.pdf$/i, '') + '.pdf';
  lixeiraPorNome(pasta, nome);
  const blob = arq.getAs(MimeType.PDF);
  blob.setName(nome);
  const pdf = pasta.createFile(blob);
  return { ok: true, pdfId: pdf.getId(), pdfUrl: pdf.getUrl(), nome, pastaUrl: pasta.getUrl(), documento: arq.getName() };
}

// ------------------------------ pastas ------------------------------
function normPasta(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function idDaPasta(link) {
  const s = String(link || '').trim();
  return (s.match(/folders\/([A-Za-z0-9_-]{10,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,})/) || s.match(/^([A-Za-z0-9_-]{20,})$/) || [])[1] || '';
}
/** Pasta onde os relatórios do cliente ficam: "00. Gestão do Cliente e Projeto › Status e Sprints".
 *  Achada a partir das pastas dos projetos (campo "Pasta do projeto — Drive" do ClickUp). */
function pastaDosRelatorios(links) {
  const avisos = [];
  const ids = [];
  [].concat(links || []).forEach((l) => { const id = idDaPasta(l); if (id && ids.indexOf(id) < 0) ids.push(id); });
  for (const id of ids) {
    let pasta;
    try { pasta = DriveApp.getFolderById(id); pasta.getName(); } catch (e) { continue; }
    const cliente = subirAtePastaDoCliente(pasta);
    if (!cliente) continue;
    const gestao = subpastaPorNome(cliente, (n) => n.includes('gestao') && n.includes('cliente'), '00. Gestão do Cliente e Projeto');
    const relatorios = subpastaPorNome(gestao, (n) => n.includes('status') && n.includes('sprint'), 'Status e Sprints');
    return { pasta: relatorios, reserva: false, avisos, caminho: `${cliente.getName()} › ${gestao.getName()} › ${relatorios.getName()}` };
  }
  avisos.push(ids.length
    ? 'não achei a pasta do cliente (a que tem "03. Projetos em Execução" dentro) acima da pasta do projeto'
    : 'nenhum projeto do relatório tem o link no campo "Pasta do projeto — Drive" do ClickUp');
  const reserva = pastaReservaDosRelatorios();
  return { pasta: reserva, reserva: true, avisos, caminho: `Meu Drive › ${reserva.getName()}` };
}
/** Sobe a partir da pasta do projeto até a pasta do cliente: a que tem "03. Projetos em Execução",
 *  "00. Gestão do Cliente e Projeto" ou "04. Entregas ao Cliente" (nome antigo) dentro. */
function subirAtePastaDoCliente(pasta) {
  const ehDoCliente = (n) => /(^| )projetos em execucao( |$)/.test(n)
    || (n.includes('gestao') && n.includes('cliente') && n.includes('projeto'))
    || /(^| )entregas ao cliente( |$)/.test(n);
  let atual = pasta;
  for (let nivel = 0; nivel < 5 && atual; nivel++) {
    let achou = false;
    const it = atual.getFolders(); // a pasta do cliente tem poucas subpastas: percorrer é mais confiável que buscar
    while (it.hasNext() && !achou) achou = ehDoCliente(normPasta(it.next().getName()));
    if (achou) return atual;
    const pais = atual.getParents();
    atual = pais.hasNext() ? pais.next() : null;
  }
  return null;
}
function subpastaPorNome(pai, teste, nomeNovo) {
  const achadas = [];
  const it = pai.getFolders();
  while (it.hasNext()) { const f = it.next(); if (teste(normPasta(f.getName()))) achadas.push(f); }
  if (achadas.length) return achadas.sort((a, b) => a.getName().localeCompare(b.getName()))[0];
  return pai.createFolder(nomeNovo);
}
function pastaReservaDosRelatorios() {
  const id = prop('PASTA_RELATORIOS_RESERVA_ID');
  if (id) { try { const p = DriveApp.getFolderById(id); if (!p.isTrashed()) return p; } catch (e) { /* recria abaixo */ } }
  const it = DriveApp.getRootFolder().getFoldersByName(RELATORIO.PASTA_RESERVA);
  const pasta = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(RELATORIO.PASTA_RESERVA);
  setProp('PASTA_RELATORIOS_RESERVA_ID', pasta.getId());
  return pasta;
}
function limparNomeArquivo(s) { return String(s).replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim(); }
function lixeiraPorNome(pasta, nome) {
  const it = pasta.getFilesByName(nome);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) f.setTrashed(true); }
}
/** "nome", ou "nome (2)", "nome (3)"... se já existir um arquivo com esse nome na pasta. */
function nomeLivre(pasta, nome) {
  const existe = (n) => { const it = pasta.getFilesByName(n); while (it.hasNext()) if (!it.next().isTrashed()) return true; return false; };
  if (!existe(nome)) return nome;
  for (let i = 2; i < 100; i++) if (!existe(`${nome} (${i})`)) return `${nome} (${i})`;
  return `${nome} (${new Date().getTime()})`;
}

// ------------------------------ documento ------------------------------
function escaparRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
/** Troca o marcador pelo valor (texto puro: não interpreta $ nem expressões). */
function substituirTexto(el, marcador, valor) {
  const padrao = escaparRegex(marcador);
  const v = String(valor || '').replace(/\{\{|\}\}/g, '');
  for (let voltas = 0; voltas < 50; voltas++) {
    const achado = el.findText(padrao);
    if (!achado) return;
    const t = achado.getElement().asText();
    const ini = achado.getStartOffset();
    t.deleteText(ini, achado.getEndOffsetInclusive());
    if (v) t.insertText(ini, v);
  }
}
function paragrafoDoMarcador(body, marcador) {
  const achado = body.findText(escaparRegex(marcador));
  if (!achado) return null;
  let el = achado.getElement();
  while (el && el.getType() !== DocumentApp.ElementType.PARAGRAPH && el.getType() !== DocumentApp.ElementType.LIST_ITEM) el = el.getParent();
  return el;
}
function removerParagrafo(p) {
  try { p.removeFromParent(); } catch (e) { try { p.clear(); } catch (e2) { /* último parágrafo do documento */ } }
}
function colocarLogoDoCliente(body, cliente) {
  const p = paragrafoDoMarcador(body, '{{LOGO_CLIENTE}}');
  if (!p) return;
  const id = logoDoCliente(cliente); // Codigo.gs: pasta "Logos dos clientes"
  p.clear();
  if (!id) { removerParagrafo(p); return; }
  try {
    const img = p.appendInlineImage(DriveApp.getFileById(id).getBlob());
    const w = img.getWidth(), h = img.getHeight();
    const escala = Math.min(140 / w, 60 / h, 1);
    img.setWidth(Math.round(w * escala)).setHeight(Math.round(h * escala));
    p.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  } catch (e) { console.warn('Logo no relatório: ' + e); removerParagrafo(p); }
}
function colocarParagrafos(body, marcador, texto) {
  const p = paragrafoDoMarcador(body, marcador);
  if (!p) return;
  const partes = String(texto).split(/\n\s*\n+/).map((s) => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  p.setText(partes[0] || '');
  let i = body.getChildIndex(p);
  partes.slice(1).forEach((s) => { const n = body.insertParagraph(++i, s); n.setHeading(DocumentApp.ParagraphHeading.NORMAL); estiloTexto(n, 10, false, RELATORIO.COR_TEXTO); });
}
function estiloTexto(el, tamanho, negrito, cor) {
  const a = {};
  a[DocumentApp.Attribute.FONT_FAMILY] = RELATORIO.FONTE;
  a[DocumentApp.Attribute.FONT_SIZE] = tamanho;
  a[DocumentApp.Attribute.BOLD] = !!negrito;
  a[DocumentApp.Attribute.ITALIC] = false;
  a[DocumentApp.Attribute.FOREGROUND_COLOR] = cor;
  el.editAsText().setAttributes(a);
}
function espacamento(p, antes, depois) {
  p.setSpacingBefore(antes).setSpacingAfter(depois);
}
/** Um bloco por projeto no lugar do marcador {{PROJETOS}}. */
function colocarProjetos(body, marcador, projetos, mesNome) {
  const ancora = paragrafoDoMarcador(body, marcador);
  if (!ancora) return;
  let i = body.getChildIndex(ancora);
  const H = DocumentApp.ParagraphHeading;
  const titulo = (texto, nivel) => {
    const p = body.insertParagraph(i++, texto);
    p.setHeading(nivel);
    if (nivel === H.HEADING1) { estiloTexto(p, 13, true, RELATORIO.COR_TITULO); espacamento(p, 16, 4); }
    else { estiloTexto(p, 10.5, true, RELATORIO.COR_TEXTO); espacamento(p, 10, 3); }
    return p;
  };
  const topicos = (lista) => lista.forEach((t) => {
    const li = body.insertListItem(i++, String(t));
    li.setGlyphType(DocumentApp.GlyphType.BULLET);
    li.setIndentStart(22).setIndentFirstLine(8);
    espacamento(li, 0, 3);
    estiloTexto(li, 10, false, RELATORIO.COR_TEXTO);
  });
  const secao = (nome, lista) => {
    const l = (Array.isArray(lista) ? lista : []).map((s) => String(s || '').trim()).filter(Boolean);
    if (!l.length) return;
    titulo(nome, H.HEADING2);
    topicos(l);
  };
  projetos.forEach((p) => {
    titulo(String(p.nome), H.HEADING1);
    const meta = [p.responsavel ? `Responsável: ${p.responsavel}` : '', p.lider ? `Líder do projeto: ${p.lider}` : '', p.andamento || '']
      .filter(Boolean).join('   ·   ');
    if (meta) {
      const m = body.insertParagraph(i++, meta);
      m.setHeading(H.NORMAL);
      estiloTexto(m, 8.5, false, RELATORIO.COR_CINZA);
      espacamento(m, 0, 6);
    }
    secao('O que foi realizado' + (mesNome ? ` em ${mesNome}` : ''), p.realizado);
    secao('Etapas concluídas no mês', p.concluidas);
    secao('Próximos passos', p.proximosPassos);
    secao('Próximas etapas do cronograma', p.proximasEtapas);
  });
  removerParagrafo(ancora);
}

// ------------------------------ manutenção ------------------------------
/** Rode uma vez no editor depois de colar este arquivo: o Google pede a permissão nova (Documentos). */
function autorizarRelatorios() {
  const modelo = DriveApp.getFileById(RELATORIO.MODELO_ID);
  const doc = DocumentApp.openById(RELATORIO.MODELO_ID);
  console.log('Tudo certo. Modelo: ' + modelo.getName() + ' (' + doc.getBody().getText().length + ' caracteres)');
}
/** Teste sem o n8n: cria um relatório de exemplo na pasta reserva e mostra o link no registro de execução. */
function testarRelatorioMensal() {
  const r = criarRelatorioMensal({
    cliente: 'Cliente de Teste', mes: '2026-11', mesTitulo: 'Novembro de 2026', mesNome: 'novembro', dataExtenso: 'Fortaleza, 1º de dezembro de 2026',
    pastasProjeto: [], resumo: 'Parágrafo de resumo do mês (teste).',
    projetos: [{
      nome: 'Planejamento Estratégico', responsavel: 'Consultora de Teste', lider: 'Líder de Teste', andamento: '2 de 5 etapas concluídas',
      realizado: ['Primeiro tópico do que foi realizado.', 'Segundo tópico.'], concluidas: ['Lançamento'],
      proximosPassos: ['Próximo passo de teste.'], proximasEtapas: ['Missão, Visão e Valores — 30/11 a 11/12'],
    }],
  });
  console.log(JSON.stringify(r, null, 2));
}
