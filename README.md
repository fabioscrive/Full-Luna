<p align="center"><img src="docs/avvio.png" width="640" alt="Schermata di avvio con la luna piena"></p>

# Full-Luna!

Client **non ufficiale** e gratuito per usare Amazon Luna su SteamOS e sistemi simili, con il pad e senza aprire un browser. Di Fabio Bisesti.

*Unofficial, free client to use Amazon Luna on SteamOS with a gamepad, no browser needed. Interface in Italian.*

> Progetto indipendente: non è affiliato ad Amazon, né approvato o sponsorizzato da Amazon. Amazon e Amazon Luna sono marchi dei rispettivi titolari. L'app non contiene giochi e non sblocca nulla: serve un tuo account con accesso a Luna, e valgono i termini d'uso del servizio.

## Cosa fa

- Si avvia dalla libreria di Steam, a schermo intero.
- Passa a Luna un solo pad, anche quando Steam Input ne mostra due (quello vero e quello virtuale).
- Ha due modalità esclusive, **Solo controller** e **Solo mouse**, così Luna non le confonde.
- Nella pagina di accesso muovi un cursore con lo stick.
- Ha un menu proprio: scambio A/B, zoom, paese, statistiche dello stream, uscita.

<img src="docs/menu.png" width="640" alt="Menu di Full-Luna!">

## Installazione

1. Dalla pagina **Releases** scarica il pacchetto per il tuo dispositivo:
   - `SteamDeck-x86_64` per Steam Deck e PC;
   - `Retroid-ARM64` per console ARM, come Retroid con Armada OS.
2. In modalità Desktop apri Konsole nella cartella dei download ed esegui:

   ```bash
   tar -xzf Full-Luna-*.tar.gz && bash Full-Luna/installa.sh
   ```

3. Se non compare in Steam: **Giochi > Aggiungi un gioco non di Steam > Sfoglia** e scegli `Applications/Full-Luna/full-luna` nella tua cartella Home.
4. Nelle impostazioni controller scegli il modello **Gamepad**.

## Comandi

| Tasto | Azione |
| --- | --- |
| L3 + R3 tenuti mezzo secondo, o F10 | Menu di Full-Luna! |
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
