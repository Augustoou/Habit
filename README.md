# Habit

**Português** | [English](README.en.md)

**[Abrir o Habit](https://augustoou.github.io/Habit/)**

Tarefas, treinos, projetos, hábitos, comida e sono num lugar só, com uma IA grátis que já vem ligada. Com uma conta, o PC e o celular mostram a mesma coisa. Sem internet, continua funcionando. Em português e em inglês.

> **Projeto feito com IA.** A ideia, as escolhas e os testes de uso são meus. O código foi escrito com o Claude, da Anthropic.

![As treze chamas do Habit, da Faísca ao Cosmos](docs/chamas.png)

![Tela Hoje, com o progresso do dia, o quadro de tarefas, água, comida e sono](docs/hoje.png)

## Instale no seu celular

<img src="icons/icon-192.png" width="96" align="right" alt="Ícone do Habit: um H colorido com uma chama">

Abra **[augustoou.github.io/Habit](https://augustoou.github.io/Habit/)** no celular e siga o passo a passo do seu aparelho. O ícone do Habit vai para a tela inicial, e ele abre em tela cheia, como qualquer aplicativo. Não precisa de loja.

### Android

1. Abra o endereço no **Chrome**.
2. Toque nos **três pontinhos**, no canto de cima.
3. Toque em **Adicionar à tela inicial**. Em alguns aparelhos aparece **Instalar app**.
4. Toque em **Instalar** e confirme.
5. Procure o ícone do Habit na tela inicial ou na lista de aplicativos.

### iPhone

1. Abra o endereço no **Safari**.
2. Toque em **Compartilhar**, o quadrado com uma seta para cima. Se não aparecer, toque antes nos **três pontinhos**.
3. Role a lista e toque em **Adicionar à Tela de Início**.
4. Se aparecer a opção **Abrir como App da Web**, deixe ligada.
5. Toque em **Adicionar**. O ícone do Habit aparece na tela.

Depois de instalar, abra pelo ícone e entre com a sua conta. Tudo o que você já tiver salvo aparece ali.

No computador, é só abrir o mesmo endereço. No Chrome e no Edge, o ícone no fim da barra de endereço instala o Habit como programa.

## O que ele faz

- **Hoje**: escreva "ler às 20h por 30 min" e a tarefa entra com horário e duração. Uma barra colorida mostra quanto do dia já foi feito.
- **Limite do dia**: o Habit soma o esforço das tarefas e desconta aula, trabalho e noite mal dormida. Passou do limite, ele sugere outro dia. É a proteção contra burnout.
- **Treinos**: fichas por dia da semana, com séries, carga e descanso cronometrado. Fichas que dividem os mesmos dias podem revezar (A, B, A numa semana e B, A, B na outra). Fotos, vídeos do aparelho e do YouTube tocam dentro do site. Dá para enviar o plano da academia em PDF, foto ou texto: exercícios, fotos e links do YouTube vão para Treinos, refeições e água para Comida, e o objetivo para Corpo.
- **Projetos**: diga o que quer fazer, sua experiência e quantas horas tem. O projeto vira etapas, com porcentagem e data prevista para terminar.
- **Foguinhos**: treze chamas que mudam conforme os dias passam. Você decide o que conta.
- **Largar um vício**: a chama muda a cada mês, e o botão "Estou quase cedendo" abre um apoio na hora da vontade, com cronômetro, os seus motivos e a IA.
- **Corpo**: peso, idade e medidas viram uma previsão de quando o objetivo chega.
- **Comida, água e sono**: escreva "2 ovos e 1 pão francês" e as calorias aparecem. O sono diz a que horas deitar.
- **Semana**: pontos de cada dia e tudo o que você fez.
- **Conta**: email e senha guardam tudo num banco de dados e juntam os seus aparelhos. Também dá para usar sem conta.
- **Idioma**: o Habit percebe a língua do aparelho e abre em português ou em inglês. Dá para trocar em Ajustes e na primeira tela.

![No celular: entrar na conta, a tela Hoje e os foguinhos](docs/celular.png)

| Projetos | Treinos |
| --- | --- |
| ![Tela de um projeto com etapas e previsão](docs/projeto.png) | ![Tela Treinos](docs/treinos.png) |

![Tela Semana](docs/semana.png)

## A IA

A **IA do Habit** já vem ligada, sem conta e sem chave: é o Gemini, do Google, pelo Firebase do próprio site. Quem preferir outra troca em **Ajustes**, **Qual IA responde**.

| Opção | Custo | Como funciona |
| --- | --- | --- |
| IA do Habit | Grátis | Já vem ligada. O Gemini (`gemini-helium`, com o `gemini-3.5-flash-lite` de reserva) pelo [Firebase AI Logic](https://firebase.google.com/docs/ai-logic), no plano grátis. Pelos termos do Google, só para maiores de 18 anos. |
| Minha própria chave | Grátis ou paga | Groq, OpenRouter, Google Gemini, Claude (pelo SDK oficial da Anthropic), OpenAI, Ollama ou outro serviço compatível. |
| Neste computador | Grátis | Só no PC. Um modelo aberto (Gemma 2 2B, Qwen 2.5 1.5B ou Llama 3.2 3B) roda na placa de vídeo pelo [WebLLM](https://github.com/mlc-ai/web-llm). Baixa de 0,9 a 1,8 GB uma vez. Built with Llama. |
| Modo básico | Grátis | Regras escritas no próprio Habit, sem internet. É ele que responde quando a IA não está disponível. |

Como ela foi pensada:

- **Conta é no código, conversa é na IA.** Datas, porcentagens, calorias e limites são calculados por funções testadas. O modelo explica, divide projetos e lê fichas, mas não inventa os números.
- **Se a IA falhar, o Habit não para.** Ele responde pelo modo básico e diz por quê.
- **Assunto sério não vai para o modelo.** Frases de risco recebem na hora uma resposta fixa com o CVV (188) e o SAMU (192). Em inglês, os telefones são os do país do aparelho.
- **Vício é dado sensível.** A IA na nuvem só fica sabendo se você permitir.
- **O aviso vem antes.** No uso grátis do Gemini, o Google pode usar o que recebe para melhorar os serviços dele, e a tela de Ajustes diz isso.

As chaves próprias ficam só no aparelho: não entram no backup, na conta nem no código.

### Ligar a IA do Habit na sua cópia

Ela usa o mesmo projeto do Firebase da conta (veja a seção abaixo). Ligar é uma vez só:

1. No [console do Firebase](https://console.firebase.google.com), abra **AI Logic**, clique em **Get started** e escolha **Gemini Developer API**. Siga até o fim. Não precisa de cartão.
2. No [console do Google Cloud](https://console.cloud.google.com/security/recaptcha), em **reCAPTCHA**, crie uma chave do tipo **Website** com o domínio do seu site (por exemplo `augustoou.github.io`) e sem o desafio de caixa de seleção. Copie a chave.
3. De volta ao Firebase, em **App Check**, aba **Apps**, abra o app da Web, escolha **reCAPTCHA Enterprise**, cole a chave e salve.
4. Em [js/config.js](js/config.js), preencha `appId` (está no mesmo bloco `firebaseConfig`) e `recaptchaKey` (a chave do passo 2).

O App Check garante que só o seu site gasta a cota do seu projeto. Enquanto `appId` ou `recaptchaKey` estiverem vazios, a IA do Habit não aparece e o Habit usa o modo básico.

## Conta e banco de dados

O GitHub Pages só hospeda arquivos, então as contas e os dados ficam no [Firebase](https://firebase.google.com), do Google, no plano grátis (Spark). Ligar é uma vez só:

1. Abra o [console do Firebase](https://console.firebase.google.com), entre com a sua conta do Google e crie um projeto.
2. Em **Authentication**, aba **Sign-in method**, ligue **Email/Password** e salve.
3. Em **Firestore**, clique em **Create database**. Se ele perguntar a edição, escolha **Standard**. O local `southamerica-east1` fica em São Paulo e não dá para trocar depois. Comece em **production mode**.
4. Na aba **Rules** do Firestore, apague o que houver, cole o conteúdo de [firestore.rules](firestore.rules) e clique em **Publish**. São elas que impedem uma pessoa de ler os dados de outra, então não pule este passo.
5. Na engrenagem, em **Project settings**, **Your apps**, crie um app da Web (ícone `</>`) e copie o bloco `firebaseConfig`.
6. Abra [js/config.js](js/config.js) num editor de texto, cole o bloco no lugar do que está vazio lá e salve.

A `apiKey` desse bloco pode ficar pública: ela só diz qual é o projeto ([o que o Firebase diz sobre isso](https://firebase.google.com/docs/projects/api-keys)). Já uma chave de IA nunca deve ir para o código.

Bom saber:

- Qualquer pessoa com o endereço do site pode criar conta. Para deixar só para você, crie a sua e depois desligue a criação de contas em **Authentication**, **Settings**, **User actions**.
- Quem é dono do projeto no Firebase consegue ver os registros no console. A tela de cadastro avisa isso.
- O plano grátis dá [1 GB e, por dia, 50 mil leituras e 20 mil gravações](https://firebase.google.com/docs/firestore/quotas). Se acabar, o Habit continua funcionando no aparelho e envia no dia seguinte.
- Vão para a conta os registros, as conversas e as fotos. Vídeos gravados ficam no aparelho, porque não cabem no plano grátis.

Sem preencher `js/config.js`, o Habit funciona do mesmo jeito, só que cada aparelho fica com os seus dados.

## Como publicar a sua cópia

1. Crie um repositório público no GitHub.
2. Clique em **uploading an existing file** e arraste tudo o que está dentro desta pasta. O GitHub aceita até 100 arquivos por vez, então envie em duas partes. Confirme em **Commit changes**.
3. Em **Settings**, **Pages**, escolha a branch `main`, a pasta `/ (root)` e salve.
4. Espere alguns minutos. O endereço do site aparece nessa mesma página.

## Como foi feito

JavaScript puro em módulos, sem etapa de build. O que está na pasta é o que vai para o ar.

```
js/domain       regras e contas, sem tela: datas, energia, projetos, corpo, sono, pontos
js/ai           os motores de IA, as instruções, o modo básico e o apoio
js/components   peças de tela, e as chamas em WebGL (fire.js)
js/screens      uma tela por arquivo
js/services     conta (account.js), banco de dados (cloud.js), backup, avisos
js/i18n.js      escolha do idioma, e js/en.js com os textos em inglês
js/config.js    endereço do seu projeto no Firebase
firestore.rules quem pode ler e gravar o quê no banco
css             cores, peças e telas
tests           testes automáticos, abrem em /tests/
```

- A tela sempre lê e grava no IndexedDB do navegador, por isso abre na hora. O `sw.js` guarda os arquivos para abrir sem internet.
- Cada mudança entra numa fila no aparelho e sobe para o Firestore em segundos. Para descer, o app pede só o que chegou depois da última vez, então uma volta sem novidades custa uma leitura.
- Se dois aparelhos mexem no mesmo registro, vale a mudança mais recente. Exclusões também viajam.
- O login e o banco são chamados direto pela API REST, sem baixar o SDK do Firebase. Só a IA do Habit baixa o SDK (`js/ai/gemini.js`), e só quando é usada. Com `emulator: "localhost"` em `js/config.js`, o app fala com o emulador do Firebase.
- O código é escrito em português, e o texto em português é a chave da tradução. Os textos fixos das telas são traduzidos sozinhos, e o que a pessoa escreve nunca é alterado.
- Cada chama é um shader. Um único contexto WebGL desenha todas, a 30 quadros por segundo, e para quando ela sai da tela.
- A conversa com a IA local reaproveita o que o modelo já leu, para não reler tudo a cada pergunta.

Os testes rodam no navegador: [em português](https://augustoou.github.io/Habit/tests/) e [em inglês](https://augustoou.github.io/Habit/tests/?en).

## Limites

- A IA do Habit tem um limite grátis por dia, dividido entre todo mundo que usa o site. Quando ele acaba, o Habit responde pelo modo básico até liberar.
- A IA neste computador pede Chrome ou Edge com WebGPU e de 2 a 3 GB livres de memória de vídeo. No celular ela não aparece, porque a memória não dá conta. São modelos pequenos, e erram.
- Os avisos de horário só chegam com o Habit aberto, mesmo em segundo plano.
- As previsões de corpo e de projeto são estimativas. O Habit não substitui médico, nutricionista nem psicólogo.

## Créditos

- [Preact](https://preactjs.com) (MIT) e [htm](https://github.com/developit/htm) (Apache 2.0), na pasta `vendor`.
- [WebLLM](https://github.com/mlc-ai/web-llm), [Tesseract.js](https://github.com/naptha/tesseract.js), [PDF.js](https://mozilla.github.io/pdf.js/), o [SDK da Anthropic](https://github.com/anthropics/anthropic-sdk-typescript) e o [SDK do Firebase](https://github.com/firebase/firebase-js-sdk) (Apache 2.0), carregados do jsDelivr e do gstatic só quando são usados.
- Letra [Geist](https://github.com/vercel/geist-font), da Vercel (OFL 1.1).
- Ícones baseados no [Lucide](https://lucide.dev) (ISC).
- Modelos: [Gemma](https://ai.google.dev/gemma/terms), [Llama 3.2](https://www.llama.com/llama3_2/license/) e [Qwen 2.5](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) (Apache 2.0).
- Alimentos: Tabela Brasileira de Composição de Alimentos (TACO, 4ª edição), NEPA/Unicamp, com complementos da USDA.
