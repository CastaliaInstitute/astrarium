import { Midi } from './vendor/tonejs-midi-2.0.28.js';

export function createMissionMusic(audio, status, stopButton) {
  let context, mix, timer, request, objectUrl;

  function stop() {
    request?.abort();
    request = null;
    clearInterval(timer);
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
    const start = context.currentTime + .06;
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
          const data = file ? await file.arrayBuffer() : await fetch(url, { signal }).then(response => {
            if (!response.ok) throw new Error('Track unavailable');
            return response.arrayBuffer();
          });
          if (signal.aborted) return;
          const bytes = new Uint8Array(data);
          if (bytes.length > 2_000_000 || bytes.length < 14 ||
              String.fromCharCode(...bytes.subarray(0, 4)) !== 'MThd') throw new Error('Invalid MIDI');
          const notes = new Midi(bytes).tracks.flatMap(part => part.notes)
            .filter(note => Number.isFinite(note.time) && Number.isFinite(note.duration))
            .sort((a, b) => a.time - b.time);
          if (!notes.length || notes.length > 50_000) throw new Error('Unsupported MIDI');
          playNotes(notes, signal);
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
