/* Accel Biz: speak instead of typing, on the advisor screen.
   A microphone button next to "tell me about your office" turns the owner's speech into the
   typed sentence (English, Hindi, Marathi or Tamil, following the chosen language), then asks
   the advisor as if they had typed it.
   Uses the browser's own speech recognition (Web Speech API). In Chrome and Edge that service
   sends the audio to the browser maker's servers (Google for Chrome), and it needs internet.
   This is said on screen next to the button. Accel's app does not record or store the audio.
   If the browser has no speech recognition, no button is shown. */
(function () {
  'use strict';
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  var LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', ta: 'ta-IN', kn: 'kn-IN', gu: 'gu-IN', te: 'te-IN', bn: 'bn-IN', pa: 'pa-IN', ml: 'ml-IN' }, rec = null;

  Object.assign(K, {
    mic: 'Speak',
    micon: 'Listening… speak now',
    micl: '🎤 Voice uses your browser’s speech service (Google in Chrome) and needs internet. Accel does not record or keep the audio. Please do not say phone or ID numbers.',
    micerr: 'Could not hear that. Please try again, or type.',
    micno: 'Microphone permission is off. Allow it in the browser, or type instead.'
  });

  window.micToggle = function () {
    if (rec) { try { rec.stop(); } catch (e) {} return; }
    tap();
    rec = new SR();
    rec.lang = LOCALE[S.lang] || 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    var finalText = '';
    rec.onresult = function (ev) {
      var t = '';
      for (var i = 0; i < ev.results.length; i++) { t += ev.results[i][0].transcript; if (ev.results[i].isFinal) finalText = t; }
      var el = $('ai'); if (el) el.value = t; S.aiTxt = t;
    };
    rec.onerror = function (ev) { S.aiNote = x(ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'micno' : 'micerr'); };
    /* safety net: if the speech service never answers, never leave the owner on "Listening..." */
    var mine = rec, guard = setTimeout(function () {
      if (rec !== mine) return;
      try { mine.stop(); } catch (e) {}
      rec = null; S.listening = 0; S.aiNote = x('micerr'); render();
    }, 20000);
    rec.onend = function () {
      clearTimeout(guard);
      if (rec !== mine && rec !== null) return;   /* a late end from an attempt the safety net already closed */
      rec = null; S.listening = 0;
      var t = (finalText || S.aiTxt || '').trim();
      if (t) { S.aiTxt = t; S.aiVoice = 1; render(); askAI(); } else render();
    };
    S.listening = 1; S.aiNote = ''; render();
    try { rec.start(); } catch (e) { rec = null; S.listening = 0; S.aiNote = x('micerr'); render(); }
  };

  /* add the button after every render of the advisor screen */
  var origRender = window.render;
  window.render = function () {
    var r = origRender.apply(null, arguments);
    try {
      var input = $('ai');
      if (S.scr === 'chat' && input && !$('mic')) {
        input.insertAdjacentHTML('afterend', '<button class="chip" id="mic" title="' + x('mic') + '" style="margin-right:6px' + (S.listening ? ';border-color:var(--red);color:var(--red)' : '') + '" onclick="micToggle()">' + (S.listening ? '⏺' : '🎤') + '</button>');
        var hint = input.parentNode.parentNode.querySelector('.lg');
        if (hint) hint.insertAdjacentHTML('afterend', '<span class="lg">' + (S.listening ? '<b style="color:var(--red)">' + x('micon') + '</b><br>' : '') + x('micl') + '</span>');
      }
    } catch (e) {}
    return r;
  };
})();
