<p align="center"><img src="docs/splash.png" width="640" alt="Splash screen with the full moon"></p>

# Full-Luna!

**Unofficial**, free client to use Amazon Luna on SteamOS and similar systems, with a gamepad and without opening a browser. By Fabio Bisesti.

> Independent project: not affiliated with, endorsed or sponsored by Amazon. Amazon and Amazon Luna are trademarks of their respective owners. The app contains no games and unlocks nothing: you need your own account with access to Luna, and the terms of the service apply.

> ## ⚠️ Armada OS (Retroid Pocket): one app per boot
>
> On a Retroid Pocket Mini with Armada OS, in Gaming Mode, the **first** app you open after turning the console on works and closes normally. If you then open a **second** one (even the same app, or [Full-Box!](https://github.com/fabioscrive/Full-Box)), it may load very slowly and **the console may freeze when it closes**.
>
> - **Reboot the console before opening another app, or before opening this one again.**
> - If it is already frozen, hold the power button for 10-15 seconds, then turn it back on.
>
> The cause is not known yet: it may be the apps or Armada OS. The problem has not been reported on Steam Deck.

## Features

- Launches from the Steam library, in full screen.
- Passes a single gamepad to Luna, even when Steam Input shows two (the real one and the virtual one).
- Has two exclusive modes, **Controller only** and **Mouse only**, so Luna does not mix them up.
- On the sign-in page, the stick moves a cursor.
- Has a small browser with favorites and a gamepad keyboard, handy for hotel Wi-Fi: L3 + R3 > **Browser and favorites**.
- Has its own menu: A/B swap, zoom, country, stream statistics, quit.

<img src="docs/menu.png" width="640" alt="Full-Luna! menu">

## Status

| Device | Package | Status |
| --- | --- | --- |
| Steam Deck (SteamOS) | `SteamDeck-x86_64` | **Works**: tested with versions before 1.1.1 |
| Steam Machine (SteamOS) | `SteamDeck-x86_64` | To be confirmed |
| Retroid Pocket Mini (Armada OS) | `Retroid-ARM64` | **Works with a limitation**: tested with 1.1.1. Open **only one app per boot** (see the warning above) and read the [tips](#tips) |

Version 1.2.0 translates the app into English.

## Installation

You only do this once, in **Desktop Mode**. No administrator password is needed.

### 1. Download

From the [Releases](https://github.com/fabioscrive/Full-Luna/releases/latest) page, download the file for your device:

- **Steam Deck, Steam Machine or PC:** `Full-Luna-1.2.0-SteamDeck-x86_64.tar.gz`
- **Retroid Pocket with Armada OS:** `Full-Luna-1.2.0-Retroid-ARM64.tar.gz`

### 2. Install

Open **Konsole**, paste the command for your device and press Enter.

Steam Deck, Steam Machine or PC:

```bash
cd "$(xdg-user-dir DOWNLOAD)" && tar -xzf Full-Luna-1.2.0-SteamDeck-x86_64.tar.gz && bash Full-Luna/install.sh
```

Retroid Pocket with Armada OS:

```bash
cd "$(xdg-user-dir DOWNLOAD)" && tar -xzf Full-Luna-1.2.0-Retroid-ARM64.tar.gz && bash Full-Luna/install.sh
```

At the end you should see "Installed in …/Applications/Full-Luna".

> The ARM version is made for **Armada OS**, not for Android. It has not been tested on other ARM Linux systems.

### 3. Add it to Steam

1. In Steam, open **Games > Add a Non-Steam Game to My Library > Browse**.
2. Choose **All files** as the file type and go to `Applications/Full-Luna` in your home folder (on the Deck: `/home/deck/Applications/Full-Luna`).
3. Select **`full-luna`**, not `full-luna-bin`, and confirm.

Library covers are in the `steam-artwork` folder.

### 4. First launch

1. Go back to **Gaming Mode** and open **Library > Non-Steam**.
2. Press the controller icon and choose the **Gamepad** layout.
3. Launch the app and sign in to Amazon: the left stick moves the cursor, A clicks, Y opens the keyboard.
4. If Luna mixes up gamepad and mouse, hold L3 + R3 and set **Controls: Controller only**.

The country is taken from the system language on first launch. To change it: L3 + R3 > **Country**.

### Tips

**On all devices**

- For the first Luna sign-in, connect a **mouse and keyboard**: entering your Amazon details is much easier.

**Retroid Pocket with Armada OS**

- **The GPU is on from the start.** You no longer need to change the video mode on first launch.
- **If nothing appears at startup**, close and reopen: the app switches to a safer video mode by itself.
- **If the console freezes** and you have to force it off, the app starts with "No GPU" after the reboot. To turn it back on: L3 + R3 > **Video (after restart)** > **GPU**, then quit and reopen the app.
- **Launching from Gaming Mode may take a while**, especially the first time. Wait, without launching it again. Measured times are in `~/.config/Full-Luna/startup.txt`.
- **In Desktop Mode the app does not rescale the resolution.** Use Gaming Mode to play.
- **L3 and R3:** pressing the sticks may have no effect in game. A fix is included since 1.0.7, but it still needs confirmation. Steam Deck does not have this problem.

### Updating

Download the new version and repeat step 2. The Steam entry, your Amazon sign-in and your settings are kept.

### Uninstalling

```bash
rm -rf ~/Applications/Full-Luna ~/.local/share/applications/full-luna.desktop
```

To also delete your Amazon sign-in and settings: `rm -rf ~/.config/Full-Luna`. Then remove the entry from the Steam library.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| Luna does not see the gamepad | Choose the Gamepad layout in Steam and press a button. In the menu, **Gamepad test** shows what reaches the app |
| Double presses or mixed-up controls | Menu > **Controls: Controller only** |
| A and B swapped | Menu > **Swap A/B and X/Y** |
| Choppy video | Menu > change **Video**, then restart the app |
| Armada OS: very slow loading or freeze on closing | Reboot and open only one app per boot |
| The app does not open | Start it from Konsole with `~/Applications/Full-Luna/full-luna` and open an [issue](https://github.com/fabioscrive/Full-Luna/issues) with the message you see |

## Controls

| Button | Action |
| --- | --- |
| L3 + R3 held for half a second, or F10 | Full-Luna! menu |
| L3 + R3 held for three seconds | Quits immediately |
| View + Menu held for half a second | Switches between "Controller only" and "Mouse only" |
| Left stick, with the cursor on | Moves the cursor |
| A / X, with the cursor on | Left / right click |
| B, with the cursor on | Esc in Luna, previous page elsewhere |
| Y, with the cursor on | Steam keyboard |

## Privacy

You sign in on Amazon's own pages. The app does not collect data or send any to the author. The session stays on the device, in `~/.config/Full-Luna`.

## Building

You need Linux and Node.js 22 or later.

```bash
npm install
bash build.sh
npm test      # requires xvfb
```

Packages are written to `dist/`. Tests use a simulated page, not the real service.

## License

Code under the [MIT](LICENSE) license. Third-party components: [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
