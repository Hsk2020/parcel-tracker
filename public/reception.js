/* HSK Games — the receptionist.
   A small greeter in the corner of the home page: answers the questions visitors actually ask,
   and hands over to a person when it does not know. No AI service, no key, no cost per message.
   Fill in CONTACT below and the hand-over gets a real WhatsApp / phone button. */
(function () {
  'use strict';

  var CONTACT = {
    whatsapp: '',                        // e.g. '919876543210' (country code, no +)
    phone: '',                           // e.g. '+91 98765 43210'
    email: 'hsk2020eseller@gmail.com',
    store: 'https://hsk2020.in/?utm_source=hskgames&utm_medium=reception',
    parcel: 'https://hskparcel.in/?utm_source=hskgames&utm_medium=reception'
  };

  var KB = {
    en: {
      title: 'HSK Games',
      open: 'Ask a question',
      greet: 'Namaste. I look after this site — ask me about the games, or tap one of these.',
      chips: [
        ['play', 'How do I play?'],
        ['games', 'What games are here?'],
        ['buy', 'Buy the board'],
        ['parcel', 'Track a parcel'],
        ['free', 'Is it free?'],
        ['human', 'Talk to a person']
      ],
      answers: {
        play: 'Open a game, type your name and tap <b>Create a room</b>. Send the four-letter code to whoever is playing — or the link, which carries the code. Vaikunthapali takes two to four players; chaturanga takes two, or one against the computer.',
        games: '<b>Vaikunthapali</b> — the 132-square Telugu game of liberation, played with six cowrie shells. <b>Chaturanga</b> — the ancestor of chess, with modern or ancient rules and a computer opponent.',
        buy: 'The printed board is at Hrudai Store — <a href="' + CONTACT.store + '" target="_blank" rel="noopener">hsk2020.in</a>. Packing materials, household goods and gadgets, from Poorna Market, Visakhapatnam.',
        parcel: 'Parcel tracking is at <a href="' + CONTACT.parcel + '" target="_blank" rel="noopener">hskparcel.in</a> — paste any tracking number and it finds the courier.',
        free: 'Everything here is free. No accounts, no ads, and no money at stake — just the board.',
        lang: 'The games run in Telugu, Hindi, Tamil, Kannada, Malayalam and English. Pick one from the menu at the top of any game.',
        sq26: 'Square 26 is <b>ద్వేషం</b>, hatred — a snake head. It drops you to square 3, and the small serpent there takes you down to <b>పాతాళం</b>, the netherworld.',
        sq121: 'Square 121 is <b>అహంకారం</b>, arrogance — the last snake before the gate. It slides you back to 99. Reach 122 instead and you are on the path of merit, where the snakes cannot bite.',
        ending: 'You climb to 132, pass into <b>స్వర్గధామం</b>, then turn around and come back down. You only finish by landing exactly on <b>విరాట్ స్వరూపం</b> at the centre. Overshoot and you pace back and forth.',
        human: 'I will hand you to a person.',
        fallback: 'I do not know that one. The fastest way to a person is below — or ask me about the rules, the boards, the shop, or parcel tracking.'
      },
      you: 'You',
      here: 'Receptionist'
    },
    te: {
      title: 'HSK Games',
      open: 'ప్రశ్న అడగండి',
      greet: 'నమస్తే. ఈ సైట్ నేను చూసుకుంటాను — ఆటల గురించి అడగండి, లేదా ఇవి నొక్కండి.',
      chips: [
        ['play', 'ఎలా ఆడాలి?'],
        ['games', 'ఇక్కడ ఏ ఆటలు?'],
        ['buy', 'పటం కొనాలి'],
        ['parcel', 'పార్శిల్ ట్రాకింగ్'],
        ['free', 'ఉచితమా?'],
        ['human', 'మనిషితో మాట్లాడాలి']
      ],
      answers: {
        play: 'ఆట తెరిచి, మీ పేరు రాసి <b>గది సృష్టించు</b> నొక్కండి. నాలుగు అక్షరాల కోడ్ లేదా లింక్ ఆటగాళ్లకు పంపండి. వైకుంఠపాళిలో ఇద్దరు నుండి నలుగురు; చతురంగంలో ఇద్దరు, లేదా కంప్యూటర్‌తో ఒకరు.',
        games: '<b>వైకుంఠపాళి</b> — 132 గడుల మోక్ష ఆట, ఆరు గవ్వలతో. <b>చతురంగం</b> — చదరంగం మూలం, ఆధునిక లేదా పురాతన నియమాలతో, కంప్యూటర్ ప్రత్యర్థితో.',
        buy: 'ముద్రిత పటం హృదయ్ స్టోర్‌లో — <a href="' + CONTACT.store + '" target="_blank" rel="noopener">hsk2020.in</a>.',
        parcel: 'పార్శిల్ ట్రాకింగ్ <a href="' + CONTACT.parcel + '" target="_blank" rel="noopener">hskparcel.in</a> లో.',
        free: 'ఇక్కడ అంతా ఉచితం. ఖాతాలు లేవు, ప్రకటనలు లేవు, డబ్బు పందెం లేదు.',
        lang: 'ఆటలు తెలుగు, హిందీ, తమిళం, కన్నడ, మలయాళం, ఇంగ్లీషులో ఉన్నాయి. పైన మెనూలో ఎంచుకోండి.',
        sq26: '26వ గడి <b>ద్వేషం</b> — పాము తల. 3కి జారి, అక్కడి చిన్న పాము <b>పాతాళానికి</b> తీసుకుపోతుంది.',
        sq121: '121వ గడి <b>అహంకారం</b> — 99కి జారుతుంది. బదులుగా 122 చేరితే పుణ్యపథం; అక్కడ పాములు కాటేయవు.',
        ending: '132 వరకు ఎక్కి, <b>స్వర్గధామం</b> చేరి, తిరుగుముఖం పట్టాలి. మధ్యలోని <b>విరాట్ స్వరూపంపై</b> సరిగ్గా నిలిస్తేనే గెలుపు.',
        human: 'మిమ్మల్ని ఒక మనిషికి అప్పగిస్తాను.',
        fallback: 'అది నాకు తెలియదు. కింద ఉన్న మార్గం ద్వారా మనిషిని కలవండి — లేదా నియమాలు, పటాలు, షాప్ గురించి అడగండి.'
      },
      you: 'మీరు',
      here: 'రిసెప్షన్'
    }
  };

  var KEYWORDS = [
    ['buy', /buy|price|cost of the board|shop|order|store|కొన|ధర|షాప్/i],
    ['parcel', /parcel|courier|track|delivery|పార్శిల్|ట్రాక్/i],
    ['play', /how.*play|rules|start|room|join|ఆడ|నియమ|గది/i],
    ['sq26', /26|ద్వేషం|hatred/i],
    ['sq121', /121|అహంకారం|arrogance/i],
    ['ending', /132|virat|finish|win|end|ముగింపు|విరాట్/i],
    ['lang', /language|telugu|hindi|tamil|kannada|malayalam|భాష/i],
    ['free', /free|money|pay|cost|ఉచిత|డబ్బు/i],
    ['games', /game|chess|chaturanga|vaikunthapali|ఆట|చతురంగ/i],
    ['human', /human|person|call|whatsapp|contact|మనిషి|సంప్రదించ/i]
  ];

  var lang = 'en';
  try {
    var saved = localStorage.getItem('vkp.lang');
    if (saved === 'te') lang = 'te';
  } catch (e) {}

  function T() { return KB[lang] || KB.en; }

  /* ---------- build the widget ---------- */
  var root = document.createElement('div');
  root.className = 'recep';
  root.innerHTML =
    '<button class="recep-fab" id="recepFab" type="button" aria-label="Ask a question">' +
      '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 8h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H15l-7 5v-5H6a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z" ' +
      'fill="#c9a227" stroke="#8a6a1f" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="11" cy="16" r="1.9" fill="#2b2a6b"/><circle cx="16" cy="16" r="1.9" fill="#2b2a6b"/><circle cx="21" cy="16" r="1.9" fill="#2b2a6b"/></svg>' +
    '</button>' +
    '<div class="recep-panel" id="recepPanel" hidden>' +
      '<div class="recep-head"><strong id="recepTitle">HSK Games</strong>' +
        '<button class="recep-x" id="recepClose" type="button" aria-label="Close">&times;</button></div>' +
      '<div class="recep-body" id="recepBody"></div>' +
      '<div class="recep-chips" id="recepChips"></div>' +
      '<form class="recep-form" id="recepForm"><input id="recepInput" maxlength="120" placeholder="Type a question…" autocomplete="off">' +
        '<button type="submit" aria-label="Send">➤</button></form>' +
    '</div>';
  document.body.appendChild(root);

  var body = document.getElementById('recepBody');
  var chips = document.getElementById('recepChips');
  var panel = document.getElementById('recepPanel');
  var greeted = false;

  function bubble(text, mine) {
    var d = document.createElement('div');
    d.className = 'recep-msg' + (mine ? ' mine' : '');
    d.innerHTML = text;
    body.appendChild(d);
    body.scrollTop = body.scrollHeight;
  }

  function drawChips() {
    chips.innerHTML = '';
    T().chips.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'recep-chip';
      b.textContent = c[1];
      b.addEventListener('click', function () { ask(c[0]); });
      chips.appendChild(b);
    });
  }

  function handoff() {
    var bits = [];
    if (CONTACT.whatsapp) bits.push('<a href="https://wa.me/' + CONTACT.whatsapp + '" target="_blank" rel="noopener">WhatsApp</a>');
    if (CONTACT.phone) bits.push('<a href="tel:' + CONTACT.phone.replace(/\s/g, '') + '">' + CONTACT.phone + '</a>');
    if (CONTACT.email) bits.push('<a href="mailto:' + CONTACT.email + '">' + CONTACT.email + '</a>');
    bits.push('<a href="' + CONTACT.store + '" target="_blank" rel="noopener">hsk2020.in</a>');
    return '<div class="recep-hand">' + bits.join(' · ') + '</div>';
  }

  function answer(key) {
    var a = T().answers[key] || T().answers.fallback;
    if (key === 'human') return a + handoff();
    return a;
  }

  function ask(key) {
    var label = null;
    T().chips.forEach(function (c) { if (c[0] === key) label = c[1]; });
    bubble(label || key, true);
    setTimeout(function () {
      bubble(answer(key), false);
      if (key === 'human' || !T().answers[key]) bubble(handoff(), false);
    }, 420);
  }

  function match(text) {
    for (var i = 0; i < KEYWORDS.length; i++) {
      if (KEYWORDS[i][1].test(text)) return KEYWORDS[i][0];
    }
    return null;
  }

  document.getElementById('recepFab').addEventListener('click', function () {
    panel.hidden = !panel.hidden;
    if (!panel.hidden && !greeted) {
      greeted = true;
      document.getElementById('recepTitle').textContent = T().title;
      bubble(T().greet, false);
      drawChips();
    }
  });
  document.getElementById('recepClose').addEventListener('click', function () { panel.hidden = true; });

  document.getElementById('recepForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = document.getElementById('recepInput');
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    bubble(text, true);
    var key = match(text);
    setTimeout(function () {
      if (key) bubble(answer(key), false);
      else { bubble(T().answers.fallback, false); bubble(handoff(), false); }
    }, 420);
  });
})();
