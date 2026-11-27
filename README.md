# Relatório mensal com IA

Automação de ponta a ponta para a redação dos relatórios de acompanhamento de uma
consultoria, com triagem do que não pode chegar ao cliente e aprovação humana
obrigatória.

**Geração Tech 4.0** · Turma Inteligência Artificial Generativa · remoto
**Aluno:** Rafael de Abreu Barbosa
**Projeto final** · 27 de novembro de 2026

> O sistema descrito aqui está em uso real. O nome da empresa e os dados de clientes
> foram omitidos por sigilo: os exemplos usam um cliente fictício criado para a
> demonstração, e as tarjas nas imagens cobrem apenas nome da empresa, nomes de
> clientes e uma senha de autenticação.

📄 **[Documentação completa em PDF](docs/Projeto-final-Relatorio-mensal-com-IA.pdf)** — 20 páginas,
com a engenharia de prompts detalhada, os testes e a demonstração figura a figura.

---

## O problema

A consultoria atende cerca de 27 empresas ao mesmo tempo. Cada cliente tem de um a três
projetos abertos, e a cada quinze dias a consultora responsável registra o andamento em
texto livre.

Esses registros são anotações de trabalho. Todo fim de mês alguém precisa transformá-los
em um relatório apresentável, o que significa reunir os registros, conferir o cronograma,
reescrever em linguagem de diretoria e formatar.

Há ainda um passo mais delicado: **nem tudo que está nos registros pode aparecer no
documento**. Atrasos, reuniões que o cliente remarcou, documentos que ele ficou de enviar
e não enviou. Essa separação depende inteiramente da atenção de quem escreve, e basta uma
frase distraída para o relatório cobrar o próprio cliente por algo que ele não entregou.

## A solução

Todo dia 1º, às 7h, um fluxo automatizado lê os registros do mês, pede ao modelo de
linguagem que escreva o relatório, cria o documento e abre uma tarefa pedindo aprovação.
Ali ele para e espera uma pessoa.

![Arquitetura do fluxo](docs/imagens/01-fluxo-gerar.png)

### Uma resposta, dois destinos

O modelo não devolve um texto corrido. Ele devolve campos separados, e cada um tem um
destino próprio:

| Campo da resposta | Destino |
|---|---|
| Resumo do mês | documento do cliente |
| O que foi realizado em cada projeto | documento do cliente |
| Próximos passos | documento do cliente |
| **Pontos de atenção** | **apenas a tarefa interna** |
| Mensagem para enviar com o PDF | a tarefa, pronta para copiar |

Essa divisão é o centro do projeto. Um único pedido produz o texto que o cliente lê e a
lista de ressalvas que só a equipe vê. Como são campos diferentes na resposta, e não
trechos de um mesmo texto, o conteúdo sensível não tem como cair no documento por erro de
recorte.

## A prova

À esquerda, a nota interna com a reunião remarcada e os demonstrativos pendentes.
À direita, o mesmo trecho do documento destinado ao cliente, onde nenhum dos dois aparece.
A mesma chamada produziu os dois textos.

![Nota interna e documento lado a lado](docs/imagens/13-lado-a-lado.png)

## Arquitetura

| Ferramenta | Papel | Por que esta |
|---|---|---|
| ClickUp | Fonte dos dados e lugar da aprovação | É onde as consultoras já registram o andamento |
| n8n | Orquestração | Agenda, chama as APIs em ordem, trata erro e repete |
| OpenAI (`gpt-6.2-sol`) | Redação e triagem | Permite exigir a resposta num formato fixo |
| Google Apps Script | Montagem do documento | O n8n não formata Google Docs |
| Google Drive e Docs | Documento e PDF | É onde a equipe já guarda os arquivos |

## Engenharia de prompts

O prompt final tem seis regras, e nenhuma foi escrita de antemão. A primeira tentativa era
uma única frase, e cada defeito que ela produziu virou uma regra.

| Regra | Defeito que corrige |
|---|---|
| 1 — só fatos dos dados | O modelo completava lacunas com datas e nomes inventados |
| 2 — tom de diretoria | Textos ora coloquiais demais, ora burocráticos |
| 3 — proibição de termos internos | "Sprint" e "quinzena" vazavam para o cliente |
| 4 — separação do sensível | Cobranças e atrasos apareciam no documento do cliente |
| 5 — precedência do mais recente | Correções enviadas depois eram ignoradas |
| 6 — não repetir as listas | O texto repetia etapas que o documento já lista |

A resposta é validada por esquema JSON com `strict: true`. O prompt completo e o esquema
estão na [documentação](docs/Projeto-final-Relatorio-mensal-com-IA.pdf), seção 4.

## O teste de entrada ambígua

Um registro dizia que a revisão de missão, visão e valores havia começado, mas a etapa
correspondente no cronograma continuava pendente. Os dois fatos chegaram juntos e se
contradiziam.

O modelo não escolheu um lado. Registrou na nota interna:

> Planejamento Estratégico: o registro informa o início da revisão da missão, da visão e
> dos valores, mas a etapa não consta como em andamento. Confirmar a situação.

E não escreveu nada sobre o assunto no documento do cliente.

## Resultados da execução de 27/11/2026

| | |
|---|---|
| Modelo | `gpt-6.2-sol` |
| Tokens | 1.601 de entrada, 771 de saída |
| Custo da chamada | US$ 0,011 |
| Projetos no relatório | 3 |
| Itens na nota interna | 7 |

Nenhuma das sete ressalvas apareceu no documento do cliente.

## Estrutura do repositório

```
├── README.md                  este arquivo
├── INSTALACAO.md              passo a passo de instalação
├── docs/
│   ├── Projeto-final-...pdf   documentação completa (20 páginas)
│   └── imagens/               as 14 capturas da demonstração
├── n8n/
│   ├── relatorio-mensal-gerar.json
│   └── relatorio-mensal-pdf.json
└── apps-script/
    ├── Relatorios.gs          monta e formata o Google Doc
    ├── Roteamento.gs          trecho do doPost que o n8n aciona
    └── Comuns.gs              funções compartilhadas
```

## Como rodar

O repositório traz o código, não a conta onde ele roda. Para pôr a automação de pé são
necessárias credenciais de ClickUp, OpenAI e Google, uma instância do n8n, o Google Doc que
serve de modelo e a estrutura de listas no ClickUp.

O **[INSTALACAO.md](INSTALACAO.md)** descreve cada ponto na ordem de montagem.

## Módulos do curso

| Módulo | Como entra no projeto |
|---|---|
| 1 · Fundamentos, APIs e IA Generativa | Prompt com seis regras, saída estruturada por esquema, chamada à API |
| 3 · Workflows e Data Lake | Orquestração no n8n, agendamento, integração de três APIs |
| 2 · RAG | Não utilizado: os dados vêm todos da API, não há base a consultar |
| 4 · Multiagentes | Não utilizado: as etapas do fluxo são fixas e conhecidas |

## Anonimização

Nos arquivos deste repositório o nome da empresa foi substituído por "a consultoria" e o
identificador do documento-modelo por um marcador. Os fluxos do n8n vêm apontados para o
espaço de teste. Fora isso, o código é o que está em produção.
