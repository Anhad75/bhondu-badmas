# Bhondu & Badmas 🧡🖤

Two little 3D cats who live on your Windows desktop.

**Badmas** is the black one. She is a girl with blue eyes and a temper.
**Bhondu** is the orange one. He is a boy, and he loves her no matter what.

![Bhondu and Badmas](docs/cats.webp)

## Get the cats

You need Windows 10 or 11 (64-bit). You don't need to install anything else.

1. Open the [**latest release**](../../releases/latest) and download **Bhondu-and-Badmas-windows.zip**.
2. Right-click the zip and choose **Extract All**.
3. Open the extracted folder and double-click **Bhondu and Badmas.exe**.

The cats appear at the bottom of your screen.

> **Windows says "Windows protected your PC"?** That happens because the app isn't signed with a paid certificate. If you're happy to run it, click **More info**, then **Run anyway**. If not, you can read the code here and [run it yourself](#run-it-from-the-code).

## Use it

| I want to… | Do this |
| --- | --- |
| Hide the cats, or bring them back | Press **Ctrl + Alt + B** |
| Feed them, send them to bed, make them cuddle | Right-click the cat icon near the clock |
| Make them smaller or bigger | Right-click the icon → **Size** |
| Have them there every time I turn on my PC | Right-click the icon → **Start with Windows** |
| Close the app | Right-click the icon → **Quit** |

Can't see the icon? Click the small **^** arrow near the clock.

If another app already uses Ctrl + Alt + B, the cats use Ctrl + Shift + Alt + B or Ctrl + Alt + K instead. Hover over the icon to see which one.

## What they do

- **Live together:** they walk, run, chase each other, and sit side by side.
- **Go anywhere:** they climb your browser and other windows, sit on top, and jump from app to app. Close a window they're sitting on and they drop to the next one.
- **Get mad:** sometimes Badmas hisses and puffs up for no reason. Bhondu keeps trying. He pats her, licks her, and brings food until she forgives him.
- **Miss each other:** when she can't find him, she goes looking for him. Sometimes she's cross that he was gone.
- **Eat and sleep:** the food bowl and the house appear when they're needed, then go away.

## They stay out of your way

- Every click goes straight through them to your apps.
- They turn see-through when your mouse comes near.
- They hide by themselves during full-screen games, videos and slideshows.
- They make no sound.

## Privacy

The app looks at **where** your windows are, so the cats can stand on them. It doesn't read window titles, what's inside them, or what you type. It doesn't connect to the internet.

## Remove it

Right-click the icon, untick **Start with Windows** if you turned it on, and choose **Quit**. Then delete the folder.

## Good to know

- The cats live on your main screen only.
- When a window is maximized, they walk just below its tabs, because there's no room above it.

## Run it from the code

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm start
```

`npm test` runs the tests and `npm run build` makes the zip.

The cats were made in Blender with the scripts in [`tools`](tools). You only need those if you want to change how they look.

## License

[MIT](LICENSE)
