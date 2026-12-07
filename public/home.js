/* HSK Games home page: language switch, and the installable-app registration. */
(function () {
  'use strict';
  var I18N = window.I18N;
  var lang = 'te';

  function apply() {
    var table = I18N.STR[lang] || I18N.STR.en;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = table[k] !== undefined ? table[k] : (I18N.STR.en[k] || k);
    }
    var sel = document.getElementById('langSel');
    if (sel) sel.value = lang;
    document.documentElement.setAttribute('lang', lang === 'en' ? 'en' : lang);
  }

  var params = new URLSearchParams(location.search);
  var saved = null;
  try { saved = localStorage.getItem('vkp.lang'); } catch (e) {}
  lang = I18N.STR[params.get('lang')] ? params.get('lang') : (I18N.STR[saved] ? saved : 'en');

  var sel = document.getElementById('langSel');
  if (sel) {
    I18N.LANGS.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l.code; o.textContent = l.label;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      lang = I18N.STR[sel.value] ? sel.value : 'te';
      try { localStorage.setItem('vkp.lang', lang); } catch (e) {}
      apply();
    });
  }

  apply();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
