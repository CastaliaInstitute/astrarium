import { requested, copyButton, remember } from './mission-links.js?v=1';
import { createCoursePicker, resolveCourse } from './saucer-destinations.js?v=311';
import { landmarks } from './saucer-landmark-catalog.js?v=311';
import { createMissionMusic } from './saucer-mission-music.js?v=305';

// Public-domain Mutopia MIDI editions 1888 (Grieg) and 931 (Beethoven).
// The Great Wall coordinates are the UNESCO-listed point at Badaling.
const tracks = {
  'mountain-king': { name: 'In the Hall of the Mountain King', url: './missions/mountain-king.mid', midi: true },
  'hungarian-dance': {
    name: 'Hungarian Dance No. 5', midi: true,
    url: 'https://www.alexanderpeppe.com/kuhmann/Richard%20Carlson/14-BRAHMS%20Johannes%20-%20Hungarian%20Dance%20No-05%20%28seq%20Carlson%29.mid'
  },
  'new-world-largo': {
    name: 'New World Symphony · Largo', url: './missions/new-world-largo.mp3',
    source: 'https://commons.wikimedia.org/wiki/File:Antonin_Dvorak_-_symphony_no._9_in_e_minor_%27from_the_new_world%27,_op._95_-_ii._largo.ogg'
  },
  'fur-elise': { name: 'Für Elise', url: './missions/fur-elise.mid', midi: true }
};
const starterMissions = [
  {
    id: 'great-wall', name: 'Dragon Kite',
    episode: 'https://littleeinsteins.fandom.com/wiki/Dragon_Kite',
    target: { type: 'earth', id: 'coordinates', name: 'Great Wall at Badaling', latitude: 40.35424, longitude: 116.00684 },
    track: tracks['mountain-king']
  },
  {
    id: 'giza', name: 'The Legend of the Golden Pyramid',
    episode: 'https://littleeinsteins.fandom.com/wiki/The_Legend_of_the_Golden_Pyramid',
    target: landmarks.find(landmark => landmark.id === 'great-pyramid'),
    track: tracks['hungarian-dance']
  },
  {
    id: 'galactic-goodnight', name: 'A Galactic Goodnight',
    episode: 'https://littleeinsteins.fandom.com/wiki/A_Galactic_Goodnight',
    planet: 'mars', destination: 'Mars',
    track: tracks['fur-elise']
  },
  {
    id: 'saturn', name: 'Ring Around the Planet',
    episode: 'https://littleeinsteins.fandom.com/wiki/Ring_Around_the_Planet',
    planet: 'saturn', destination: 'Saturn',
    track: tracks['new-world-largo']
  }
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
  const preview = get('missionPreview');
  const episodeLink = get('missionEpisode');
  const trackLink = get('missionTrackSource');
  const missions = new Map(starterMissions.map(mission => [mission.id, mission]));
  let library;
  const share=copyButton(()=>choice.value);
  load.after(share);
  const scope=document.createElement('small');
  share.after(scope);
  let pending=requested && !/^(art|place)-/.test(requested) ? requested : '';
  choice.addEventListener('change',()=>{
    pending='';
    status.textContent='';
    load.disabled=share.disabled=false;
    remember(choice.value);
  });

  function previewSelection() {
    const mission = missions.get(choice.value);
    scope.textContent=mission && !mission.episode ? 'Link works in this browser only.' : '';
    preview.textContent = [mission.target?.name ?? mission.destination, mission.track?.name].filter(Boolean).join(' • ');
    episodeLink.hidden = !mission.episode;
    if (mission.episode) episodeLink.href = mission.episode;
    trackLink.hidden = !mission.track?.source;
    if (mission.track?.source) trackLink.href = mission.track.source;
  }

  async function openLinked(id) {
    const mission=missions.get(id);
    pending='';
    choice.value=id;
    previewSelection();
    try {
      const target=mission.target ?? (mission.planet && await resolveCourse(new URLSearchParams({course:'solar',destination:mission.planet})));
      if(choice.value!==id)return;
      if(target)setCourse(target);
      status.textContent=mission.name+(target?' · Course set for '+target.name:' · Selected');
    } catch {
      status.textContent='This mission’s destination is unavailable.';
    }
  }
  function render(selection) {
    const episodes = document.createElement('optgroup');
    const saved = document.createElement('optgroup');
    episodes.label = 'Little Einsteins episodes';
    saved.label = 'My missions';
    for (const mission of missions.values()) {
      (mission.episode ? episodes : saved).append(new Option(mission.name, mission.id));
    }
    choice.replaceChildren(episodes);
    if (saved.children.length) choice.append(saved);
    if (missions.has(selection)) choice.value = selection;
    load.disabled=share.disabled=false;
    previewSelection();
    if(pending && missions.has(pending)) void openLinked(pending);
    else if(pending) {
      choice.selectedIndex=-1;
      preview.textContent='';
      episodeLink.hidden=trackLink.hidden=true;
      load.disabled=share.disabled=true;
    }
  }
  choice.addEventListener('change', previewSelection);
  if(pending) window.dispatchEvent(new Event('open-missions'));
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
      if(pending) {
        status.textContent='Mission unavailable. Saved missions only open in the browser where they were created.';
        pending='';
      }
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
      pending='';
      render(mission.id);
      remember(mission.id);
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
    remember(choice.value);
    stopTheme();
    load.disabled = true;
    try {
      // Start from the tap so mobile browsers allow soundtrack playback.
      player.play(mission.track);
      const target = mission.target ?? await resolveCourse(new URLSearchParams({ course: 'solar', destination: mission.planet }));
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
