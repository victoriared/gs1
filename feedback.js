'use strict';
/* ---------- feedback box: mic -> text -> edit -> send to a Google Sheet ---------- */
(function () {
  const css = document.createElement('style');
  css.textContent = `#fbWrap{position:fixed;inset:0;z-index:60;background:#000a;display:none;align-items:center;justify-content:center}
#fbBox{width:min(560px,94%);background:#f6efd9;border:4px solid #1b1b1b;box-shadow:6px 6px 0 #000a;padding:16px;font-family:'VT323',monospace;font-size:22px;color:#1b1b1b}
#fbBox h3{margin:0 0 8px;font-family:'Press Start 2P',monospace;font-size:14px}
#fbBox textarea,#fbBox input{width:100%;box-sizing:border-box;font:20px 'VT323',monospace;border:3px solid #1b1b1b;padding:8px;background:#fff;margin-top:8px}
#fbBox textarea{height:150px;resize:vertical}
#fbRow{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center}
#fbMic.rec{background:#ff5a5a;color:#fff}
#fbMsg{min-height:24px;margin-top:6px;font-size:18px}`;
  document.head.appendChild(css);
  const wrap = document.createElement('div'); wrap.id = 'fbWrap';
  wrap.innerHTML = `<div id="fbBox"><h3>TELL US WHAT YOU THINK!</h3>
  <div>Press the mic and talk, or just type. You can edit the words before sending.</div>
  <textarea id="fbText" placeholder="Your feedback..."></textarea>
  <input id="fbName" placeholder="Your name (optional)" maxlength="40">
  <div id="fbRow"><button id="fbMic">&#127908; MIC</button><button id="fbSend">SEND</button><button id="fbClose">CLOSE</button></div>
  <div id="fbMsg"></div></div>`;
  document.body.appendChild(wrap);
  const $$ = id => document.getElementById(id), text = $$('fbText'), msg = $$('fbMsg'), mic = $$('fbMic');
  const say = (t, bad) => { msg.textContent = t; msg.style.color = bad ? '#b01818' : '#1b6b1b'; };
  wrap.addEventListener('keydown', e => e.stopPropagation()); wrap.addEventListener('keyup', e => e.stopPropagation());
  /* speech to text (Chrome, Edge, Safari) */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, base = '';
  function stopMic() { if (rec) { try { rec.stop(); } catch (e) {} } rec = null; mic.classList.remove('rec'); mic.innerHTML = '&#127908; MIC'; }
  mic.onclick = () => {
    if (!SR) return say('Voice typing is not supported in this browser. Try Chrome or Edge, or just type.', true);
    if (rec) return stopMic();
    rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true; base = text.value ? text.value.trim() + ' ' : '';
    rec.onresult = e => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; text.value = base + s; };
    rec.onerror = e => { say(e.error === 'not-allowed' ? 'Microphone is blocked. Allow it in the browser address bar.' : 'Mic problem: ' + e.error, true); stopMic(); };
    rec.onend = () => { if (rec) stopMic(); };
    try { rec.start(); mic.classList.add('rec'); mic.innerHTML = '&#9632; STOP'; say('Listening... talk now!'); } catch (e) { rec = null; }
  };
  function open() { for (const k in keys) keys[k] = false; wrap.style.display = 'flex'; msg.textContent = ''; setTimeout(() => text.focus(), 50); }
  function close() { stopMic(); wrap.style.display = 'none'; }
  $$('fbClose').onclick = close;
  $$('bFeedback').onclick = e => { e.currentTarget.blur(); open(); };
  $$('fbSend').onclick = async () => {
    const t = text.value.trim(); if (!t) return say('Write or say something first!', true);
    if (!FEEDBACK_URL) return say('Feedback is not connected yet (FEEDBACK_URL is empty).', true);
    stopMic(); $$('fbSend').disabled = true; say('Sending...');
    const info = { time: new Date().toISOString(), name: $$('fbName').value.trim(), feedback: t, day: G.day, money: G.money, sus: Math.round(G.sus), place: G.room ? G.room.id : 'outside', browser: navigator.userAgent.slice(0, 80) };
    try {
      await fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(info) });
      text.value = ''; say('Thank you! Your feedback was sent. ❤'); setTimeout(close, 1800);
    } catch (e) { say('Could not send. Check your internet and try again.', true); }
    $$('fbSend').disabled = false;
  };
})();
