import { createCoursePicker, resolveCourse } from './saucer-destinations.js?v=283';
import { createMissionMusic } from './saucer-mission-music.js?v=305';

// Public-domain Mutopia MIDI editions 1888 (Grieg) and 931 (Beethoven).
// The Great Wall coordinates are the UNESCO-listed point at Badaling.
const tracks = {
  'mountain-king': { name: 'In the Hall of the Mountain King', url: './missions/mountain-king.mid', midi: true },
  'hungarian-dance': {
    name: 'Hungarian Dance No. 5', midi: true,
    url: 'https://www.alexanderpeppe.com/kuhmann/Richard%20Carlson/14-BRAHMS%20Johannes%20-%20Hungarian%20Dance%20No-05%20%28seq%20Carlson%29.mid'
  },
  'fur-elise': { name: 'Für Elise', url: './missions/fur-elise.mid', midi: true }
};
const starterMissions = [
  {
    id: 'great-wall', name: 'Great Wall of China',
    target: { type: 'earth', id: 'coordinates', name: 'Great Wall at Badaling', latitude: 40.35424, longitude: 116.00684 },
    track: tracks['mountain-king']
  },
  {
    id: 'giza', name: 'The Golden Pyramid',
    target: { type: 'earth', id: 'coordinates', name: 'Great Pyramid of Giza', latitude: 29.97918, longitude: 31.13420 },
    track: tracks['hungarian-dance']
  },
  { id: 'saturn', name: 'Galactic Goodnight', track: tracks['fur-elise'] }
];

function openLibrary() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('nautilus-mission-library', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('missions', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = reject;
  });
}

function transact(database, mode, operation) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('missions', mode);
    const request = operation(transaction.objectStore('missions'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function bindMissions({ setCourse, stopTheme }) {
  const get = id => document.getElementById(id);
  const choice = get('missionChoice');
  const load = get('loadMission');
  const status = get('missionStatus');
  const saveButton = get('saveMission');
  const source = get('missionMusicSource');
  const urlField = get('missionMusicUrl');
  const fileField = get('missionMusicFile');
  const player = createMissionMusic(get('missionAudio'), get('missionMusicStatus'), get('stopMissionMusic'));
  const missions = new Map(starterMissions.map(mission => [mission.id, mission]));
  let library;

  function render(selection) {
    choice.replaceChildren();
    for (const mission of missions.values()) choice.add(new Option(mission.name, mission.id));
    if (missions.has(selection)) choice.value = selection;
  }
  render();

  function updateMusicFields() {
    urlField.disabled = urlField.parentElement.hidden = source.value !== 'url';
    urlField.required = !urlField.disabled;
    fileField.disabled = fileField.parentElement.hidden = source.value !== 'file';
    fileField.required = !fileField.disabled;
  }
  source.addEventListener('change', updateMusicFields);
  updateMusicFields();

  get('missionControls').addEventListener('toggle', async event => {
    if (!event.currentTarget.open || library) return;
    library = openLibrary();
    try {
      const saved = await transact(await library, 'readonly', store => store.getAll());
      for (const mission of saved) missions.set(mission.id, mission);
      render(choice.value);
      saveButton.disabled = false;
    } catch {
      library = null;
      status.textContent = 'Mission storage is unavailable in this browser.';
    }
  });

  async function save(target) {
    if (saveButton.disabled) return;
    const name = get('missionName').value.trim();
    const message = get('missionSaveStatus');
    if (!name) {
      message.textContent = 'Enter a mission name.';
      return;
    }
    let track = tracks[source.value];
    if (source.value === 'file') {
      const file = fileField.files[0];
      if (!file) return;
      track = { name: file.name, file, midi: /\.midi?$/i.test(file.name) };
    } else if (source.value === 'url') {
      const url = new URL(urlField.value);
      if (url.protocol !== 'https:') {
        message.textContent = 'Use an HTTPS audio or MIDI file link.';
        return;
      }
      track = { name: 'mission soundtrack', url: url.href, midi: /\.midi?$/i.test(url.pathname) };
    }
    const mission = { id: crypto.randomUUID(), name, target, track };
    saveButton.disabled = true;
    try {
      await transact(await library, 'readwrite', store => store.put(mission));
      missions.set(mission.id, mission);
      render(mission.id);
      message.textContent = 'Saved ' + name + ' on this device.';
      get('missionForm').reset();
      get('missionRegion').dispatchEvent(new Event('change'));
      updateMusicFields();
      get('missionEditor').open = false;
      status.textContent = name + ' is ready to load.';
    } catch {
      message.textContent = 'Could not save this mission on this device.';
    } finally {
      saveButton.disabled = false;
    }
  }

  createCoursePicker({
    form: get('missionForm'), type: get('missionRegion'), destination: get('missionDestination'),
    query: get('missionQuery'), coordinateBox: get('missionCoordinates'), latitude: get('missionLatitude'),
    longitude: get('missionLongitude'), status: get('missionSaveStatus'), onCourse: save
  });

  load.onclick = async () => {
    const mission = missions.get(choice.value);
    if (!mission) return;
    stopTheme();
    load.disabled = true;
    try {
      // Start from the tap so mobile browsers allow soundtrack playback.
      player.play(mission.track);
      const target = mission.target ?? await resolveCourse(new URLSearchParams({ course: 'solar', destination: 'saturn' }));
      if (!target) throw new Error('Destination unavailable');
      setCourse(target);
      status.textContent = mission.name + ' · Course set for ' + target.name;
    } catch {
      player.stop();
      status.textContent = 'Could not load the mission destination.';
    } finally {
      load.disabled = false;
    }
  };
  return () => {
    player.stop();
    get('missionMusicStatus').textContent = '';
  };
}
