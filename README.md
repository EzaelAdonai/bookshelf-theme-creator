# Bookshelf Theme Creator

Make your own themes for the [Bookshelf](https://github.com/AndyHazz/bookshelf.koplugin) plugin in KOReader, and see them on the shelf before they go on your Kindle.

![A picture of a skull on a white background is dropped onto a dark green bookshelf. The white goes away, the skull is made bigger, and a cat on the shelf above is moved so its tail hangs over the edge](docs/drop.gif)

## Download

From the [latest release](https://github.com/EzaelAdonai/bookshelf-theme-creator/releases/latest), for Windows 10 and 11 (64-bit):

- **Setup** installs the app and adds it to the Start menu.
- **Portable** is a single file that runs without installing. It takes a little longer to open.

The app is not signed, so Windows may say "Windows protected your PC" the first time. Press **More info**, then **Run anyway**.

It works offline and your pictures stay on your computer. The app only sends something when you press **Send to Kindle**, and then only to your Kindle, over your own Wi-Fi.

## Start

1. The app opens with an example theme, Midnight Study. Play with it, or press **Remove the example theme** to start with empty shelves.
2. Drop your pictures onto the shelf and arrange them. To change a theme you already have, press **Open** and choose the folder with its PNG pictures.
3. Press **Save** to keep the theme, or **Send to Kindle** to put it on your shelf.

When you save over an existing theme, the old versions go into a folder called `originals` inside it.

## Put it on your Kindle

With Bookshelf 7 or newer, and the Kindle on the same Wi-Fi as your PC:

1. On the Kindle, open Bookshelf's menu, then **Online tools**, then **Browse and install theme packs**. It shows an address and a code.
2. In the app, press **Send to Kindle** and type them in. The right arrow key fills in the grey part of the address.
3. When it's done, tap **Stop** on the Kindle.

![The Send to Kindle window: the address and code are typed in, a bar fills up, and it says Midnight Study is on your Kindle](docs/send.gif)

**Make zip** gives you a file instead, to send from a phone or copy by USB. A note inside the zip explains both.

## What it does

**Arrange your pieces.** Drag them to move and resize them, and choose whether each one stands, sits on the edge or hangs. Plain backgrounds are removed automatically from pictures you add, and you can clean up the rest by hand. You can also adjust outline, brightness and contrast.

**Change the background.** Use your own picture for day and for night, or make a pattern from your pieces. The shelf, the theme's name and its colours can be changed too.

![One click turns the green wallpaper into a plum pattern made of the theme's own cat, skull and raven](docs/wallpaper.gif)

**See it day or night**, in colour or in Kindle greys.

![The shelf switches to night, then to greys](docs/light.gif)

**Use the preview like the Kindle itself.** Click the book icon to slide the top card up or down, swipe to turn pages, and try the tabs, search and menu. Books go into the top card when you tap them, but they don't open.

![The top card slides up to show three shelves, a book is tapped and goes into the card, and the page turns](docs/try.gif)

## Good to know

- The preview is drawn the way the plugin draws it, at the Paperwhite's 1264 x 1680 screen size. The plugin itself picks which pieces appear on each page.
- Pieces that are SVG drawings stay in the theme, but can't be shown or changed here.
- Names in the zip are changed to plain English letters, because Bookshelf can refuse a whole zip over one other letter.
- This is a first version. Themes have not been tried on every Kindle.

## Run it from the source

The whole app is one page, `Bookshelf Theme Creator.html`, with the example theme in `starter.js` next to it. On Mac and Linux, download the source and open the page in Chrome or Edge.

To run or build the Windows app, install [Node.js](https://nodejs.org), then:

```
npm install
npm start
npm run build
```

The finished files go into `dist`.

## Credits

The shelf in the preview follows the code of [Bookshelf](https://github.com/AndyHazz/bookshelf.koplugin) by AndyHazz, rewritten in JavaScript from version 7.0.2, and uses its oak shelf and shadow pictures. This app is not an official part of Bookshelf or KOReader.

The example theme's pictures were made for this app with the help of an AI image model.

## Licence

[AGPL-3.0](LICENSE), the same as Bookshelf: free to use, change and share, as long as your version stays open too.
