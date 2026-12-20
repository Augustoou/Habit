# Habit

Tarefas, treinos, projetos, hábitos, comida e sono num lugar só, com uma IA que roda de graça no seu próprio aparelho. Com uma conta, o PC e o celular mostram a mesma coisa. Sem internet, continua funcionando.

![As treze chamas do Habit, da Faísca ao Cosmos](docs/chamas.png)

> **In English:** Habit is an offline-first planner for tasks, workouts, projects, habits, food and sleep. It ships with a free on-device LLM (WebGPU), optional cloud models through your own API key, WebGL flames that evolve with each streak, and email accounts with incremental two-way sync on Firebase (Auth and Firestore over REST, no SDK). Plain JavaScript modules, no build step. The interface is in Brazilian Portuguese.

![Tela Hoje, com o progresso do dia, o quadro de tarefas, água, comida e sono](docs/hoje.png)

## O que ele faz

- **Hoje**: escreva "ler às 20h por 30 min" e a tarefa entra com horário e duração. Uma barra colorida mostra quanto do dia já foi feito.
- **Limite do dia**: o Habit soma o esforço das tarefas e desconta aula, trabalho e noite mal dormida. Passou do limite, ele sugere outro dia. É a proteção contra burnout.
- **Treinos**: fichas por dia da semana, com séries, carga e descanso cronometrado. Fotos, vídeos do aparelho e do YouTube tocam dentro do site. Dá para enviar a ficha pronta em foto, PDF ou texto, e ele preenche tudo.
- **Projetos**: diga o que quer fazer, sua experiência e quantas horas tem. O projeto vira etapas, com porcentagem e data prevista para terminar.
- **Foguinhos**: treze chamas que mudam conforme os dias passam. Você decide o que conta.
- **Largar um vício**: a chama muda a cada mês, e o botão "Estou quase cedendo" abre um apoio na hora da vontade, com cronômetro, os seus motivos e a IA.
- **Corpo**: peso, idade e medidas viram uma previsão de quando o objetivo chega.
- **Comida, água e sono**: escreva "2 ovos e 1 pão francês" e as calorias aparecem. O sono diz a que horas deitar.
- **Semana**: pontos de cada dia e tudo o que você fez.
- **Conta**: email e senha guardam tudo num banco de dados e juntam os seus aparelhos. Também dá para usar sem conta.

![No celular: entrar na conta, a tela Hoje e os foguinhos](docs/celular.png)

| Projetos | Treinos |
| --- | --- |
| ![Tela de um projeto com etapas e previsão](docs/projeto.png) | ![Tela Treinos](docs/treinos.png) |

![Tela Semana](docs/semana.png)

## A IA

Você escolhe quem responde em Ajustes, e pode trocar quando quiser.

| Opção | Custo | Como funciona |
| --- | --- | --- |
| Modo básico | Grátis | Já vem ligado. Regras escritas no próprio Habit, sem internet. |
| Neste aparelho | Grátis | Um modelo aberto (Gemma 2 2B, Qwen 2.5 1.5B ou Llama 3.2 3B) roda na placa de vídeo pelo [WebLLM](https://github.com/mlc-ai/web-llm). Baixa de 0,9 a 1,8 GB uma vez. Built with Llama. |
| Na nuvem, com chave | Grátis ou paga | Groq, OpenRouter, Google Gemini, OpenAI, Ollama ou outro serviço compatível. |
| Claude | Paga | API da Anthropic, pelo SDK oficial. |

Como ela foi pensada:

- **Conta é no código, conversa é na IA.** Datas, porcentagens, calorias e limites são calculados por funções testadas. O modelo explica, divide projetos e lê fichas, mas não inventa os números.
- **Se a IA falhar, o Habit não para.** Ele responde pelo modo básico e diz por quê.
- **Assunto sério não vai para o modelo.** Frases de risco recebem na hora uma resposta fixa com o CVV (188) e o SAMU (192).
- **Vício é dado sensível.** A IA na nuvem só fica sabendo se você permitir.

As chaves ficam só no aparelho: não entram no backup, na conta nem no código.

## Como abrir no PC

No Windows, dê dois cliques em `Abrir Habit.bat`. Não precisa instalar nada.

Em outro sistema, com Python:

```
python -m http.server 4787
```

Depois abra `http://localhost:4787`. Abrir o `index.html` direto não funciona, porque o navegador bloqueia módulos fora de um servidor.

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

## Como publicar e usar no celular

1. Crie um repositório público no GitHub.
2. Clique em **uploading an existing file** e arraste tudo o que está dentro desta pasta. Confirme em **Commit changes**.
3. Em **Settings**, **Pages**, escolha a branch `main`, a pasta `/ (root)` e salve.
4. Espere o endereço aparecer ali e abra no celular.
5. No Android, menu do Chrome, **Instalar app**. No iPhone, botão de compartilhar do Safari, **Adicionar à Tela de Início**.

Depois, entre no PC e no celular com o mesmo email e senha, pelo mesmo endereço publicado. O que você já tiver escrito em `localhost` fica nesse outro endereço: entre na conta por lá também, e tudo se junta.

Para ter um arquivo `.apk`, cole o endereço publicado em [pwabuilder.com](https://www.pwabuilder.com) e gere o pacote Android.

## Como foi feito

JavaScript puro em módulos, sem etapa de build. O que está na pasta é o que vai para o ar.

```
js/domain       regras e contas, sem tela: datas, energia, projetos, corpo, sono, pontos
js/ai           os quatro motores, as instruções, o modo básico e o apoio
js/components   peças de tela, e as chamas em WebGL (fire.js)
js/screens      uma tela por arquivo
js/services     conta (account.js), banco de dados (cloud.js), backup, avisos
js/config.js    endereço do seu projeto no Firebase
firestore.rules quem pode ler e gravar o quê no banco
css             cores, peças e telas
tests           testes automáticos, abrem em /tests/
```

- A tela sempre lê e grava no IndexedDB do navegador, por isso abre na hora. O `sw.js` guarda os arquivos para abrir sem internet.
- Cada mudança entra numa fila no aparelho e sobe para o Firestore em segundos. Para descer, o app pede só o que chegou depois da última vez, então uma volta sem novidades custa uma leitura.
- Se dois aparelhos mexem no mesmo registro, vale a mudança mais recente. Exclusões também viajam.
- O login e o banco são chamados direto pela API REST, sem baixar o SDK do Firebase. Com `emulator: "localhost"` em `js/config.js`, o app fala com o emulador do Firebase.
- Cada chama é um shader. Um único contexto WebGL desenha todas, a 30 quadros por segundo, e para quando ela sai da tela.
- A conversa com a IA local reaproveita o que o modelo já leu, para não reler tudo a cada pergunta.

Para rodar os testes, abra `http://localhost:4787/tests/`.

## Limites

- A IA no aparelho pede Chrome ou Edge com WebGPU e de 2 a 3 GB livres de memória de vídeo. São modelos pequenos, e erram.
- Os avisos de horário só chegam com o Habit aberto, mesmo em segundo plano.
- As previsões de corpo e de projeto são estimativas. O Habit não substitui médico, nutricionista nem psicólogo.

## Créditos

- [Preact](https://preactjs.com) (MIT) e [htm](https://github.com/developit/htm) (Apache 2.0), na pasta `vendor`.
- [WebLLM](https://github.com/mlc-ai/web-llm), [Tesseract.js](https://github.com/naptha/tesseract.js), [PDF.js](https://mozilla.github.io/pdf.js/) e o [SDK da Anthropic](https://github.com/anthropics/anthropic-sdk-typescript) (Apache 2.0), carregados do jsDelivr só quando são usados.
- Letras [Gabarito](https://github.com/naipefoundry/gabarito) e [Figtree](https://github.com/erikdkennedy/figtree) (OFL 1.1).
- Modelos: [Gemma](https://ai.google.dev/gemma/terms), [Llama 3.2](https://www.llama.com/llama3_2/license/) e [Qwen 2.5](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) (Apache 2.0).
- Alimentos: Tabela Brasileira de Composição de Alimentos (TACO, 4ª edição), NEPA/Unicamp, com complementos da USDA.
