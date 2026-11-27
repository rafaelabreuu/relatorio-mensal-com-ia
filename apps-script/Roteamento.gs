// =====================================================================
// Trecho de roteamento — vai dentro do doPost() do arquivo principal
// do projeto Apps Script.
//
// Projeto final · Geração Tech · Inteligência Artificial Aplicada
//
// O n8n chama o Apps Script publicado como aplicativo da web, sempre na
// mesma URL, mudando só o campo "acao" do corpo da requisição. Este
// bloco escolhe qual função atende cada ação.
//
// Ele fica ANTES da trava de concorrência (LockService) porque essas
// ações não escrevem na planilha: fazê-las esperar a trava atrasaria
// outras automações sem necessidade.
//
// O "typeof" evita que o projeto inteiro quebre caso o arquivo
// Relatorios.gs ainda não tenha sido colado.
// =====================================================================

function doPost(e) {
  let d = {};
  try {
    d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, erro: 'JSON inválido' });
  }

  // só aceita chamadas que trazem o segredo combinado
  if (!prop('SEGREDO') || d.segredo !== prop('SEGREDO')) {
    return json({ ok: false, erro: 'Segredo inválido' });
  }

  // --- roteamento das ações do relatório mensal -----------------------
  const semTrava = {
    relatorioCriar: typeof criarRelatorioMensal === 'function' ? criarRelatorioMensal : null,
    relatorioPdf:   typeof gerarPdfDoRelatorio  === 'function' ? gerarPdfDoRelatorio  : null,
  };

  if (d.acao in semTrava) {
    if (!semTrava[d.acao]) {
      return json({ ok: false, erro: `Falta o arquivo do Apps Script com a ação "${d.acao}".` });
    }
    try {
      return json(semTrava[d.acao](d));
    } catch (err) {
      return json({ ok: false, erro: String((err && err.message) || err) });
    }
  }
  // --------------------------------------------------------------------

  // ... demais ações do projeto seguem a partir daqui, com trava ...
}
