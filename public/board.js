/* Vaikunthapali — board data + rules engine.
   Shared by the browser (window.VKP) and Node (require).
   Board layout follows the Mohan Publications Telugu board: 12 x 11 = 132 squares,
   numbered boustrophedon, 132 at top-left running right to 121, then 111 -> 120, etc. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VKP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOTAL = 132;        // last numbered square
  var SVARGHA = 133;      // Svargadhama, beyond 132
  var VIRAT = 67;         // Virat Svarupa, the centre of the board — exact landing wins
  var MERIT = 122;        // reach this and the snakes no longer bite
  var PATALA = 0;         // the netherworld the tokens start in

  // te: Telugu name on the square, en: English gloss.
  var NAMES = [
    ['కోతి', 'Monkey'], ['మాయ', 'Illusion'], ['చిన్న పాము', 'The small serpent'],
    ['క్రోధం', 'Anger'], ['లోభం', 'Greed'], ['మోహం', 'Delusion'],
    ['మదం', 'Intoxication'], ['మాత్సర్యం', 'Envy'], ['కామం', 'Desire'],
    ['వరాహం', 'Boar'], ['జంతుజన్మ', 'Animal birth'], ['మనుష్యజన్మ', 'Human birth'],
    ['శ్రవణం', 'Listening'], ['సత్సంగం', 'Good company'], ['పరసేవ', 'Service to others'],
    ['సుగుణం', 'Good nature'], ['దానధర్మం', 'Charity'], ['సత్యం', 'Truth'],
    ['నిష్ఠ', 'Steadfastness'], ['సంతోషం', 'Contentment'], ['అసూయ', 'Fruit of envy'],
    ['భయం', 'Fear'], ['అహింస', 'Non-violence'], ['క్షమ', 'Forgiveness'],
    ['శాంతి', 'Peace'], ['ద్వేషం', 'Hatred'], ['ఆశ', 'Craving'],
    ['సాలోక్యం', 'Dwelling in his presence'], ['సామీప్యం', 'Nearness'], ['శ్రద్ధ', 'Faith'],
    ['నిరాశ', 'Despair'], ['పుణ్యం', 'Merit'], ['జపం', 'Repetition of the name'],
    ['అహంకారం', 'Pride'], ['దయ', 'Compassion'], ['ధ్యానం', 'Meditation'],
    ['తపస్సు', 'Austerity'], ['నిత్యపూజ', 'Daily worship'], ['వినయం', 'Humility'],
    ['జ్ఞానం', 'Knowledge'], ['వైరాగ్యం', 'Dispassion'], ['వివేకం', 'Discernment'],
    ['సంశయం', 'Doubt'], ['కపటం', 'Deceit'], ['మోక్షేచ్ఛ', 'Longing for release'],
    ['శీలం', 'Character'], ['ఉపవాసం', 'Fasting'], ['నింద', 'Slander'],
    ['క్రూరత', 'Cruelty'], ['పశ్చాత్తాపం', 'Repentance'], ['విశ్వాసం', 'Trust'],
    ['సత్కర్మ', 'Good deeds'], ['అనృతం', 'Untruth'], ['శరణాగతి', 'Surrender'],
    ['దుర్యోధనుడు', 'Duryodhana'], ['మైత్రి', 'Friendship'], ['దాతృత్వం', 'Generosity'],
    ['ధర్మం', 'Righteousness'], ['న్యాయం', 'Justice'], ['కీర్తి', 'Fame'],
    ['స్వార్థం', 'Selfishness'], ['మద్యపానం', 'Drink'], ['భక్తి', 'Devotion'],
    ['సేవాభావం', 'Spirit of service'], ['చిత్తశుద్ధి', 'Purity of heart'], ['ఉపరతి', 'Withdrawal'],
    ['విరాట్ స్వరూపం', 'The Virat form'], ['బ్రహ్మచర్యం', 'Continence'], ['ఋణం', 'Debt'],
    ['ఓర్పు', 'Patience'], ['సదాచారం', 'Good conduct'], ['మౌనం', 'Silence'],
    ['హింస', 'Violence'], ['యజ్ఞం', 'Sacrifice'], ['కర్కోటకుడు', 'Karkotaka'],
    ['తపోధనం', 'Wealth of austerity'], ['స్వాధ్యాయం', 'Self-study'], ['మునివృత్తి', 'Sagehood'],
    ['పరోపకారం', 'Helping others'], ['సంతృప్తి', 'Satisfaction'], ['దుర్గుణం', 'Bad nature'],
    ['ప్రాయశ్చిత్తం', 'Atonement'], ['బ్రహ్మలోకం', 'World of Brahma'], ['కోపాగ్ని', 'Fire of anger'],
    ['ధర్మబోధ', 'Teaching of dharma'], ['సత్ప్రవర్తన', 'Right living'], ['సన్మార్గం', 'The good path'],
    ['స్వర్గలోకం', 'Svarga'], ['భూలోకం', 'Bhuloka'], ['భువర్లోకం', 'Bhuvarloka'],
    ['జనలోకం', 'Janaloka'], ['దురాశ', 'Greed'], ['దంభం', 'Hypocrisy'],
    ['పాపం', 'Sin'], ['గర్వం', 'Arrogance'], ['సజ్జనత', 'Company of the good'],
    ['పరమశాంతి', 'Supreme peace'], ['నరకం', 'Naraka'], ['రాక్షసుడు', 'The demon'],
    ['కృతజ్ఞత', 'Gratitude'], ['సత్యలోకం', 'Satyaloka'], ['శివలోకం', 'Shivaloka'],
    ['వైకుంఠద్వారం', 'Gate of Vaikuntha'], ['దేవలోకం', 'Devaloka'], ['మహాలోకం', 'Maharloka'],
    ['అరుకాషుడు', 'Arukasha'], ['పితృలోకం', 'Pitruloka'], ['గంధర్వలోకం', 'Gandharvaloka'],
    ['యక్షలోకం', 'Yakshaloka'], ['కిన్నరలోకం', 'Kinnaraloka'], ['సిద్ధలోకం', 'Siddhaloka'],
    ['చారణలోకం', 'Charanaloka'], ['విద్యాధరలోకం', 'Vidyadharaloka'], ['మునిలోకం', 'Muniloka'],
    ['వైకుంఠం', 'Vaikuntha'], ['శ్రీవైకుంఠం', 'Sri Vaikuntha'], ['కైలాసం', 'Kailasa'],
    ['తపోలోకం', 'Tapoloka'], ['పరమపదం', 'Paramapada'], ['మోక్షద్వారం', 'Gate of liberation'],
    ['అహంకారం', 'Arrogance at the gate'], ['పుణ్యపథం', 'Path of merit'], ['ధర్మపథం', 'Path of dharma'],
    ['జ్ఞానపథం', 'Path of knowledge'], ['భక్తిపథం', 'Path of devotion'], ['ప్రపత్తి', 'Surrender'],
    ['తురీయం', 'The fourth state'], ['కైవల్యం', 'Kaivalya'], ['నిర్వాణం', 'Nirvana'],
    ['పరమాత్మ', 'The supreme self'], ['సచ్చిదానంద', 'Being, awareness, bliss'], ['మహావైకుంఠం', 'Great Vaikuntha']
  ];

  /* Ladders: foot -> top. Feet at 16, 17, 19, 30, 38, 41, 52, 63, 65, 74, 79, 87.
     Documented on the Mohan rule sheet: the feet 16, 19, 30, 41, 52, 63, 65, 74, 79, 87,
     and the two destinations 16 -> 28 and 65 -> 105 (63 -> 83 is given on the Telugu
     tradition write-ups). The remaining destinations are editorial: no published sheet
     states them, and every printed board differs. */
  var LADDERS = { 16: 28, 17: 32, 19: 36, 30: 45, 38: 46, 41: 58, 52: 71, 63: 83, 65: 105, 74: 88, 79: 96, 87: 101 };
  var LADDER_DOC = { 16: 1, 19: 1, 30: 1, 41: 1, 52: 1, 63: 1, 65: 1, 74: 1, 79: 1, 87: 1 };

  /* Snakes: head -> tail. Documented: 26 -> 3 (and 3 itself drops to patala),
     55 -> 12, 75 -> 10, 106 -> 1, 121 -> 99. The rest are editorial. */
  var SNAKES = { 3: PATALA, 26: 3, 34: 21, 44: 31, 48: 39, 53: 42, 55: 12, 62: 50, 75: 10, 84: 73, 92: 81, 106: 1, 121: 99 };
  var SNAKE_DOC = { 3: 1, 26: 1, 55: 1, 75: 1, 106: 1, 121: 1 };

  // Squares whose name is attested on a published Telugu board / write-up.
  var DOC_NAMES = [1, 3, 10, 12, 16, 26, 28, 53, 55, 63, 65, 74, 75, 83, 99, 105, 106, 107, 115, 117, 118, 121, 122];

  var SQUARES = NAMES.map(function (pair, i) {
    var n = i + 1;
    return {
      n: n,
      te: pair[0],
      en: pair[1],
      ladder: LADDERS[n] || 0,
      snake: Object.prototype.hasOwnProperty.call(SNAKES, n) ? SNAKES[n] : null,
      doc: DOC_NAMES.indexOf(n) >= 0 || !!LADDER_DOC[n] || !!SNAKE_DOC[n]
    };
  });

  function square(n) {
    if (n === PATALA) return { n: 0, te: 'పాతాళం', en: 'Patala, the netherworld' };
    if (n === SVARGHA) return { n: SVARGHA, te: 'స్వర్గధామం', en: 'Svargadhama' };
    return SQUARES[n - 1];
  }

  /* ---------- rules ---------- */

  function newGame(players, opts) {
    opts = opts || {};
    return {
      started: false,
      throwType: opts.throwType === 'die' ? 'die' : 'shells',
      turn: 0,
      winner: null,
      seq: 0,
      log: [],
      players: players.map(function (p, i) {
        return { id: p.id, name: p.name, token: p.token, colour: p.colour || COLOURS[i % COLOURS.length],
                 pos: PATALA, returning: false, dir: -1, merit: false, rolls: 0, done: false };
      })
    };
  }

  var COLOURS = ['#c2410c', '#1d4ed8', '#15803d', '#a21caf'];

  /* One turn: a throw of `value` for the player whose turn it is.
     Log entries carry structured data (e.k plus params) so the client can write them
     in Telugu, in English, or in both. Returns { state, events, extraRoll }. */
  function playRoll(state, value) {
    var s = JSON.parse(JSON.stringify(state));
    var p = s.players[s.turn];
    var ev = [];
    s.seq++;
    p.rolls++;
    s.lastRoll = value;
    s.lastBy = p.id;
    s.log.push({ seq: s.seq, by: p.id, e: { k: 'throw', v: value } });

    if (value === 0) {
      s.log.push({ seq: s.seq, by: p.id, e: { k: 'noStep' } });
      return { state: s, events: [{ t: 'roll', v: 0, by: p.id }], extraRoll: false };
    }

    if (p.returning) {
      ev.push({ t: 'roll', v: value, by: p.id });
      // Pendulum on the return leg: pace back and forth until the throw lands exactly on Virat.
      var t = p.pos + p.dir * value;
      if (p.dir < 0 && t === VIRAT) {
        p.pos = VIRAT; p.done = true; s.winner = p.id;
        ev.push({ t: 'win', by: p.id });
        ev.push({ t: 'land', n: VIRAT, by: p.id });
        s.log.push({ seq: s.seq, by: p.id, e: { k: 'win' } });
        return { state: s, events: ev, extraRoll: false };
      }
      if (p.dir < 0 && t < VIRAT) {
        p.pos = VIRAT + (VIRAT - t); p.dir = 1;
        ev.push({ t: 'bounce', at: VIRAT });
        s.log.push({ seq: s.seq, by: p.id, e: { k: 'bounceLow' } });
      } else if (p.dir > 0 && t > SVARGHA) {
        p.pos = SVARGHA - (t - SVARGHA); p.dir = -1;
        ev.push({ t: 'bounce', at: SVARGHA });
        s.log.push({ seq: s.seq, by: p.id, e: { k: 'bounceHigh' } });
      } else {
        p.pos = t;
      }
      ev.push({ t: 'land', n: p.pos, by: p.id });
      s.log.push({ seq: s.seq, by: p.id, e: { k: 'return', n: p.pos } });
      return { state: s, events: ev, extraRoll: false };
    }

    ev.push({ t: 'roll', v: value, by: p.id });
    var target = p.pos + value;

    if (target > TOTAL) {
      p.pos = SVARGHA; p.returning = true; p.dir = -1;
      ev.push({ t: 'svargam', by: p.id });
      s.log.push({ seq: s.seq, by: p.id, e: { k: 'svargam' } });
      return { state: s, events: ev, extraRoll: false };
    }

    p.pos = target;
    ev.push({ t: 'land', n: p.pos, by: p.id });

    var guard = 0, climbed = false, chain = [];
    while (guard++ < 8) {
      var here = square(p.pos);
      if (here.ladder) {
        chain.push({ from: p.pos, to: here.ladder, kind: 'ladder' });
        s.log.push({ seq: s.seq, by: p.id, e: { k: 'ladder', from: p.pos, to: here.ladder } });
        p.pos = here.ladder;
        climbed = true;
        continue;
      }
      if (here.snake !== null && here.snake !== undefined && !p.merit) {
        chain.push({ from: p.pos, to: here.snake, kind: 'snake' });
        s.log.push({ seq: s.seq, by: p.id, e: { k: 'snake', from: p.pos, to: here.snake } });
        p.pos = here.snake;
        continue;
      }
      break;
    }

    if (p.pos >= MERIT) {
      if (!p.merit) s.log.push({ seq: s.seq, by: p.id, e: { k: 'merit' } });
      p.merit = true;
    }
    if (chain.length) ev.push({ t: 'chain', chain: chain, by: p.id });

    s.log.push({ seq: s.seq, by: p.id, e: { k: 'rest', n: p.pos } });
    if (s.log.length > 80) s.log = s.log.slice(-80);

    return { state: s, events: ev, extraRoll: climbed };
  }

  function advanceTurn(state) {
    var s = JSON.parse(JSON.stringify(state));
    if (s.winner) return s;
    s.turn = (s.turn + 1) % s.players.length;
    return s;
  }

  /* Six cowrie shells: 1 for each mouth facing up, 0 for each face down.
     faces is an array of six 0/1 values; the throw is their sum (0-6). */
  function shellValue(faces) {
    return faces.reduce(function (a, b) { return a + b; }, 0);
  }

  return {
    TOTAL: TOTAL,
    shellValue: shellValue, SVARGHA: SVARGHA, VIRAT: VIRAT, MERIT: MERIT, PATALA: PATALA,
    SQUARES: SQUARES, LADDERS: LADDERS, SNAKES: SNAKES, COLOURS: COLOURS,
    square: square, newGame: newGame, playRoll: playRoll, advanceTurn: advanceTurn
  };
});
