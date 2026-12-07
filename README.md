# Memo — cartões de memorização com repetição espaçada

Uma alternativa ao Anki que corre no navegador (computador, iPad, telemóvel), sem instalar nada.

**Abrir:** `index.html` · **Guia de como adicionar cartões:** `guia.html`

## Funcionalidades
- Baralhos e subbaralhos (`MATE1::Integrais`)
- Algoritmo **FSRS** (o mais moderno) ou SM-2 clássico do Anki, com retenção desejada configurável
- 5 tipos de cartão: básico, básico e invertido, escrever a resposta, omissão (cloze) e **oclusão de imagem**
- Fórmulas em LaTeX (`$V = R \cdot I$`), imagens coladas diretamente
- Estudo com teclado (espaço, 1–4, Z para desfazer) ou com gestos no iPad (tocar e deslizar)
- ⚡ Revisão rápida antes dos testes, sem alterar o agendamento
- Procurar e editar cartões com filtros (`deck:`, `tag:`, `is:due`, `is:suspended`…)
- Estatísticas: previsão, revisões por dia, retenção, intervalos, calendário e sequência de dias
- Importar `.apkg` do Anki, texto/CSV e cópias JSON; exportar JSON e texto
- **Sincronização com o Google Sheets**: os cartões vêm da folha "Revisão Espaçada" e cada resposta é gravada de volta (ver abaixo)
- Quando aberto no Claude: dados sincronizados na conta e IA para gerar cartões (de texto ou fotos) e explicar cartões

## Onde ficam os dados
- **No Claude:** na tua conta, sincronizados entre dispositivos.
- **No GitHub Pages / ficheiro local:** no armazenamento do navegador. Faz cópias de segurança em *Definições → Cópia de segurança*.

## Sincronizar com o Google Sheets
A folha é a fonte dos cartões (o Gemini preenche *Pergunta de Teste* e *Resposta Correta*); o Memo agenda com FSRS e grava de volta **Última Revisão, Avaliação, Estabilidade, Dificuldade e Histórico**. As colunas *Próxima Revisão* e *Estado* continuam a ser fórmulas da folha e nunca são tocadas.

**Instalar (uma vez, ~5 min)**
1. Na folha: *Extensões → Apps Script*. Apaga o código que lá estiver e cola o conteúdo de `apps-script/Code.gs`. Guarda.
2. Escolhe a função `configurar` e carrega em ▶ Executar (aceita as permissões). Em *Registo de execução* aparece o **token**: copia-o.
3. *Implementar → Nova implementação → Aplicação Web*: executar como **Eu**, quem tem acesso: **Qualquer pessoa**. Copia o URL (termina em `/exec`).
4. No Memo (aberto a partir do GitHub Pages ou de um ficheiro local): *Definições → Google Sheets*, cola o URL e o token e carrega em **Guardar e atualizar**.

**Como funciona**
- Cada linha da folha ganha um ID na coluna L (criado pelo script). O baralho do Memo é o valor da coluna *Caderno* (ex.: `FEELE`).
- **Atualizar** (botão ↻ Folha, ao abrir a app e ao voltar a ela): importa linhas novas e alterações de texto. Se a folha tiver uma revisão mais recente do que a do Memo, o progresso da folha ganha.
- **Responder** no Memo: a revisão fica em fila e é enviada para a folha poucos segundos depois (ou ao sair da página). Se estiveres sem rede, fica guardada e segue depois.
- **Sincronização entre dispositivos:** além dos cartões da folha, o Memo guarda numa folha à parte (**Memo (dados)**, criada pelo script; não a edites) as definições, os baralhos, os cartões criados no próprio Memo (com imagens até ~1 MB) e as estatísticas/calendário de cada dispositivo, que depois são somadas. O tema, o tamanho do texto e os gestos ficam em cada dispositivo. Em cada dispositivo basta colar o mesmo URL e token. Se alterares o mesmo cartão em dois dispositivos ao mesmo tempo, fica o texto mais recente e o cartão mais revisto.
- Se atualizares o `Code.gs` depois de já o teres implementado, usa *Implementar → Gerir implementações → ✎ → Nova versão*, senão o URL continua a correr o código antigo.
- O Memo usa o FSRS a sério: a Estabilidade e a Dificuldade que grava são as dele. O Gemini deve só **acrescentar linhas** (colunas A–D); se também recalcular E–K, o Memo e o Gemini passam a disputar os mesmos valores.
