/* Ad slot — switched off until you paste your AdSense IDs below.
   Leave both strings empty and no ad code is loaded at all: no request to Google,
   no third-party script, nothing for a reviewer or a player to trip over. */
(function () {
  'use strict';

  var ADS = {
    client: '',   // e.g. 'ca-pub-1234567890123456'
    slot: ''      // e.g. '1234567890'
  };
  window.HSK_ADS = ADS;

  function mount() {
    var box = document.getElementById('adslot');
    var ins = box ? box.querySelector('.adsbygoogle') : null;
    if (!box || !ins) return;
    if (!ADS.client || !ADS.slot) return; // still off

    ins.setAttribute('data-ad-client', ADS.client);
    ins.setAttribute('data-ad-slot', ADS.slot);
    box.hidden = false;

    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ADS.client);
    s.onload = function () {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* blocked or offline */ }
    };
    s.onerror = function () { box.hidden = true; };
    document.head.appendChild(s);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
