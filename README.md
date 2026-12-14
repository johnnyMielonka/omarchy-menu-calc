# Menu Calc

I've used a MacBook for years, and whenever I needed a quick sum I just hit 
Spotlight and typed it. No app, no tab. The answer showed up right under what
I'd typed and I carried on with my day.

Then I moved to Omarchy, and I kept catching myself doing exactly that.
`Super + Space`, type `3000*36`, and nothing. Every single time it meant
opening a calculator for one multiplication and closing it again. A small
thing, but it wore on me.

So I replicated what macOS already does, right in the Omarchy menu.

![Menu Calc](preview.png)

Type a sum and the answer is the first thing in the list. `Enter` copies it and
closes the menu.

It understands `+ - * /`, and `×` and `÷` too if that's how you write them,
along with parentheses, decimals and negative numbers. `(2+3)*4`, `-5+3`,
`0.1+0.2`. When what you typed isn't a sum, nothing changes: the menu goes on
finding apps exactly like it always did.

Use `.` for decimals, never `,`. Type `3,5*2` and you get no answer at all, on
purpose: `3,5` is three and a half where I live and part of `1,000` somewhere
else, and there's no way to tell which one you meant.

Thousands separators aren't understood either, so leave them out. `1.500` reads
as one and a half, not fifteen hundred. Write `1500`, the way you would into
any calculator.

## Money and units, same line

The same box converts them. `<amount> <unit> to <unit>`, with `in` working
wherever `to` does:

```
100 usd to eur     →  92,42 EUR
1 km in mi         →  0.6214 mi
100 c to f         →  212 °F
1 tib to gib       →  1024 GiB
```

Currencies are the ECB's daily reference rates, and the row tells you which
day's rates you're looking at. Units are pure arithmetic: length, mass, volume,
area, time, data size and temperature, so no network is involved.

A few things worth knowing:

- Units resolve from context. `m` is metres before `ft` and minutes before `s`,
  so `5 m in ft` is distance and `5 m in s` is time.
- Ambiguity that can't be resolved that way gets no answer, not a guess.
- `1 km in ml` is shown, greyed out, saying the two measure different things.
  Mixing up your units is common enough that silence would just look broken.
- Temperature is converted properly, offsets included. `0 c to f` is `32 °F`,
  not `0`.
- `KB` is 1000 bytes here. Use `KiB` for 1024.

The first currency lookup of the day fetches the rates and caches them in
`~/.cache/omarchy-menu-calc/rates.json`. One request per day, and if the fetch
fails the cached numbers keep answering until it works.

## A cursor, while I was in there

The search box had no cursor. Mistype one digit in a long sum and your only way
out was deleting everything back to it. Now there's a blinking caret you can
move:

- `←` `→` move it; `Home` / `Ctrl+A` and `End` / `Ctrl+E` jump to the ends
- `Backspace` and `Delete` cut on either side of it; `Ctrl+Backspace` takes a word
- `Ctrl+U` clears

The arrow keys already meant something in this menu, and they still do. You
only get the cursor in the middle of what you typed. `←` at the very start
still goes back a level, `→` at the very end still opens the highlighted
submenu.

## Install

```bash
omarchy plugin add https://github.com/ricardosuman/omarchy-menu-calc.git --enable
omarchy restart shell
```

Your `Super + Space` binding doesn't change. Installing swaps Omarchy's menu
for this one, the same way Omarchy swaps in a menu you cloned yourself.

Copying the answer needs `wl-copy`, from the `wl-clipboard` package. It's
almost certainly already on your machine, but Omarchy doesn't formally depend
on it, so if `Enter` leaves your clipboard alone that's the thing to install.
Everything else here works without it.

## Uninstall

```bash
omarchy plugin remove ricardosuman.menu-calc
omarchy restart shell
```

The built-in menu comes straight back.

## Fair warning: this is a fork

There's nowhere to plug this in from the outside. The menu has no hook for
"add a row based on what's being typed" and none for key handling, so the only
way to build it was to copy Omarchy's menu and edit it. `Calc.js`, `Rates.js`,
`Units.js` and roughly 230 lines of `Menu.qml` are mine. Everything else is
Omarchy's, taken from the menu shipped in 4.6.1.

That has a real cost. **Installing this freezes your menu at that version.**
When Omarchy improves its own menu, you won't see it here until I fork it
again. If keeping up matters more to you than these features, skip this.

I'd rather these ended up in Omarchy itself, where no fork would be needed.
Until then, here they are.

If you're editing the code: run `omarchy restart shell` afterwards. The plugin
hot-reload will say it reloaded, but the menu keeps running the old code.

## License

MIT. Built on [Omarchy](https://github.com/basecamp/omarchy), copyright David
Heinemeier Hansson, used under the MIT License. See [LICENSE](LICENSE).
