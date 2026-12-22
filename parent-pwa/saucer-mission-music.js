import { Midi } from './vendor/tonejs-midi-2.0.28.js';

export function createMissionMusic(audio, status, stopButton, bank) {
  let context, mix, timer, request, objectUrl, started, length;

  async function playBank(songs, signal) {
    const ctx = context;
    const base = new URL('./vendor/gm-1/', import.meta.url);
    const [{ WorkletSynthesizer, Sequencer }, parts] = await Promise.all([
      import('./vendor/gm-1/engine.js'),
      Promise.all(['bank-aa', 'bank-ab'].map(async part => {
        const response = await fetch(new URL(part, base), { signal });
        if (!response.ok) throw new Error('SoundFont unavailable');
        return response.arrayBuffer();
      })),
      ctx.audioWorklet.addModule(new URL('processor.js', base))
    ]);
    signal.throwIfAborted();
    const bytes = await new Blob(parts).arrayBuffer();
    if (bytes.byteLength !== 31281186) throw new Error('Incomplete SoundFont');
    signal.throwIfAborted();
    const synth = new WorkletSynthesizer(ctx);
    const output = ctx.createGain();
    mix = output;
    output.connect(ctx.destination);
    synth.connect(output);
    if (window.astralTap) window.astralTap(output, ctx);
    await synth.soundBankManager.addSoundBank(bytes, 'GeneralUser');
    await synth.isReady;
    signal.throwIfAborted();
    const seq = new Sequencer(synth);
    seq.loopCount = 0;
    let index = 0;
    function startMovement() {
      const { data, name } = songs[index];
      seq.loadNewSongList([{ binary: data.slice(0) }]);
      started = ctx.currentTime;
      length = songs[index].duration;
      seq.play();
      if (songs.length > 1) status.textContent = 'Playing ' + name + ' · GeneralUser GS · ' + (index + 1) + '/' + songs.length;
    }
    seq.eventHandler.addEvent('songEnded', 'mission', () => {
      if (signal.aborted) return;
      if (++index < songs.length) startMovement();
      else audio.onended();
    });
    startMovement();
  }

  async function readMovement({ file, url, name }, signal) {
    const data = file ? await file.arrayBuffer() : await fetch(url, { signal }).then(response => {
      if (!response.ok) throw new Error('Track unavailable');
      return response.arrayBuffer();
    });
    signal.throwIfAborted();
    const bytes = new Uint8Array(data);
    if (bytes.length > 2_000_000 || bytes.length < 14 ||
        String.fromCharCode(...bytes.subarray(0, 4)) !== 'MThd') throw new Error('Invalid MIDI');
    const midi = new Midi(bytes);
    const notes = midi.tracks.flatMap(part => part.notes)
      .filter(note => Number.isFinite(note.time) && Number.isFinite(note.duration))
      .sort((a, b) => a.time - b.time);
    if (!notes.length || notes.length > 50_000) throw new Error('Unsupported MIDI');
    const instruments = midi.tracks.filter(part => part.notes.length)
      .map(part => part.channel === 9 ? 'Drums' : part.instrument.name);
    return { data, name, notes, duration: midi.duration, instruments };
  }

  function stop() {
    started = length = undefined;
    request?.abort();
    request = null;
    clearInterval(timer);
    context?.close();
    context = null;
    if (bank) bank.disabled = false;
    mix?.disconnect();
    mix = null;
    audio.pause();
    audio.removeAttribute('src');
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    audio.hidden = stopButton.hidden = true;
  }

  stopButton.onclick = () => {
    stop();
    status.textContent = 'Soundtrack stopped.';
  };
  audio.onended = () => {
    stop();
    status.textContent = 'Soundtrack finished.';
  };

  function playNotes(notes, signal) {
    mix = context.createGain();
    mix.gain.value = .5;
    mix.connect(context.destination);
    if (window.astralTap) window.astralTap(mix, context);
    const start = context.currentTime + .06;
    started = start;
    length = notes.reduce((end, n) => Math.max(end, n.time + n.duration), 0);
    let index = 0;
    let end = start;

    function schedule() {
      const now = context.currentTime;
      while (index < notes.length && start + notes[index].time < now + .16) {
        const note = notes[index++];
        if (start + note.time + note.duration < now) continue;
        const at = Math.max(now, start + note.time);
        const release = at + Math.max(.025, note.duration);
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        const peak = .11 * note.velocity;
        oscillator.type = 'triangle';
        oscillator.frequency.value = 440 * 2 ** ((note.midi - 69) / 12);
        volume.gain.setValueAtTime(.0001, at);
        volume.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), at + .012);
        volume.gain.exponentialRampToValueAtTime(Math.max(.0002, peak * .2), release);
        volume.gain.exponentialRampToValueAtTime(.0001, release + .08);
        oscillator.connect(volume).connect(mix);
        oscillator.start(at);
        oscillator.stop(release + .085);
        end = Math.max(end, release + .085);
      }
      if (!signal.aborted && index >= notes.length && now >= end) {
        stop();
        status.textContent = 'Soundtrack finished.';
      }
    }

    timer = setInterval(schedule, 40);
    schedule();
  }

  return {
    stop,
    position() {
      if (started !== undefined && context) return { elapsed: Math.max(0, context.currentTime - started), duration: length };
      if (audio.hasAttribute('src')) return { elapsed: audio.currentTime, duration: audio.duration };
      return null;
    },
    async play(track) {
      stop();
      if (!track) {
        status.textContent = '';
        return;
      }
      const { name, file, url, midi } = track;
      request = new AbortController();
      const { signal } = request;
      stopButton.hidden = false;
      status.textContent = 'Loading ' + name + '…';
      try {
        if (midi) {
          context ??= new AudioContext();
          await context.resume();
          const songs = await Promise.all((track.movements || [track]).map(item => readMovement(item, signal)));
          if (signal.aborted) return;
          const instruments = [...new Set(songs.flatMap(song => song.instruments))].join(', ');
          if (bank) bank.disabled = true;
          let mode = 'Basic';
          if (bank?.value === 'gm') {
            status.textContent = 'Loading GeneralUser GS…';
            const loading = new AbortController();
            signal.addEventListener('abort', () => loading.abort(), { once: true });
            let timeout;
            try {
              await Promise.race([playBank(songs, loading.signal), new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Bank load timed out')), 30000);
              })]);
              if (signal.aborted) return;
              if (songs.length === 1) status.textContent = 'Playing ' + name + ' · GeneralUser GS · ' + instruments;
              return;
            } catch (error) {
              if (signal.aborted) return;
              loading.abort();
              console.warn('Mission sound bank unavailable', error);
              mode = 'Basic (GeneralUser GS unavailable)';
              // Keep the user-activated context, silencing any late worklet.
              mix?.disconnect();
            } finally {
              clearTimeout(timeout);
            }
          }
          let offset = 0;
          const notes = songs.flatMap(song => {
            const timed = song.notes.map(({ time, midi, velocity, duration }) =>
              ({ time: time + offset, midi, velocity, duration }));
            offset += song.duration;
            return timed;
          });
          playNotes(notes, signal);
          status.textContent = 'Playing ' + name + ' · ' + mode;
          return;
        } else {
          if (file) objectUrl = URL.createObjectURL(file);
          audio.src = objectUrl || url;
          audio.hidden = false;
          await audio.play();
        }
        if (!signal.aborted) status.textContent = 'Playing ' + name;
      } catch {
        if (signal.aborted) return;
        stop();
        status.textContent = 'Could not play ' + name + '. Try a local audio or MIDI file.';
      }
    }
  };
}
