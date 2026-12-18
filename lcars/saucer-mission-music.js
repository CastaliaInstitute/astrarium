import { Midi } from "./vendor/tonejs-midi-2.0.28.js";
function createMissionMusic(audio, status, stopButton) {
  let context, mix, timer, request, objectUrl;
  function stop() {
    request == null ? void 0 : request.abort();
    request = null;
    clearInterval(timer);
    mix == null ? void 0 : mix.disconnect();
    mix = null;
    audio.pause();
    audio.removeAttribute("src");
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    audio.hidden = stopButton.hidden = true;
  }
  stopButton.onclick = () => {
    stop();
    status.textContent = "Soundtrack stopped.";
  };
  audio.onended = () => {
    stop();
    status.textContent = "Soundtrack finished.";
  };
  function playNotes(notes, signal) {
    mix = context.createGain();
    mix.gain.value = 0.5;
    mix.connect(context.destination);
    const start = context.currentTime + 0.06;
    let index = 0;
    let end = start;
    function schedule() {
      const now = context.currentTime;
      while (index < notes.length && start + notes[index].time < now + 0.16) {
        const note = notes[index++];
        if (start + note.time + note.duration < now) continue;
        const at = Math.max(now, start + note.time);
        const release = at + Math.max(0.025, note.duration);
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        const peak = 0.11 * note.velocity;
        oscillator.type = "triangle";
        oscillator.frequency.value = 440 * 2 ** ((note.midi - 69) / 12);
        volume.gain.setValueAtTime(1e-4, at);
        volume.gain.exponentialRampToValueAtTime(Math.max(2e-4, peak), at + 0.012);
        volume.gain.exponentialRampToValueAtTime(Math.max(2e-4, peak * 0.2), release);
        volume.gain.exponentialRampToValueAtTime(1e-4, release + 0.08);
        oscillator.connect(volume).connect(mix);
        oscillator.start(at);
        oscillator.stop(release + 0.085);
        end = Math.max(end, release + 0.085);
      }
      if (!signal.aborted && index >= notes.length && now >= end) {
        stop();
        status.textContent = "Soundtrack finished.";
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
        status.textContent = "";
        return;
      }
      const { name, file, url, midi } = track;
      request = new AbortController();
      const { signal } = request;
      stopButton.hidden = false;
      status.textContent = "Loading " + name + "\u2026";
      try {
        if (midi) {
          context ?? (context = new AudioContext());
          await context.resume();
          const data = file ? await file.arrayBuffer() : await fetch(url, { signal }).then((response) => {
            if (!response.ok) throw new Error("Track unavailable");
            return response.arrayBuffer();
          });
          if (signal.aborted) return;
          const bytes = new Uint8Array(data);
          if (bytes.length > 2e6 || bytes.length < 14 || String.fromCharCode(...bytes.subarray(0, 4)) !== "MThd") throw new Error("Invalid MIDI");
          const notes = new Midi(bytes).tracks.flatMap((part) => part.notes).filter((note) => Number.isFinite(note.time) && Number.isFinite(note.duration)).sort((a, b) => a.time - b.time);
          if (!notes.length || notes.length > 5e4) throw new Error("Unsupported MIDI");
          playNotes(notes, signal);
        } else {
          if (file) objectUrl = URL.createObjectURL(file);
          audio.src = objectUrl || url;
          audio.hidden = false;
          await audio.play();
        }
        if (!signal.aborted) status.textContent = "Playing " + name;
      } catch {
        if (signal.aborted) return;
        stop();
        status.textContent = "Could not play " + name + ". Try a local audio or MIDI file.";
      }
    }
  };
}
export {
  createMissionMusic
};
