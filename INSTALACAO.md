# Relatório mensal com IA — como rodar

Projeto final · Geração Tech · Inteligência Artificial Aplicada

Este pacote traz **o código e os fluxos**. Ele não traz, e não teria como trazer,
as credenciais nem os dados da conta onde o sistema roda. Esta página lista o que
falta e em que ordem montar.

---

## O que está no pacote

| Arquivo | Onde roda |
|---|---|
| `n8n/relatorio-mensal-gerar.json` | n8n |
| `n8n/relatorio-mensal-pdf.json` | n8n |
| `apps-script/Relatorios.gs` | Google Apps Script |
| `apps-script/Roteamento.gs` | Google Apps Script |
| `apps-script/Comuns.gs` | Google Apps Script |
| `Projeto-final-Relatorio-mensal-com-IA.pdf` | — (a documentação) |
| 14 arquivos `.png` | — (as capturas da demonstração) |

---

## O que você precisa ter além disso

**Contas e credenciais.** Um ClickUp com API habilitada, uma chave da API da
OpenAI com crédito, e uma conta Google. Nenhuma delas viaja neste pacote.

**Uma instância do n8n.** Pode ser a nuvem do n8n ou uma instalação própria.

**O documento-modelo do relatório.** É um Google Doc comum que o Apps Script
copia e preenche. Ele não está aqui porque carrega a identidade visual da
empresa. Para recriar, veja a seção "Montando o modelo" abaixo.

**A estrutura no ClickUp.** Os fluxos leem e escrevem contra um formato
específico, descrito em "Montando o ClickUp".

---

## Passo a passo

### 1. Montando o ClickUp

Crie um espaço com:

- **uma pasta por cliente**, cada uma contendo duas listas: `Projetos` e `Sprints`;
- **uma lista `Relatórios mensais`** solta no espaço, com estas seis situações,
  nesta ordem: `aguardando aprovação`, `ajustar`, `refazer`, `aprovado`,
  `pronto para envio`, `enviado`;
- **um campo personalizado de tipo URL** chamado `Pasta do projeto — Drive`,
  no nível do espaço. É por ele que o fluxo descobre onde salvar o documento.

Na lista `Projetos`, cada tarefa é um projeto e cada subtarefa é uma etapa do
cronograma, com data de início e de vencimento.

Na lista `Sprints`, cada tarefa é um projeto e cada subtarefa é um registro
quinzenal, com o nome no formato `Sprint 01/11–15/11/2026`. O texto do registro
vai na descrição.

### 2. Montando o modelo do relatório

Crie um Google Doc, formate como quiser, e coloque estes marcadores onde o
conteúdo deve entrar:

| Marcador | Vira |
|---|---|
| `{{LOGO_CLIENTE}}` | a imagem da logo do cliente (some se não houver) |
| `{{CLIENTE}}` | o nome do cliente |
| `{{MES}}` | "Novembro de 2026" |
| `{{RESUMO}}` | o parágrafo de resumo escrito pela IA |
| `{{PROJETOS}}` | o bloco de cada projeto, montado pelo código |
| `{{DATA}}` | a data por extenso |

Guarde o ID do documento — é o trecho comprido na URL, entre `/d/` e `/edit`.

Opcional: crie uma pasta no Drive chamada `Logos dos clientes` e ponha dentro
uma imagem por cliente, com o nome do cliente no nome do arquivo.

### 3. Instalando o Apps Script

Em [script.google.com](https://script.google.com), crie um projeto e cole os
três arquivos de `apps-script/`, cada um como um arquivo novo.

No `Relatorios.gs`, substitua `COLE_AQUI_O_ID_DO_MODELO` pelo ID do documento
do passo 2.

Em **Configurações do projeto → Propriedades do script**, crie uma propriedade
chamada `SEGREDO` com um valor longo e aleatório. Esse valor será conferido a
cada chamada vinda do n8n.

Rode uma vez a função `autorizarRelatorios` para o Google pedir as permissões
de Drive e Documentos.

Publique: **Implantar → Nova implantação → App da Web**, executando como você,
com acesso para qualquer pessoa. Guarde a URL gerada.

> Sempre que alterar o código, publique uma **nova versão**. O app da web serve
> a última versão publicada, não o código salvo — é o erro mais comum.

### 4. Importando os fluxos no n8n

Importe os dois arquivos `.json`. Em cada um, abra os nós de requisição HTTP e
aponte as credenciais do ClickUp e da OpenAI — elas não viajam no arquivo.

No fluxo **gerar**, abra o nó `Configuração`, o primeiro depois dos gatilhos, e
preencha:

```js
const espacoId          = '...';  // id do espaço no ClickUp
const listaRelatoriosId = '...';  // id da lista "Relatórios mensais"
const aprovadorId       = ...;    // id do usuário que recebe a tarefa
const appsScriptUrl     = '...';  // a URL publicada no passo 3
const segredo           = '...';  // o mesmo valor da propriedade SEGREDO
```

### 5. Primeira execução

Deixe os dois fluxos **desativados** e rode o "gerar" pelo botão
**Execute workflow**. Para limitar o teste, no nó `Configuração`:

```js
const mesManual      = '2026-11';
const somenteClientes = ['Nome da pasta do cliente'];
```

Deve nascer uma tarefa na lista `Relatórios mensais`. Mude a situação dela para
`aprovado` e rode o fluxo **PDF** manualmente: o PDF aparece ao lado do
documento.

Só depois de tudo conferido, ative os dois fluxos. Aí eles passam a rodar
sozinhos — o "gerar" todo dia 1º às 7h, o "PDF" de dez em dez minutos.

---

## Nota sobre a anonimização

Nos arquivos deste pacote o nome da empresa foi trocado por "a consultoria" e o
ID do documento-modelo por um marcador. Os fluxos do n8n vêm apontados para um
espaço de teste. Fora isso, o código é o que está em produção.
