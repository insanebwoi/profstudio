/* ProfStudio Live — online sessions before the event.
   Open a link → lobby → join. Viewers are hidden (nobody sees who is watching, only the
   count); they chat with a nickname, react, ask questions and raise a hand. Hosts present
   camera, mic and screen, see raised hands, bring a viewer on stage, pin questions and
   moderate the chat. Video runs on LiveKit (WebRTC) straight from the browser. */
(() => {
  const LK_SRC = 'https://cdn.jsdelivr.net/npm/livekit-client@2.26.3/dist/livekit-client.umd.min.js';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const t = (k, v) => I18N.t(k, v);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  };
  const post = async (path, body) => {
    const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let d = null; try { d = await r.json(); } catch (_) {}
    if (!r.ok) throw new Error((d && d.detail) || `Error ${r.status}`);
    return d;
  };
  const toast = (m, ms) => window.PS && PS.toast(m, ms);
  const fmtStart = (s) => s ? new Date(s * 1000).toLocaleString(I18N.lang === 'ml' ? 'ml-IN' : [], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const uid = () => Math.random().toString(36).slice(2, 10);
  let lkReady = null;
  const loadLK = () => (lkReady ||= new Promise((res, rej) => {
    if (window.LivekitClient) return res(window.LivekitClient);
    const s = document.createElement('script'); s.src = LK_SRC;
    s.onload = () => res(window.LivekitClient); s.onerror = () => { lkReady = null; rej(new Error(t('live_offline'))); };
    document.head.append(s);
  }));

  // ------------------------------------------------------------ state
  const L = { room: null, s: null, hk: null, info: null, me: null, chat: [], qs: new Map(), pin: null, hands: new Map(),
    count: 0, lastMsg: 0, handUp: false, onStage: false, countT: null, tab: 'chat', voted: new Set(), audio: new Map(), attended: new Map() };
  const root = () => $('#view-live');

  // ------------------------------------------------------------ lobby
  async function open(token, hk) {
    close(true);
    L.s = token; L.hk = hk || null;
    const el = root();
    el.innerHTML = '';
    el.append(h('div', { class: 'live-lobby' }, h('span', { class: 'spinner' })));
    let info;
    try {
      const r = await fetch(`api/live/info?s=${encodeURIComponent(token)}${hk ? `&hk=${encodeURIComponent(hk)}` : ''}`, { credentials: 'same-origin' });
      info = await r.json();
      if (!r.ok) throw new Error(info.detail);
    } catch (e) {
      el.innerHTML = '';
      el.append(h('div', { class: 'live-lobby' }, h('div', { class: 'live-card' }, h('h1', {}, t('live_invalid')), h('p', { class: 'sub' }, e.message || ''))));
      return;
    }
    L.info = info;
    const needAtt = info.attendance && !info.host;
    const name = h('input', { id: 'liveName', maxlength: 30, autocomplete: 'name', required: needAtt,
      placeholder: info.host ? t('live_host_name') : needAtt ? t('live_full_name') : t('live_name_ph'), value: localStorage.getItem('ps-live-name') || '' });
    const phone = needAtt ? h('input', { id: 'livePhone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', maxlength: 16, required: true,
      placeholder: t('live_phone_ph'), value: localStorage.getItem('ps-live-phone') || '' }) : null;
    const btn = h('button', { class: 'btn primary big', onclick: () => join(name.value, phone && phone.value) }, info.host ? t('live_start_host') : t('live_join'));
    const startTxt = info.start ? h('div', { class: 'live-when', id: 'liveWhen' }, fmtStart(info.start)) : null;
    el.innerHTML = '';
    el.append(h('div', { class: 'live-lobby' }, h('div', { class: 'live-card' },
      h('img', { src: 'img/mark.svg', class: 'findme-mark', alt: '' }),
      h('div', { class: 'live-badge' }, info.host ? t('live_you_host') : t('live_session')),
      h('h1', {}, info.title),
      startTxt,
      info.about ? h('p', { class: 'live-about' }, info.about) : null,
      h('div', { class: `live-join ${needAtt ? 'att' : ''}` }, name, phone, btn),
      h('p', { class: 'fine' }, info.host ? t('live_host_note') : needAtt ? t('live_att_note') : t('live_hidden_note')))));
    [name, phone].forEach((x) => x && x.addEventListener('keydown', (e) => e.key === 'Enter' && btn.click()));
    if (info.start) tickWhen();
  }
  function tickWhen() {
    const w = $('#liveWhen'); if (!w || !L.info) return;
    const d = L.info.start - Date.now() / 1000;
    w.textContent = d > 60 ? `${fmtStart(L.info.start)} · ${t('live_in', { t: d > 86400 ? `${Math.round(d / 86400)}d` : d > 3600 ? `${Math.floor(d / 3600)}h ${Math.round((d % 3600) / 60)}m` : `${Math.round(d / 60)} min` })}` : fmtStart(L.info.start);
    setTimeout(tickWhen, 30000);
  }

  // ------------------------------------------------------------ joining
  async function join(nameIn, phoneIn) {
    const btn = $('.live-join .btn'); if (btn) btn.disabled = true;
    const name = (nameIn || '').trim(), phone = (phoneIn || '').trim();
    if (name) localStorage.setItem('ps-live-name', name);
    if (phone) localStorage.setItem('ps-live-phone', phone);
    let LK, pass;
    try {
      [LK, pass] = await Promise.all([loadLK(), post('api/live/join', { s: L.s, hk: L.hk, name, phone })]);
    } catch (e) {
      const m = { name: t('live_need_name'), phone: t('live_need_phone') }[e.message] || e.message;
      toast(m, 4000); if (btn) btn.disabled = false; return;
    }
    L.me = pass; L.LK = LK;
    L.chat = []; L.qs = new Map(); L.pin = null; L.hands = new Map(); L.count = 0; L.handUp = false; L.onStage = false; L.attended = new Map();
    const room = new LK.Room({ adaptiveStream: true, dynacast: true, publishDefaults: { simulcast: true } });
    L.room = room;
    const E = LK.RoomEvent;
    room.on(E.TrackSubscribed, renderStage).on(E.TrackUnsubscribed, renderStage)
      .on(E.LocalTrackPublished, renderStage).on(E.LocalTrackUnpublished, renderStage)
      .on(E.TrackMuted, renderStage).on(E.TrackUnmuted, renderStage)
      .on(E.ParticipantConnected, (p) => { renderStage(); if (isHostId(p.identity) && L.me.role !== 'host') hello(); })
      .on(E.ParticipantDisconnected, (p) => { L.hands.delete(p.identity); renderStage(); renderHands(); })
      .on(E.ActiveSpeakersChanged, paintSpeakers)
      .on(E.DataReceived, onData)
      .on(E.ParticipantPermissionsChanged, (prev, p) => { if (p === room.localParticipant) permsChanged(); })
      .on(E.AudioPlaybackStatusChanged, () => $('#liveSound') && ($('#liveSound').hidden = room.canPlaybackAudio))
      .on(E.Reconnecting, () => setBanner(t('live_reconnecting')))
      .on(E.Reconnected, () => setBanner(''))
      .on(E.Disconnected, () => { if (L.room === room) ended(L.endedByHost ? t('live_ended') : t('live_left')); });
    renderRoom();
    try {
      await room.connect(pass.url, pass.token);
    } catch (e) { toast(e.message, 4000); ended(t('live_left')); return; }
    try { await room.startAudio(); } catch (_) {}
    $('#liveSound').hidden = room.canPlaybackAudio;
    renderStage();
    if (L.me.role === 'host') {
      pollCount();
      if (L.me.attendance) loadAttendance();
      if (!isMobile()) { try { await room.localParticipant.setMicrophoneEnabled(false); } catch (_) {} }
    } else hello();
    if (window.PS) PS.hit('live');
  }
  const isHostId = (id) => String(id).startsWith('h_');
  const isMobile = () => /Mobi|Android|iPhone/i.test(navigator.userAgent);
  const hostIds = () => [...L.room.remoteParticipants.values()].filter((p) => isHostId(p.identity)).map((p) => p.identity);
  function send(obj, to) {
    if (!L.room || L.room.state !== 'connected') return;
    const opts = { reliable: true, topic: 'ps' };
    if (to) { if (!to.length) return; opts.destinationIdentities = to; }
    L.room.localParticipant.publishData(enc.encode(JSON.stringify(obj)), opts).catch(() => {});
  }
  // a viewer asks the hosts for the chat so far (hidden viewers are anonymous, so they say who they are)
  function hello() { send({ t: 'hello', from: L.me.identity, att: L.me.att || undefined }, hostIds()); }

  async function pollCount() {
    clearTimeout(L.countT);
    if (!L.room || L.me.role !== 'host') return;
    try {
      const d = await post('api/live/admin', { s: L.s, hk: L.hk, action: 'count' });
      L.count = d.viewers; paintCount(); send({ t: 'count', n: d.viewers });
    } catch (_) {}
    L.countT = setTimeout(pollCount, 5000);
  }

  // ------------------------------------------------------------ messages
  function onData(payload, participant, kind, topic) {
    if (topic !== 'ps') return;
    let m; try { m = JSON.parse(dec.decode(payload)); } catch (_) { return; }
    const fromHost = participant && isHostId(participant.identity);   // hidden viewers have no participant here
    switch (m.t) {
      case 'chat': addChat({ ...m, host: !!fromHost }); break;
      case 'del': if (fromHost) { L.chat = L.chat.filter((x) => x.id !== m.id); renderChat(); } break;
      case 'react': floatReaction(m.e); break;
      case 'q': if (!L.qs.has(m.id)) { L.qs.set(m.id, { id: m.id, name: m.name, text: String(m.text).slice(0, 300), up: 0, done: false, at: Date.now() }); renderQs(); } break;
      case 'up': { const q = L.qs.get(m.id); if (q) { q.up++; renderQs(); } break; }
      case 'pin': if (fromHost) { L.pin = m.id; renderQs(); paintPin(); } break;
      case 'done': if (fromHost) { const q = L.qs.get(m.id); if (q) { q.done = true; if (L.pin === m.id) L.pin = null; renderQs(); paintPin(); } } break;
      case 'count': if (fromHost) { L.count = m.n; paintCount(); } break;
      case 'end': if (fromHost) { L.endedByHost = true; L.room.disconnect(); } break;
      case 'hand': if (L.me.role === 'host') { if (m.on) L.hands.set(m.id, { id: m.id, name: m.name, at: Date.now() }); else L.hands.delete(m.id); renderHands(); } break;
      case 'hello':
        if (L.me.role === 'host' && m.att && m.att.phone) { markPresent(m.att); }
        if (L.me.role === 'host' && m.from) send({ t: 'history', chat: L.chat.slice(-60), qs: [...L.qs.values()], pin: L.pin, count: L.count }, [m.from]); break;
      case 'history':
        if (fromHost && !L.gotHistory) {
          L.gotHistory = true;
          const seen = new Set(L.chat.map((x) => x.id));
          L.chat = [...(m.chat || []).filter((x) => !seen.has(x.id)), ...L.chat].slice(-200);
          (m.qs || []).forEach((q) => !L.qs.has(q.id) && L.qs.set(q.id, q));
          L.pin = m.pin || null; L.count = m.count || L.count;
          renderChat(); renderQs(); paintPin(); paintCount();
        }
        break;
      default:
    }
  }
  function addChat(m) {
    if (!m.text) return;
    L.chat.push({ id: m.id, name: String(m.name || 'Guest').slice(0, 30), text: String(m.text).slice(0, 300), host: !!m.host, from: m.from, at: m.at || Date.now() });
    if (L.chat.length > 200) L.chat.shift();
    renderChat(true);
  }
  function sendChat(text) {
    text = text.trim().slice(0, 300);
    if (!text) return;
    if (Date.now() - L.lastMsg < 1500) { toast(t('live_slow')); return; }
    L.lastMsg = Date.now();
    const m = { t: 'chat', id: uid(), name: L.me.name, text, from: L.me.identity, at: Date.now() };
    send(m);
    addChat({ ...m, host: L.me.role === 'host' });
  }

  // ------------------------------------------------------------ room layout
  function renderRoom() {
    const el = root();
    el.innerHTML = '';
    const host = L.me.role === 'host';
    const chatIn = h('input', { id: 'liveChatIn', maxlength: 300, placeholder: t('live_chat_ph'), autocomplete: 'off' });
    const qIn = h('input', { id: 'liveQIn', maxlength: 300, placeholder: t('live_ask_ph'), autocomplete: 'off' });
    el.append(h('div', { class: `live-room ${host ? 'is-host' : ''}` },
      h('header', { class: 'live-top' },
        h('span', { class: 'live-dot' }, 'LIVE'),
        h('div', { class: 'live-title' }, h('b', {}, L.me.title), h('span', {}, L.me.name + (host ? ` · ${t('live_host')}` : ''))),
        h('span', { class: 'live-count', id: 'liveCount', title: t('watching') }, '👁 ', h('b', {}, '0')),
        h('button', { class: 'btn small light', onclick: leave }, t('leave'))),
      h('div', { class: 'live-banner', id: 'liveBanner', hidden: true }),
      h('div', { class: 'live-main' },
        h('div', { class: 'live-stage-wrap' },
          h('div', { class: 'live-stage', id: 'liveStage' }),
          h('div', { class: 'live-pin', id: 'livePin', hidden: true }),
          h('div', { class: 'live-float', id: 'liveFloat' }),
          h('button', { class: 'btn yellow live-sound', id: 'liveSound', hidden: true, onclick: () => L.room.startAudio() }, '🔊 ', t('live_unmute')),
          h('div', { class: 'live-audio', id: 'liveAudio' })),
        h('aside', { class: 'live-side' },
          h('div', { class: 'live-tabs' },
            h('button', { 'data-tab': 'chat', class: 'on', onclick: () => tab('chat') }, t('live_chat')),
            h('button', { 'data-tab': 'qa', onclick: () => tab('qa') }, t('live_questions'), h('span', { id: 'liveQn' })),
            host ? h('button', { 'data-tab': 'hands', onclick: () => tab('hands') }, '✋ ', h('span', { id: 'liveHn' }, '0')) : null,
            host && L.me.attendance ? h('button', { 'data-tab': 'att', onclick: () => { tab('att'); loadAttendance(); } }, '📋 ', h('span', { id: 'liveAn' }, '0')) : null),
          h('div', { class: 'live-pane on', 'data-pane': 'chat' },
            h('div', { class: 'live-chat', id: 'liveChat' }),
            h('form', { class: 'live-input', onsubmit: (e) => { e.preventDefault(); sendChat(chatIn.value); chatIn.value = ''; } }, chatIn, h('button', { class: 'btn small primary' }, t('send')))),
          h('div', { class: 'live-pane', 'data-pane': 'qa' },
            h('div', { class: 'live-qs', id: 'liveQs' }),
            h('form', { class: 'live-input', onsubmit: (e) => { e.preventDefault(); ask(qIn.value); qIn.value = ''; } }, qIn, h('button', { class: 'btn small primary' }, t('live_ask')))),
          host ? h('div', { class: 'live-pane', 'data-pane': 'hands' }, h('div', { class: 'live-hands', id: 'liveHands' })) : null,
          host && L.me.attendance ? h('div', { class: 'live-pane', 'data-pane': 'att' },
            h('div', { class: 'live-att-head' }, h('b', { id: 'liveAttN' }), h('button', { class: 'btn small yellow', onclick: downloadAttendance }, t('live_att_csv'))),
            h('div', { class: 'live-hands', id: 'liveAtt' })) : null)),
      h('footer', { class: 'live-bar', id: 'liveBar' })));
    renderBar(); renderChat(); renderQs(); renderHands();
    document.body.classList.add('in-live');
  }
  function tab(name) {
    L.tab = name;
    $$('.live-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.live-pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === name));
  }
  function setBanner(text) { const b = $('#liveBanner'); if (b) { b.textContent = text; b.hidden = !text; } }
  function paintCount() { const c = $('#liveCount b'); if (c) c.textContent = L.count.toLocaleString(); }

  function renderBar() {
    const bar = $('#liveBar'); if (!bar || !L.room) return;
    bar.innerHTML = '';
    const lp = L.room.localParticipant;
    const canPub = L.me.role === 'host' || L.onStage;
    const reacts = h('div', { class: 'live-reacts' }, ['❤️', '👏', '🔥', '😂', '🙏'].map((e) =>
      h('button', { onclick: () => { send({ t: 'react', e }); floatReaction(e); } }, e)));
    bar.append(reacts);
    const ctrls = h('div', { class: 'live-ctrls' });
    if (canPub) {
      const mic = lp.isMicrophoneEnabled, cam = lp.isCameraEnabled, scr = lp.isScreenShareEnabled;
      ctrls.append(
        h('button', { class: `lbtn ${mic ? 'on' : 'off'}`, onclick: () => toggle('mic') }, mic ? '🎙 ' : '🔇 ', t('live_mic')),
        h('button', { class: `lbtn ${cam ? 'on' : 'off'}`, onclick: () => toggle('cam') }, '📷 ', t('live_camera')),
        !isMobile() || L.me.role === 'host' ? h('button', { class: `lbtn ${scr ? 'on' : 'off'}`, onclick: () => toggle('screen') }, '🖥 ', t('live_screen')) : null);
    }
    if (L.me.role === 'host') {
      ctrls.append(h('button', { class: 'lbtn danger', onclick: endForAll }, t('live_end')));
    } else if (L.onStage) {
      ctrls.append(h('button', { class: 'lbtn', onclick: leaveStage }, t('live_leave_stage')));
    } else {
      ctrls.append(h('button', { class: `lbtn ${L.handUp ? 'on' : ''}`, onclick: toggleHand }, '✋ ', L.handUp ? t('live_lower_hand') : t('live_raise_hand')));
    }
    bar.append(ctrls);
  }
  async function toggle(what) {
    const lp = L.room.localParticipant;
    try {
      if (what === 'mic') await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled);
      if (what === 'cam') await lp.setCameraEnabled(!lp.isCameraEnabled, { resolution: L.LK.VideoPresets.h720.resolution });
      if (what === 'screen') await lp.setScreenShareEnabled(!lp.isScreenShareEnabled, { audio: true });
    } catch (e) { toast(/denied|NotAllowed|permission/i.test(`${e.name} ${e.message}`) || !e.message ? t('live_device') : e.message, 4000); }
    renderBar(); renderStage();
  }
  function toggleHand() {
    L.handUp = !L.handUp;
    send({ t: 'hand', on: L.handUp, id: L.me.identity, name: L.me.name }, hostIds());
    renderBar();
    toast(L.handUp ? t('live_hand_sent') : '');
  }
  function permsChanged() {
    const p = L.room.localParticipant.permissions || {};
    const was = L.onStage;
    L.onStage = L.me.role !== 'host' && !!p.canPublish;
    if (L.onStage && !was) { L.handUp = false; toast(t('live_on_stage'), 5000); }
    if (!L.onStage && was) {
      L.room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
      L.room.localParticipant.setCameraEnabled(false).catch(() => {});
    }
    if (p.canPublishData === false && L.me.role !== 'host') { $$('.live-input').forEach((f) => f.classList.add('muted')); toast(t('live_muted'), 5000); }
    renderBar(); renderStage();
  }
  async function leaveStage() {
    await L.room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
    await L.room.localParticipant.setCameraEnabled(false).catch(() => {});
    send({ t: 'hand', on: false, id: L.me.identity, name: L.me.name, left: true }, hostIds());
    L.onStage = false; renderBar(); renderStage();
  }

  // stage: screen share large, cameras beside it; otherwise a grid of the people on stage
  function renderStage() {
    const st = $('#liveStage'); if (!st || !L.room) return;
    const LK = L.LK, S = LK.Track.Source;
    const people = [L.room.localParticipant, ...L.room.remoteParticipants.values()];
    const tiles = [], screens = [];
    for (const p of people) {
      const cam = p.getTrackPublication(S.Camera), scr = p.getTrackPublication(S.ScreenShare);
      const mic = p.getTrackPublication(S.Microphone);
      const live = (pub) => pub && pub.track && !pub.isMuted;
      if (live(scr)) screens.push({ p, track: scr.track, screen: true });
      if (live(cam)) tiles.push({ p, track: cam.track });
      else if (live(mic) || (p === L.room.localParticipant && (L.me.role === 'host' || L.onStage))) tiles.push({ p, track: null });
    }
    // remote audio (screen-share audio too)
    const au = $('#liveAudio');
    for (const p of L.room.remoteParticipants.values()) {
      for (const pub of p.trackPublications.values()) {
        if (pub.kind === 'audio' && pub.track && !L.audio.has(pub.trackSid)) { L.audio.set(pub.trackSid, true); au.append(pub.track.attach()); }
      }
    }
    st.innerHTML = '';
    st.className = `live-stage ${screens.length ? 'has-screen' : `n${Math.min(tiles.length, 4)}`}`;
    if (!screens.length && !tiles.filter((x) => x.track || x.p !== L.room.localParticipant).length) {
      st.append(h('div', { class: 'live-wait' }, h('img', { src: 'img/mark.svg', alt: '' }),
        h('b', {}, L.me.role === 'host' ? t('live_host_hint') : t('live_waiting'))));
      if (L.me.role !== 'host') return;
    }
    const tileEl = ({ p, track, screen }) => {
      const me = p === L.room.localParticipant;
      const box = h('div', { class: `live-tile ${screen ? 'screen' : ''}`, 'data-id': p.identity },
        track ? (track.attachedElements[0] || track.attach()) : h('div', { class: 'live-avatar' }, (p.name || '?').slice(0, 1).toUpperCase()),
        h('span', { class: 'live-name' }, `${p.name || ''}${me ? ` (${t('live_you')})` : ''}${screen ? ' · 🖥' : ''}`));
      const v = box.querySelector('video'); if (v) { v.muted = true; v.playsInline = true; if (me && !screen) v.classList.add('mirror'); }
      if (L.me.role === 'host' && !me && !isHostId(p.identity) && !screen) {
        box.append(h('button', { class: 'live-x', title: t('live_remove_stage'), onclick: () => admin('uninvite', p.identity) }, '×'));
      }
      return box;
    };
    if (screens.length) {
      st.append(tileEl(screens[0]));
      if (tiles.length) st.append(h('div', { class: 'live-strip' }, tiles.slice(0, 6).map(tileEl)));
    } else tiles.slice(0, 9).forEach((x) => st.append(tileEl(x)));
    paintSpeakers();
  }
  function paintSpeakers() {
    const ids = new Set((L.room && L.room.activeSpeakers || []).map((p) => p.identity));
    $$('.live-tile').forEach((x) => x.classList.toggle('speaking', ids.has(x.dataset.id)));
  }

  function renderChat(scroll) {
    const box = $('#liveChat'); if (!box) return;
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = '';
    if (!L.chat.length) box.append(h('div', { class: 'live-empty' }, t('live_chat_empty')));
    for (const m of L.chat) {
      const row = h('div', { class: `live-msg ${m.host ? 'host' : ''}` },
        h('b', {}, m.name, m.host ? h('span', { class: 'live-tag' }, t('live_host')) : null), ' ', m.text);
      if (L.me.role === 'host' && !m.host) {
        row.append(h('span', { class: 'live-mod' },
          h('button', { title: t('live_delete'), onclick: () => { send({ t: 'del', id: m.id }); L.chat = L.chat.filter((x) => x.id !== m.id); renderChat(); } }, '🗑'),
          m.from ? h('button', { title: t('live_mute'), onclick: () => admin('mute', m.from).then(() => toast(`${m.name}: ${t('live_muted_by_host')}`)) }, '🔇') : null));
      }
      box.append(row);
    }
    if (scroll && near || !scroll) box.scrollTop = box.scrollHeight;
  }
  function ask(text) {
    text = text.trim().slice(0, 300); if (!text) return;
    if (Date.now() - L.lastMsg < 1500) { toast(t('live_slow')); return; }
    L.lastMsg = Date.now();
    const q = { t: 'q', id: uid(), name: L.me.name, text };
    send(q);
    L.qs.set(q.id, { id: q.id, name: q.name, text, up: 0, done: false, at: Date.now(), mine: true });
    renderQs();
  }
  function renderQs() {
    const box = $('#liveQs'); if (!box) return;
    const open = [...L.qs.values()].filter((q) => !q.done).sort((a, b) => (b.id === L.pin) - (a.id === L.pin) || b.up - a.up || a.at - b.at);
    const qn = $('#liveQn'); if (qn) qn.textContent = open.length ? ` ${open.length}` : '';
    box.innerHTML = '';
    if (!open.length) box.append(h('div', { class: 'live-empty' }, t('live_q_empty')));
    for (const q of open) {
      box.append(h('div', { class: `live-q ${q.id === L.pin ? 'pinned' : ''}` },
        h('button', { class: `live-up ${L.voted.has(q.id) ? 'on' : ''}`, disabled: L.voted.has(q.id) || q.mine, onclick: () => { L.voted.add(q.id); q.up++; send({ t: 'up', id: q.id }); renderQs(); } }, '▲', h('span', {}, String(q.up))),
        h('div', { class: 'live-qt' }, h('b', {}, q.name), h('div', {}, q.text)),
        L.me.role === 'host' ? h('div', { class: 'live-qa' },
          h('button', { class: 'btn small ghost', onclick: () => { L.pin = L.pin === q.id ? null : q.id; send({ t: 'pin', id: L.pin }); renderQs(); paintPin(); } }, q.id === L.pin ? t('live_unpin') : t('live_pin')),
          h('button', { class: 'btn small ghost', onclick: () => { q.done = true; if (L.pin === q.id) { L.pin = null; paintPin(); } send({ t: 'done', id: q.id }); renderQs(); } }, '✓')) : null));
    }
  }
  function paintPin() {
    const el = $('#livePin'); if (!el) return;
    const q = L.pin && L.qs.get(L.pin);
    el.hidden = !q;
    el.innerHTML = '';
    if (q) el.append(h('span', {}, t('live_pinned')), h('b', {}, q.name), ' ', q.text);
  }
  function renderHands() {
    const box = $('#liveHands'); if (!box) return;
    const n = $('#liveHn'); if (n) n.textContent = String(L.hands.size);
    box.innerHTML = '';
    if (!L.hands.size) box.append(h('div', { class: 'live-empty' }, t('live_no_hands')));
    for (const x of L.hands.values()) {
      box.append(h('div', { class: 'live-hand' }, h('b', {}, '✋ ', x.name),
        h('button', { class: 'btn small primary', onclick: async () => { await admin('invite', x.id); send({ t: 'invited' }, [x.id]); L.hands.delete(x.id); renderHands(); } }, t('live_invite')),
        h('button', { class: 'btn small ghost', onclick: () => { L.hands.delete(x.id); renderHands(); } }, '×')));
    }
  }
  async function admin(action, identity) {
    try { await post('api/live/admin', { s: L.s, hk: L.hk, action, identity }); } catch (e) { toast(e.message, 4000); }
  }
  // ------------------------------------------------------------ attendance (hosts only)
  function markPresent(a, rec) {
    const old = L.attended.get(a.phone);
    L.attended.set(a.phone, { name: String(a.name).slice(0, 30), phone: a.phone, first: (old && old.first) || (rec && rec.first) || Date.now(),
      last: (rec && rec.last) || Date.now(), joins: Math.max((old && old.joins) || 0, (rec && rec.joins) || 1) });
    renderAttendance();
  }
  async function loadAttendance() {
    try {
      const d = await post('api/live/admin', { s: L.s, hk: L.hk, action: 'attendance' });
      (d.items || []).forEach((r) => markPresent(r, r));
    } catch (_) {}
  }
  function renderAttendance() {
    const n = $('#liveAn'); if (n) n.textContent = String(L.attended.size);
    const box = $('#liveAtt'); if (!box) return;
    $('#liveAttN').textContent = t('live_att_n', { n: L.attended.size });
    box.innerHTML = '';
    if (!L.attended.size) box.append(h('div', { class: 'live-empty' }, t('live_att_empty')));
    [...L.attended.values()].sort((x, y) => x.first - y.first).forEach((r) => box.append(h('div', { class: 'live-hand' },
      h('b', {}, r.name), h('span', { class: 'live-ph' }, `+${r.phone}`), h('span', { class: 'live-ph' }, new Date(r.first).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })))));
  }
  function downloadAttendance() { saveCsv([...L.attended.values()], L.me.title); }
  function saveCsv(list, title) {
    const rows = [['Name', 'Phone', 'First joined', 'Last joined', 'Times joined'],
      ...list.sort((x, y) => x.first - y.first).map((r) => [r.name, `+${r.phone}`, new Date(r.first).toLocaleString(), new Date(r.last).toLocaleString(), r.joins])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })), download: `attendance-${(title || 'session').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.csv` });
    document.body.append(a); a.click(); a.remove();
  }

  function floatReaction(e) {
    const box = $('#liveFloat'); if (!box || !['❤️', '👏', '🔥', '😂', '🙏'].includes(e)) return;
    if (box.childElementCount > 40) return;
    const el = h('span', { class: 'live-r', style: `left:${10 + Math.random() * 70}%` }, e);
    box.append(el);
    setTimeout(() => el.remove(), 2600);
  }

  // ------------------------------------------------------------ leaving
  async function endForAll() {
    if (!confirm(t('live_end_confirm'))) return;
    send({ t: 'end' });
    L.endedByHost = true;
    setTimeout(() => L.room && L.room.disconnect(), 400);
  }
  function leave() { if (L.room) L.room.disconnect(); }
  function ended(msg) {
    clearTimeout(L.countT);
    const room = L.room; L.room = null; L.audio = new Map(); L.gotHistory = false;
    if (room) { try { room.disconnect(); } catch (_) {} }
    document.body.classList.remove('in-live');
    const el = root(); if (!el) return;
    el.innerHTML = '';
    el.append(h('div', { class: 'live-lobby' }, h('div', { class: 'live-card' },
      h('img', { src: 'img/mark.svg', class: 'findme-mark', alt: '' }), h('h1', {}, msg),
      L.endedByHost ? null : h('button', { class: 'btn primary big', onclick: () => open(L.s, L.hk) }, t('live_rejoin')),
      h('a', { class: 'btn ghost', href: '#/findme' }, t('find_mine')))));
    L.endedByHost = false;
  }
  function close(quiet) {
    if (L.room) { const r = L.room; L.room = null; try { r.disconnect(); } catch (_) {} }
    clearTimeout(L.countT);
    document.body.classList.remove('in-live');
    if (!quiet) L.s = null;
  }
  window.addEventListener('beforeunload', () => L.room && L.room.disconnect());

  // ------------------------------------------------------------ team: make sessions
  async function hub(el, enabled) {
    el.innerHTML = '';
    if (!enabled) {
      el.append(h('div', { class: 'panel' }, h('h2', {}, 'Set up live sessions'),
        h('p', { class: 'sub' }, 'Live sessions run on LiveKit. Create a free project at livekit.io → Settings → Keys, then in Vercel → Settings → Environment Variables add LIVEKIT_URL (wss://…livekit.cloud), LIVEKIT_API_KEY and LIVEKIT_API_SECRET, and redeploy. The team password (PROFSTUDIO_PASS) must be set too.')));
      return;
    }
    const title = h('input', { placeholder: 'Title, e.g. "Pre-event talk: Gen M and the future"', maxlength: 100, required: true });
    const start = h('input', { type: 'datetime-local' });
    const about = h('textarea', { rows: 2, maxlength: 300, placeholder: 'One or two lines about the session (optional)' });
    const att = h('input', { type: 'checkbox', checked: true });
    const out = h('div', { id: 'liveMade' });
    el.append(h('form', { class: 'panel live-new', onsubmit: async (e) => {
      e.preventDefault();
      try {
        const d = await post('api/live/create', { title: title.value, start: start.value ? new Date(start.value).toISOString() : null, about: about.value, attendance: att.checked });
        remember(d); title.value = ''; about.value = ''; start.value = '';
        out.innerHTML = ''; out.append(sessionCard(d, true));
        list(el);
      } catch (err) { toast(err.message, 4000); }
    } }, h('h2', {}, 'New live session'),
      h('p', { class: 'sub' }, 'You get two links: a join link for everyone (viewers stay hidden; they see the count, chat and ask questions) and a host link for guest speakers. The team can host after logging in.'),
      h('label', { class: 'fld' }, 'Title', title), h('label', { class: 'fld' }, 'Starts (optional)', start), h('label', { class: 'fld' }, 'About', about),
      h('label', { class: 'check' }, att, ' Take attendance: viewers enter their name and phone number to join (only hosts see them)'),
      h('button', { class: 'btn primary' }, 'Create session')), out, h('div', { id: 'liveList' }));
    list(el);
  }
  const site = () => (window.PS ? PS.site() : location.origin);
  const joinUrl = (d) => `${site()}/#/live/${d.token}`;
  const hostUrl = (d) => `${site()}/#/live/${d.token}?hk=${d.hostKey}`;
  function remember(d) {
    const all = JSON.parse(localStorage.getItem('ps-lives') || '[]').filter((x) => x.room !== d.room);
    all.unshift({ token: d.token, hostKey: d.hostKey, title: d.title, start: d.start, room: d.room, created: d.created, attendance: d.attendance });
    localStorage.setItem('ps-lives', JSON.stringify(all.slice(0, 50)));
  }
  function copyBtn(label, text) {
    return h('button', { class: 'btn small ghost', onclick: async () => { try { await navigator.clipboard.writeText(text); } catch (_) {} toast('Copied'); } }, label);
  }
  function sessionCard(d, fresh) {
    const st = d.stats || {};
    return h('div', { class: `panel live-item ${fresh ? 'fresh' : ''}` },
      h('div', { class: 'meta' }, h('b', {}, d.title), h('span', {}, [d.start ? fmtStart(d.start) : 'No start time',
        d.attendance ? '📋 attendance' : null, st.joins ? `${st.joins} joined` : null, st.peak ? `peak ${st.peak} watching` : null].filter(Boolean).join(' · '))),
      h('div', { class: 'acts' },
        h('a', { class: 'btn small primary', href: `#/live/${d.token}?hk=${d.hostKey}` }, 'Open as host'),
        copyBtn('Copy join link', joinUrl(d)),
        h('a', { class: 'btn small ghost', target: '_blank', rel: 'noopener', href: `https://wa.me/?text=${encodeURIComponent(`${d.title}\n${d.start ? `${fmtStart(d.start)}\n` : ''}Join live: ${joinUrl(d)}`)}` }, 'Share on WhatsApp'),
        copyBtn('Copy host link', hostUrl(d)),
        d.attendance ? h('button', { class: 'btn small ghost', onclick: async () => {
          try {
            const r = await post('api/live/admin', { s: d.token, hk: d.hostKey, action: 'attendance' });
            if (!r.stored) { toast('Attendance is kept after the class only when storage (Upstash) is connected. During the class, download it from the host screen (📋 tab).', 6000); return; }
            if (!r.items.length) { toast('Nobody has joined yet.'); return; }
            saveCsv(r.items, d.title);
          } catch (e) { toast(e.message, 4000); }
        } }, '📋 Download attendance') : null));
  }
  async function list(el) {
    const box = $('#liveList', el); if (!box) return;
    let items = [];
    try { const r = await fetch('api/live/list', { credentials: 'same-origin' }); const d = await r.json(); if (d.stored) items = d.items; } catch (_) {}
    if (!items.length) items = JSON.parse(localStorage.getItem('ps-lives') || '[]');
    box.innerHTML = '';
    if (items.length) box.append(h('h3', { class: 'tl-head' }, 'Sessions'));
    items.forEach((d) => box.append(sessionCard(d)));
  }

  window.Live = { open, close, hub, active: () => !!L.room,
    debug: () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? L : null) };   // local testing only
})();
