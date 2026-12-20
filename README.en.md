# Habit

[Português](README.md) | **English**

**[Open Habit](https://augustoou.github.io/Habit/)**

Tasks, workouts, projects, habits, food and sleep in one place, with an AI that runs for free on your own device. With an account, your PC and phone show the same thing. It keeps working without internet. In English and Portuguese.

> **Built with AI.** The idea, the choices and the hands-on testing are mine. The code was written with Claude, by Anthropic.

![Habit's thirteen flames, from Spark to Cosmos](docs/en/flames.png)

![Today screen, with the day's progress, the task board, water, food and sleep](docs/en/today.png)

## Install it on your phone

<img src="icons/icon-192.png" width="96" align="right" alt="Habit icon: a colorful H with a flame">

Open **[augustoou.github.io/Habit](https://augustoou.github.io/Habit/)** on your phone and follow the steps for your device. The Habit icon goes to your home screen and opens full screen, like any other app. No app store needed.

### Android

1. Open the address in **Chrome**.
2. Tap the **three dots** in the top corner.
3. Tap **Add to Home screen**. Some devices say **Install app**.
4. Tap **Install** and confirm.
5. Look for the Habit icon on your home screen or in your app list.

### iPhone

1. Open the address in **Safari**.
2. Tap **Share**, the square with an arrow pointing up. If you don't see it, tap the **three dots** first.
3. Scroll down and tap **Add to Home Screen**.
4. If you see the **Open as Web App** option, leave it on.
5. Tap **Add**. The Habit icon shows up on your screen.

After installing, open it from the icon and sign in to your account. Everything you've saved shows up there.

On a computer, just open the same address. In Chrome and Edge, the icon at the end of the address bar installs Habit as a program.

## What it does

- **Today**: write "read at 8pm for 30 min" and the task goes in with its time and duration. A colorful bar shows how much of the day is done.
- **Daily limit**: Habit adds up the effort of your tasks and takes off school, work and bad nights of sleep. Past the limit, it suggests another day. That's the protection against burnout.
- **Workouts**: routines for each day of the week, with sets, weights and a rest timer. Photos, your own videos and YouTube play inside the site. You can send your gym plan as a PDF, photo or text: exercises, pictures and YouTube links go to Workouts, meals and water to Food, and your goal to Body.
- **Projects**: say what you want to do, your experience and how many hours you have. The project becomes steps, with a percentage and an expected finish date.
- **Streaks**: thirteen flames that change as the days go by. You decide what counts.
- **Quitting an addiction**: the flame changes every month, and the "I'm about to give in" button opens support when the urge hits, with a timer, your own reasons and the AI.
- **Body**: weight, age and measurements become a forecast of when you'll reach your goal.
- **Food, water and sleep**: write "2 eggs and 1 bread roll" and the calories show up. Sleep tells you when to go to bed.
- **Week**: points for each day and everything you did.
- **Account**: an email and password keep everything in a database and connect your devices. You can also use it without an account.
- **Language**: Habit notices your device's language and opens in English or Portuguese. You can switch in Settings and on the first screen.

![On the phone: the first screen, the Today screen and the streaks](docs/en/phone.png)

| Projects | Workouts |
| --- | --- |
| ![A project with its steps and forecast](docs/en/project.png) | ![Workouts screen](docs/en/workouts.png) |

![Week screen](docs/en/week.png)

## The AI

You choose who answers in Settings, and you can change it whenever you like.

| Option | Cost | How it works |
| --- | --- | --- |
| Basic mode | Free | On from the start. Rules written in Habit itself, without internet. |
| On this device | Free | An open model (Gemma 2 2B, Qwen 2.5 1.5B or Llama 3.2 3B) runs on your graphics card through [WebLLM](https://github.com/mlc-ai/web-llm). A single download of 0.9 to 1.8 GB. Built with Llama. |
| In the cloud, with a key | Free or paid | Groq, OpenRouter, Google Gemini, OpenAI, Ollama or another compatible service. |
| Claude | Paid | Anthropic's API, through the official SDK. |

How it was designed:

- **The code does the math, the AI does the talking.** Dates, percentages, calories and limits come from tested functions. The model explains, splits projects and reads workout sheets, but doesn't make up the numbers.
- **If the AI fails, Habit doesn't stop.** It answers in basic mode and says why.
- **Serious matters don't go to the model.** Messages that show risk get a fixed answer right away, with the helpline and emergency number for the country the device is in.
- **Addiction is sensitive data.** A cloud AI only knows about it if you allow it.

Keys stay only on your device: they aren't in the backup, the account or the code.

## Account and database

GitHub Pages only hosts files, so accounts and data live in Google's [Firebase](https://firebase.google.com), on the free plan (Spark). You set it up once:

1. Open the [Firebase console](https://console.firebase.google.com), sign in with your Google account and create a project.
2. In **Authentication**, under the **Sign-in method** tab, turn on **Email/Password** and save.
3. In **Firestore**, click **Create database**. If it asks for an edition, choose **Standard**. Pick the location closest to you, because it can't be changed later. Start in **production mode**.
4. In the Firestore **Rules** tab, delete what's there, paste the contents of [firestore.rules](firestore.rules) and click **Publish**. These rules are what stops one person from reading another's data, so don't skip this step.
5. Under the gear icon, in **Project settings**, **Your apps**, create a Web app (the `</>` icon) and copy the `firebaseConfig` block.
6. Open [js/config.js](js/config.js) in a text editor, paste the block in place of the one that's there and save.

The `apiKey` in that block can be public: it only says which project it is ([what Firebase says about it](https://firebase.google.com/docs/projects/api-keys)). An AI key, on the other hand, should never go into the code.

Good to know:

- Anyone with the site's address can create an account. To keep it to yourself, create yours and then turn off sign-ups in **Authentication**, **Settings**, **User actions**.
- Whoever owns the Firebase project can see the entries in the console. The sign-up screen says so.
- The free plan gives you [1 GB and, per day, 50,000 reads and 20,000 writes](https://firebase.google.com/docs/firestore/quotas). If that runs out, Habit keeps working on the device and sends everything the next day.
- Entries, chats and photos go to the account. Recorded videos stay on the device, because they don't fit in the free plan.

With `js/config.js` empty, Habit works the same way, except each device keeps its own data.

## Publish your own copy

1. Create a public repository on GitHub.
2. Click **uploading an existing file** and drag in everything inside this folder. GitHub takes up to 100 files at a time, so send it in two parts. Confirm with **Commit changes**.
3. In **Settings**, **Pages**, choose the `main` branch, the `/ (root)` folder and save.
4. Wait a few minutes. The site's address shows up on that same page.

## How it was built

Plain JavaScript modules, with no build step. What's in the folder is what goes live.

```
js/domain       rules and math, no screens: dates, energy, projects, body, sleep, points
js/ai           the four engines, the prompts, basic mode and the support mode
js/components   interface pieces, and the WebGL flames (fire.js)
js/screens      one screen per file
js/services     account (account.js), database (cloud.js), backup, notifications
js/i18n.js      language choice, with the English texts in js/en.js
js/config.js    the address of your Firebase project
firestore.rules who can read and write what in the database
css             colors, pieces and screens
tests           automated tests, open at /tests/
```

- The screen always reads from and writes to the browser's IndexedDB, so it opens instantly. `sw.js` stores the files so it opens without internet.
- Each change goes into a queue on the device and reaches Firestore within seconds. On the way down, the app asks only for what arrived since last time, so a round with no news costs one read.
- If two devices edit the same entry, the latest change wins. Deletions travel too.
- Sign-in and the database are called directly through the REST API, without downloading the Firebase SDK. With `emulator: "localhost"` in `js/config.js`, the app talks to the Firebase emulator.
- The code is written in Portuguese, and the Portuguese text is the translation key. Fixed screen texts are translated automatically, and what the person writes is never changed.
- Each flame is a shader. A single WebGL context draws them all at 30 frames per second, and stops when they leave the screen.
- The chat with the on-device AI reuses what the model has already read, so it doesn't reread everything at each question.

The tests run in the browser: [in Portuguese](https://augustoou.github.io/Habit/tests/) and [in English](https://augustoou.github.io/Habit/tests/?en).

## Limits

- The on-device AI needs Chrome or Edge with WebGPU and 2 to 3 GB of free graphics memory. These are small models, and they make mistakes.
- Scheduled notifications only arrive while Habit is open, even in the background.
- Body and project forecasts are estimates. Habit doesn't replace a doctor, nutritionist or psychologist.

## Credits

- [Preact](https://preactjs.com) (MIT) and [htm](https://github.com/developit/htm) (Apache 2.0), in the `vendor` folder.
- [WebLLM](https://github.com/mlc-ai/web-llm), [Tesseract.js](https://github.com/naptha/tesseract.js), [PDF.js](https://mozilla.github.io/pdf.js/) and the [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) (Apache 2.0), loaded from jsDelivr only when they're used.
- [Gabarito](https://github.com/naipefoundry/gabarito) and [Figtree](https://github.com/erikdkennedy/figtree) typefaces (OFL 1.1).
- Models: [Gemma](https://ai.google.dev/gemma/terms), [Llama 3.2](https://www.llama.com/llama3_2/license/) and [Qwen 2.5](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) (Apache 2.0).
- Food values: the Brazilian Food Composition Table (TACO, 4th edition), NEPA/Unicamp, complemented by the USDA.
