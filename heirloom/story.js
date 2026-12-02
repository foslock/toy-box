// Heirloom — the family's letters, the hints and the tutorial lines.
export const LETTERS = {
  edith: {
    era: 'e1889', who: 'Edith', year: '1889', tab: 'Edith, 1889',
    head: 'Hallam Street, ten minutes past four o’clock,<br>the third of May, 1889',
    body: `<p>To whoever has my box after me —</p>
<p>My father is a clockmaker of some name in this street. His hands have shaken for three years now, and he will not have it spoken of.</p>
<p>I made this box with what he taught me, and at the bottom of it I have put the one thing he asked me to keep quiet while he lives. Keep the box. Add to it if you have something worth keeping. The heart opens last.</p>`,
    sign: 'Edith Marlow',
  },
  ruth: {
    era: 'e1944', who: 'Ruth', year: '1944', tab: 'Ruth, 1944',
    head: 'April 1944 — nights',
    body: `<p>Mum made the outside, so I’ve made a floor.</p>
<p>I work nights at the exchange now, position four-oh-seven, and I’ve signed a paper that says I may never tell anyone what I hear on those lines. So I’m telling the box instead: I hear everything. I am frightened nearly every night, and I am proud of it every morning.</p>
<p>If my June ever reads this: I was there, love. That’s all I’m allowed to say.</p>`,
    sign: 'Ruth',
  },
  june: {
    era: 'e1977', who: 'June', year: '1977', tab: 'June, 1977',
    head: 'Side A — for Mum',
    body: `<p>This is the only song I ever wrote. I meant to play it for Mum and never did. She’d have said it was too loud.</p>
<p>I tuned these bars to its first line, so if you’ve played it back, you’ve heard it. That’s more than anyone else has.</p>
<p>Carol is twelve and thinks I’m hopeless. One day she’ll have this box and roll her eyes at it. That’s all right.</p>`,
    sign: 'love, June ’77',
  },
  danny: {
    era: 'e2004', who: 'Danny', year: '2004', tab: 'Danny, 2004',
    head: 'DRAFTS (1) · not sent',
    body: `<p>ok so nan gave me the box bc mum said it was junk. dont tell mum</p>
<p>i broke the little clock on the side when i was 9. nan fixed it and never told anyone. she said if i ever want the last bit i put its hands back to the time on great great nan edith's letter</p>
<p>never found the letter lol. leaving my old phone in here. dont read my texts</p>`,
    sign: 'D',
  },
  heart: {
    era: 'e1889', who: 'Edith', year: '1889', tab: 'The heart',
    head: 'The heart of the box',
    body: `<p>So you found it.</p>
<p>Every clock in Hallam Street that carries my father’s name, I made: his name, my hands. Nobody would buy a clock made by a girl, and he could not hold a screwdriver steady any longer. We have kept the shop and each other this way.</p>
<p>I am not ashamed of it, and I am not sorry. That little plate is the only place my own name is written on my own work.</p>
<p>There is room in here for one more secret. Make it a good one.</p>`,
    sign: 'E. M.',
  },
};
export const ORDER = ['edith', 'ruth', 'june', 'danny', 'heart', 'you'];

// [stage]: three hints, vaguer to plainer
export const HINTS = {
  panel: ['One side of the box isn’t quite like the others.', 'The right-hand side has a panel with a little brass thumb-grip.', 'Turn the box to its right side and drag that panel toward the back.'],
  key: ['Something was hiding behind that panel.', 'There’s a key lying in the hollow.', 'Tap the key in the hollow on the right side to pick it up.'],
  keyhole: ['Keys go in keyholes.', 'The keyhole is on the front of the box.', 'Tap the key in your tray to hold it, then tap the keyhole on the front.'],
  wind: ['The key turns, but it wants more than a nudge.', 'Drag around the key in a circle, like winding a clock.', 'Keep winding clockwise. Two full turns lets the lid go.'],
  loupe: ['The tray inside holds more than a telephone dial.', 'There’s a brass loupe sitting in a velvet hollow.', 'Tap the loupe at the front right of the tray.'],
  lens: ['Ruth’s telegram doesn’t say much. Not in ink, anyway.', 'Look at the telegram through the loupe.', 'Tap the loupe in your tray, then look at the telegram.'],
  dial: ['Ruth wrote her position on the telegram in pencil.', 'Through the loupe, the telegram says 4 0 7.', 'Dial 4, 0, 7: drag each number’s hole round to the brass stop, then let go.'],
  play: ['June left a tape.', 'The cassette player has a PLAY key.', 'Tap the silver key on the front of the cassette player.'],
  tune: ['June tuned the coloured bars to her song.', 'Play the tape again and watch which bar shivers with each note.', 'Tap the bars: yellow, green, blue, green, red.'],
  drawer: ['Something clicked low on the front of the box.', 'There’s a drawer under the keyhole.', 'Turn to the front and drag the drawer’s brass knob toward you.'],
  flip: ['Danny left his old phone in the drawer.', 'Flip phones open.', 'Drag the top half of the phone up and over to open it.'],
  pin: ['The phone wants a PIN. Danny wrote something in the drawer.', 'His nan made the tape. Her name is on its label.', 'JUNE on the keypad: 5, 8, 6, 3.'],
  bezel: ['Something clicked on the left of the box.', 'The glass over the little clock is loose now.', 'Turn to the left side and tap the clock’s glass to open it.'],
  clock: ['Danny says: set the hands to the time on Edith’s letter.', 'Read Edith’s letter again in the book. The time is at the top.', 'Ten past four: short hand on IIII, long hand on II.'],
  done: ['You’ve opened every layer.', 'Every letter is in the book.', 'The box is yours now.'],
};

export const TUT = {
  turn: { t: 'Drag anywhere to turn the box in your hands.', k: 'Drag anywhere, or use the arrow keys, to turn the box in your hands.' },
  zoom: { t: 'Pinch to look closer. Pinch out to step back.', k: 'Scroll to look closer. Scroll back to step away.' },
  panel: { t: 'One side panel looks loose. Drag it along its groove.', k: 'One side panel looks loose. Drag it along its groove.' },
  key: { t: 'Tap the key to pick it up.', k: 'Click the key to pick it up.' },
  keyhole: { t: 'Tap the key in your tray to hold it, then tap the keyhole on the front.', k: 'Click the key in your tray to hold it, then click the keyhole on the front.' },
  wind: { t: 'Drag round the key in a circle to wind it.', k: 'Drag round the key in a circle to wind it.' },
  book: { t: 'Every letter you find goes in the book, top right. Read them again whenever you like.', k: 'Every letter you find goes in the book, top right. Read them again whenever you like.' },
  loupe: { t: 'There’s a loupe in the tray. Tap it to take it.', k: 'There’s a loupe in the tray. Click it to take it.' },
  lens: { t: 'Tap the loupe in your tray to look through it. Some things only show under glass.', k: 'Click the loupe in your tray (or press L) to look through it. Some things only show under glass.' },
  free: { t: 'That’s all the help you get. Stuck? The hint gets plainer the longer you’re stuck.', k: 'That’s all the help you get. Stuck? The hint gets plainer the longer you’re stuck.' },
};
