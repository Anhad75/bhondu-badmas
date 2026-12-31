# Bhondu & Badmas 🧡🖤

Two little 3D cats who live on your desktop, on Windows and Mac.

**Badmas** is the black one. She is a girl with blue eyes and a temper.
**Bhondu** is the orange one. He is a boy, and he loves her no matter what.

![Bhondu and Badmas](docs/cats.webp)

## Get the cats

Open the [**latest release**](../../releases/latest) and download the file for your computer:

| Your computer | Download |
| --- | --- |
| Windows 10 or 11 (64-bit) | **Bhondu-and-Badmas-windows.zip** |
| Mac with an Apple chip (M1 or newer) | **Bhondu-and-Badmas-mac-apple-chip.zip** |
| Mac with an Intel chip | **Bhondu-and-Badmas-mac-intel.zip** |

Not sure which Mac you have? Click the Apple menu → **About This Mac** and look for "Chip" or "Processor".

### On Windows

1. Right-click the zip and choose **Extract All**.
2. Open the extracted folder and double-click **Bhondu and Badmas.exe**.

> **Windows says "Windows protected your PC"?** That happens because the app isn't signed with a paid certificate. If you're happy to run it, click **More info**, then **Run anyway**.

### On a Mac

1. Double-click the zip, then drag **Bhondu and Badmas** into your **Applications** folder.
2. Double-click it. Your Mac will say it can't check the app, because the app isn't registered with Apple. Click **Done**.
3. If you're happy to run it, open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. You only do this once.

If you'd rather not, you can read the code here and [run it yourself](#run-it-from-the-code).

## Use it

The cats appear at the bottom of your screen, and a settings window opens the first time.

| I want to… | Do this |
| --- | --- |
| Hide the cats, or bring them back | Press **Ctrl + Alt + B** (Mac: **Control + Option + B**) |
| Open the settings | Click the cat icon near the clock. On a Mac, click it in the menu bar and choose **Settings…** |
| Feed them, send them to bed, make them cuddle | Use the buttons in the settings, or the cat icon's menu |
| Have them there every time I turn on my computer | Settings → **Start with Windows** (Mac: **Open when I log in**) |
| Close the app | Settings → **Quit the cats** |

On Windows, if you can't see the icon, click the small **^** arrow near the clock.

In the settings you can also change their size, how lively they are, how often Badmas gets mad, whether they climb your windows, the hearts and shadows, and the shortcut keys.

## What they do

- **Stick together:** Bhondu never leaves her side. They walk, run, climb and rest as a pair, and if something separates them, he runs straight back.
- **Go anywhere:** they climb your browser and other windows, sit on top, and jump from app to app. Close a window they're sitting on and they drop to the next one.
- **Get mad:** sometimes Badmas hisses and puffs up for no reason. Bhondu keeps trying. He pats her, licks her head, and brings food until she forgives him.
- **Love each other:** they groom each other, rub heads, and sit forehead to forehead.
- **Be clingy:** if Bhondu looks away for a second, Badmas wants to know why.
- **Eat and sleep:** the food bowl and the house appear when they're needed, then go away.

## They stay out of your way

- Every click goes straight through them to your apps.
- They turn see-through when your mouse comes near.
- They hide by themselves during full-screen games, videos and slideshows.
- They make no sound.

## Privacy

The app looks at **where** your windows are, so the cats can stand on them. It doesn't read window titles, what's inside them, or what you type. It doesn't connect to the internet.

## Remove it

In the settings, turn off **Start with Windows** (Mac: **Open when I log in**) if you turned it on, then click **Quit the cats**. Then delete the app.

## Good to know

- The cats live on your main screen only.
- When a window is maximized or close to the top of the screen, they walk just below its tabs, because there's no room above it.

## Run it from the code

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm start
```

`npm test` runs the tests, `npm run smoke` tries the real app on your screen, and `npm run build` makes the download for the computer you're on.

The cats were made in Blender with the scripts in [`tools`](tools). You only need those if you want to change how they look.

## License

[MIT](LICENSE)
