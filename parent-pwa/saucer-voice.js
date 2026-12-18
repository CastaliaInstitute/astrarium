export function normalizeSpeech(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9% ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^nautilus /, '');
}

const commands = new Map([
  ['follow', 'follow'], ['follow view', 'follow'], ['fly into holtun', 'holtun'], ['fly to holtun', 'holtun'],
  ['blastoff', 'launch'], ['blast off', 'launch'], ['launch', 'launch'],
  ['drive', 'drive'], ['start driving', 'drive'], ['park', 'park'], ['brake', 'brake'],
  ['cut throttle', 'cut'], ['cut thrust', 'cut'],
  ['turn left', 'left'], ['left', 'left'], ['turn right', 'right'], ['right', 'right'],
  ['climb', 'up'], ['pitch up', 'up'], ['descend', 'down'], ['pitch down', 'down'],
  ['raise throttle', 'more'], ['increase throttle', 'more'], ['lower throttle', 'less'], ['decrease throttle', 'less'],
  ['cockpit', 'cockpit'], ['cockpit view', 'cockpit'], ['exterior view', 'follow'], ['chase view', 'follow'],
  ['follow course', 'engageCourse'], ['cancel course', 'cancelCourse'],
  ['show map', 'map'], ['open map', 'map'], ['hide map', 'hideMap'],
  ['engage warp', 'warp'], ['stop warp', 'stopWarp']
]);
const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

function percent(text) {
  if (/^\d{1,3}$/.test(text)) return Number(text);
  if (text === 'one hundred' || text === 'a hundred' || text === 'hundred') return 100;
  if (small.includes(text)) return small.indexOf(text);
  const [first, second, ...extra] = text.split(' ');
  const decade = tens.indexOf(first), unit = second === undefined ? 0 : small.indexOf(second);
  return !extra.length && decade >= 2 && unit >= 0 && unit < 10 ? decade * 10 + unit : NaN;
}

export function parsePilotSpeech(transcript) {
  const phrase = normalizeSpeech(transcript);
  if (commands.has(phrase)) return { action: commands.get(phrase) };
  const panel=phrase.match(/^(?:(?:open|show) )?(navigation|flight controls|controls|tours|art|layers)$/);
  if(panel)return {action:'panel',value:panel[1]};
  if(/^(close|close (navigation|controls|drawer)|go back)$/.test(phrase))return {action:'dismiss'};
  if(phrase==='free view'||phrase==='free camera')return {action:'free'};
  const trip=phrase.match(/^(?:(?:go|fly|warp|navigate|return) to|fly into|start tour of|tour|start) (.+)$/);
  if(trip)return {action:'travel',destination:trip[1]};
  if (phrase === 'full throttle') return { action: 'power', value: 100 };
  const throttle = phrase.match(/^(?:set )?throttle (?:to )?([a-z0-9 ]+?)(?: percent|\s*%)?$/);
  if (throttle) {
    const value = percent(throttle[1].trim());
    if (Number.isFinite(value) && value <= 100) return { action: 'power', value };
  }
  const course = phrase.match(/^(?:(?:set|plot) course (?:for|to)|navigate to|fly to) (.+)$/);
  if (course) return { action: 'plotCourse', destination: course[1] };
  return null;
}

const recognitionErrors = {
  'not-allowed': 'Allow microphone and speech recognition access to use voice commands.',
  'service-not-allowed': 'Speech recognition is unavailable for this browser or site.',
  'audio-capture': 'No microphone is available.',
  'no-speech': 'No speech detected. Tap the microphone to try again.',
  network: 'The browser’s speech recognition service is offline.'
};

export function bindPilotVoice({ button, status, onActivity, onCommand }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    status.textContent = 'Voice commands need a browser with speech recognition.';
    return;
  }
  let session;
  let timer;
  button.disabled = false;

  function finish(active) {
    if (session !== active) return false;
    session = undefined;
    clearTimeout(timer);
    button.textContent = 'Listen';
    button.setAttribute('aria-pressed', 'false');
    onActivity(false);
    return true;
  }

  function cancel() {
    if (!session) return;
    const active = session;
    finish(active);
    active.abort();
    status.textContent = 'Microphone off.';
  }

  button.onclick = () => {
    if (session) {
      cancel();
      return;
    }
    const active = new Recognition();
    active.lang = 'en-US';
    active.continuous = false;
    active.interimResults = true;
    session = active;
    button.textContent = 'Cancel';
    button.setAttribute('aria-pressed', 'true');
    onActivity(true);
    status.textContent = 'Opening microphone…';

    active.onstart = () => { if (session === active) status.textContent = 'Listening…'; };
    active.onspeechstart = () => { if (session === active) status.textContent = 'Speech detected…'; };
    active.onspeechend = () => { if (session === active) status.textContent = 'Transcribing…'; };
    active.onresult = event => {
      if (session !== active) return;
      const result = event.results[event.resultIndex || 0];
      const transcript = result?.[0]?.transcript.trim().slice(0, 140);
      if (!transcript) return;
      if (!result.isFinal) {
        status.textContent = 'Hearing “' + transcript + '”…';
        return;
      }
      finish(active);
      active.abort();
      const reply = onCommand(parsePilotSpeech(transcript));
      status.textContent = '“' + transcript + '” · ' + reply;
    };
    active.onerror = event => {
      if (finish(active)) status.textContent = recognitionErrors[event.error] ?? 'Speech recognition ended. Tap to try again.';
    };
    active.onend = () => {
      if (finish(active)) status.textContent = 'No command heard. Tap to try again.';
    };
    timer = setTimeout(() => {
      if (!finish(active)) return;
      active.abort();
      status.textContent = 'Listening timed out. Tap to try again.';
    }, 14000);

    try { active.start(); }
    catch {
      finish(active);
      status.textContent = 'The browser could not open the microphone.';
    }
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  window.addEventListener('pagehide', cancel);
  return cancel;
}
