// =====================================================================
// Comuns.gs — funções que o Relatorios.gs e o Roteamento.gs usam
//
// Projeto final · Geração Tech · Inteligência Artificial Aplicada
//
// No sistema em produção estas funções vivem no arquivo principal do
// projeto Apps Script, junto de outras automações que não têm relação
// com o relatório mensal. Foram extraídas para cá para que a entrega
// rode sozinha, sem o arquivo principal.
//
// A busca de logo foi simplificada: a versão em produção também tenta
// casar nomes parecidos ("Grupo Roque" com "Grupo São Roque"). Aqui
// ficou a comparação por nome normalizado, que resolve a maioria dos
// casos e é mais fácil de ler.
// =====================================================================

// Nome da pasta do Drive onde ficam as logos dos clientes, um arquivo
// de imagem por cliente, com o nome do cliente no nome do arquivo.
const PASTA_LOGOS = 'Logos dos clientes';


/** Resposta HTTP em JSON — é o que o doPost devolve ao n8n. */
function json(o) {
  return ContentService
    .createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}


/** Lê uma Propriedade do Script. É onde fica o SEGREDO combinado com o
 *  n8n: assim ele não aparece no código. No editor do Apps Script:
 *  Configurações do projeto → Propriedades do script.                */
function prop(k) {
  return PropertiesService.getScriptProperties().getProperty(k) || '';
}

/** Grava uma Propriedade do Script. */
function setProp(k, v) {
  PropertiesService.getScriptProperties().setProperty(k, String(v));
}


/** Normaliza um nome para comparação: sem acento, sem maiúscula,
 *  sem pontuação. "Família Carneiro!" e "familia  carneiro" viram
 *  a mesma coisa.                                                    */
function chave(t) {
  return String(t || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}


/** Tira a extensão e sufixos comuns do nome do arquivo de logo.
 *  "Grupo Rocha - logo.png" → "Grupo Rocha"                          */
function clienteDoArquivo(nome) {
  return String(nome || '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/^c[óo]pia de\s+/i, '')
    .replace(/\s*[-–—]\s*logo\s*$/i, '')
    .trim();
}


/** Pasta das logos. Guarda o id encontrado nas Propriedades do Script
 *  para não varrer o Drive toda vez; se a pasta for apagada, procura
 *  (ou cria) de novo.                                                */
function pastaDeLogos() {
  const id = prop('PASTA_LOGOS_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* apagada: segue abaixo */ }
  }
  const it = DriveApp.getFoldersByName(PASTA_LOGOS);
  const pasta = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_LOGOS);
  setProp('PASTA_LOGOS_ID', pasta.getId());
  return pasta;
}


/** Id do arquivo de imagem com a logo do cliente, ou '' se não houver.
 *  Sem logo cadastrada o relatório sai sem logo, e não quebra.       */
function logoDoCliente(cliente) {
  if (!cliente) return '';
  try {
    const alvo = chave(cliente);
    const it = pastaDeLogos().getFiles();
    const achados = [];
    while (it.hasNext()) {
      const f = it.next();
      if (!/^image\//.test(String(f.getMimeType() || ''))) continue;
      if (chave(clienteDoArquivo(f.getName())) !== alvo) continue;
      achados.push({ id: f.getId(), quando: f.getLastUpdated().getTime() });
    }
    // se houver mais de uma, vale a mais recente
    achados.sort((a, b) => b.quando - a.quando);
    return (achados[0] || {}).id || '';
  } catch (e) {
    console.warn('Logo do cliente: ' + e);
    return '';
  }
}
