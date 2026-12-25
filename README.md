<p align="center"><img src="docs/avvio.png" width="640" alt="Schermata di avvio con la luna piena"></p>

# Full-Luna!

Client **non ufficiale** e gratuito per usare Amazon Luna su SteamOS e sistemi simili, con il pad e senza aprire un browser. Di Fabio Bisesti.

*Unofficial, free client to use Amazon Luna on SteamOS with a gamepad, no browser needed. Interface in Italian.*

> Progetto indipendente: non è affiliato ad Amazon, né approvato o sponsorizzato da Amazon. Amazon e Amazon Luna sono marchi dei rispettivi titolari. L'app non contiene giochi e non sblocca nulla: serve un tuo account con accesso a Luna, e valgono i termini d'uso del servizio.

> ## ⚠️ Armada OS (Retroid Pocket): una sola app per accensione
>
> Su Retroid Pocket Mini con Armada OS, in modalità Gioco, la **prima** app aperta dopo l'accensione funziona e si chiude bene. Se poi ne apri una **seconda** (anche la stessa, o [Full-Box!](https://github.com/fabioscrive/Full-Box)), il caricamento può essere lentissimo e **alla chiusura la console può bloccarsi**.
>
> - **Prima di aprire un'altra app, o di riaprire questa, riavvia la console.**
> - Se si è già bloccata, tieni premuto il tasto di accensione per 10-15 secondi, poi riaccendi.
>
> La causa non è ancora chiara: può dipendere dalle app o da Armada OS. Su Steam Deck il problema non è stato segnalato.
>
> *English: on Armada OS, open only one app per boot. Launching a second one (or the same one again) may load very slowly and freeze the console on exit. Reboot before opening another app.*

## Cosa fa

- Si avvia dalla libreria di Steam, a schermo intero.
- Passa a Luna un solo pad, anche quando Steam Input ne mostra due (quello vero e quello virtuale).
- Ha due modalità esclusive, **Solo controller** e **Solo mouse**, così Luna non le confonde.
- Nella pagina di accesso muovi un cursore con lo stick.
- Ha un piccolo browser con preferiti e tastiera da pad, utile per il Wi-Fi degli hotel: L3 + R3 > **Browser e preferiti**.
- Ha un menu proprio: scambio A/B, zoom, paese, statistiche dello stream, uscita.

<img src="docs/menu.png" width="640" alt="Menu di Full-Luna!">

## Stato

| Dispositivo | Pacchetto | Stato |
| --- | --- | --- |
| Steam Deck (SteamOS) | `SteamDeck-x86_64` | **Funziona**: provata con versioni precedenti alla 1.1.1 |
| Steam Machine (SteamOS) | `SteamDeck-x86_64` | Da confermare |
| Retroid Pocket Mini (Armada OS) | `Retroid-ARM64` | **Funziona con un limite**: provata con la 1.1.1. Apri **una sola app per accensione** (vedi l'avviso sopra) e leggi i [consigli](#consigli) |

## Installazione

Si fa una volta sola, in **modalità Desktop**. Non serve la password di amministratore.

### 1. Scarica

Dalla pagina [Releases](https://github.com/fabioscrive/Full-Luna/releases/latest) scarica il file per il tuo dispositivo:

- **Steam Deck o PC:** `Full-Luna-1.1.1-SteamDeck-x86_64.tar.gz`
- **Retroid Pocket con Armada OS:** `Full-Luna-1.1.1-Retroid-ARM64.tar.gz`

### 2. Installa

Apri **Konsole**, incolla il comando per il tuo dispositivo e premi Invio.

Steam Deck o PC:

```bash
cd "$(xdg-user-dir DOWNLOAD)" && tar -xzf Full-Luna-1.1.1-SteamDeck-x86_64.tar.gz && bash Full-Luna/installa.sh
```

Retroid Pocket con Armada OS:

```bash
cd "$(xdg-user-dir DOWNLOAD)" && tar -xzf Full-Luna-1.1.1-Retroid-ARM64.tar.gz && bash Full-Luna/installa.sh
```

Alla fine deve comparire "Installato in …/Applications/Full-Luna".

> La versione ARM è pensata per **Armada OS**, non per Android. Su altri sistemi Linux ARM non è stata provata.

### 3. Aggiungila a Steam

1. In Steam apri **Giochi > Aggiungi un gioco non di Steam alla mia libreria > Sfoglia**.
2. Scegli **Tutti i file** come tipo di file e vai in `Applications/Full-Luna`, nella tua cartella Home (sulla Deck: `/home/deck/Applications/Full-Luna`).
3. Seleziona **`full-luna`**, non `full-luna-bin`, e conferma.

Le copertine per la libreria sono nella cartella `grafica-steam`.

### 4. Primo avvio

1. Torna in **modalità Gioco** e apri **Libreria > Non di Steam**.
2. Premi l'icona del controller e scegli il modello **Gamepad**.
3. Avvia l'app e accedi ad Amazon: lo stick sinistro muove il cursore, A clicca, Y apre la tastiera.
4. Se Luna confonde pad e mouse, tieni premuti L3 + R3 e imposta **Comandi: Solo controller**.

### Consigli

**Su tutti i dispositivi**

- Per il primo accesso a Luna collega **mouse e tastiera**: inserire i dati di Amazon è molto più comodo.

**Retroid Pocket con Armada OS**

- **La scheda grafica è attiva da subito.** Non serve più cambiare la modalità video al primo avvio.
- **Se all'avvio non compare nulla**, chiudi e riapri: l'app passa da sola a una modalità video più prudente. La voce "Hardware forzato" su Armada OS non c'è più, perché impediva l'avvio.
- **Se la console si blocca** e devi forzare lo spegnimento, al riavvio l'app parte da sola "Senza scheda grafica". Per riattivarla: L3 + R3 > **Video (al riavvio)** > **Scheda grafica**, poi esci e riapri l'app.
- **L'avvio dalla modalità Gioco può richiedere un po' di tempo**, soprattutto la prima volta. Aspetta, senza riavviarla. I tempi misurati sono nel file `~/.config/Full-Luna/avvio.txt`.
- **In modalità Desktop l'app non ridimensiona la risoluzione.** Per giocare usa la modalità Gioco.
- **L3 e R3:** nelle versioni precedenti la pressione degli analogici poteva non avere effetto in partita. Dalla 1.0.7 c'è una correzione ancora da confermare. Sulla Steam Deck il problema non c'è.

### Aggiornare

Scarica la nuova versione e ripeti il passo 2. La voce in Steam e l'accesso ad Amazon restano.

### Disinstallare

```bash
rm -rf ~/Applications/Full-Luna ~/.local/share/applications/full-luna.desktop
```

Per cancellare anche l'accesso ad Amazon e le impostazioni: `rm -rf ~/.config/Full-Luna`. Poi togli la voce dalla libreria di Steam.

## Se qualcosa non va

| Problema | Soluzione |
| --- | --- |
| Luna non vede il pad | Scegli il modello Gamepad in Steam e premi un tasto. Dal menu, **Prova pad** mostra che cosa arriva all'app |
| Tasti doppi o comandi confusi | Menu > **Comandi: Solo controller** |
| A e B invertiti | Menu > **Scambia A/B e X/Y** |
| Video a scatti | Menu > cambia **Video**, poi riavvia l'app |
| Armada OS: caricamento lentissimo o blocco alla chiusura | Riavvia e apri una sola app per accensione |
| L'app non si apre | Avviala da Konsole con `~/Applications/Full-Luna/full-luna` e apri una segnalazione in [Issues](https://github.com/fabioscrive/Full-Luna/issues) con il messaggio che vedi |

## Installation (English)

In Desktop Mode, download the package for your device from [Releases](https://github.com/fabioscrive/Full-Luna/releases/latest), then run in Konsole (use the `Retroid-ARM64` file name on Retroid Pocket with Armada OS):

```bash
cd "$(xdg-user-dir DOWNLOAD)" && tar -xzf Full-Luna-1.1.1-SteamDeck-x86_64.tar.gz && bash Full-Luna/installa.sh
```

In Steam choose **Games > Add a Non-Steam Game > Browse**, show all files, and pick `Applications/Full-Luna/full-luna` in your home folder. In Gaming Mode select the **Gamepad** controller layout. Hold L3 + R3 for the app menu. Tip: connect a mouse and keyboard for the first Luna sign-in. On Armada OS, launching from Gaming Mode may take a while and the app does not rescale in Desktop Mode. Pressing the analog sticks (L3/R3) had no effect in game in earlier versions; 1.0.7 and later include a fix that still needs confirmation.

## Comandi

| Tasto | Azione |
| --- | --- |
| L3 + R3 tenuti mezzo secondo, o F10 | Menu di Full-Luna! |
| L3 + R3 tenuti tre secondi | Esce subito |
| Visualizza + Menu tenuti mezzo secondo | Passa da "Solo controller" a "Solo mouse" |
| Stick sinistro, con il cursore attivo | Muove il cursore |
| A / X, con il cursore attivo | Clic sinistro / destro |
| B, con il cursore attivo | Esc in Luna, pagina precedente altrove |
| Y, con il cursore attivo | Tastiera di Steam |

## Privacy

L'accesso avviene sulle pagine di Amazon. L'app non raccoglie e non invia dati all'autore. La sessione resta sul dispositivo, in `~/.config/Full-Luna`.

## Compilare

Servono Linux e Node.js 22 o successivo.

```bash
npm install
bash build.sh
npm test      # richiede xvfb
```

I pacchetti finiscono in `dist/`. Le prove usano una pagina simulata, non il servizio reale.

## Licenza

Codice sotto licenza [MIT](LICENSE). Componenti di terzi: [LICENZE-TERZI.md](LICENZE-TERZI.md).
