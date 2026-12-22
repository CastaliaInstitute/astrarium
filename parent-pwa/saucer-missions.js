import { requested, copyButton, remember } from './mission-links.js?v=1';
import { attachDocent } from './destination-docents.mjs';
import { createCoursePicker, resolveCourse } from './saucer-destinations.js?v=311';
import { landmarks } from './saucer-landmark-catalog.js?v=311';
import { createMissionMusic } from './saucer-mission-music.js?v=spatial1';

import { classical, completeWorks } from './saucer-classical.js?v=410';
// The Great Wall coordinates are the UNESCO-listed point at Badaling.
const tracks = {
  ...Object.fromEntries(classical.map(([key, composer, title, , id]) => [key, {
    name: composer + ' — ' + title, url: './missions/' + key + '.mid', midi: true,
    source: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=' + id
  }])),
  'hungarian-dance': {
    name: 'Hungarian Dance No. 5 · Fulda Symphonic Orchestra',
    url: './missions/recordings/dance.ogg',
    source: 'https://commons.wikimedia.org/wiki/File:Johannes_Brahms_-_Ungarischer_Tanz_5_g-moll.ogg'
  },
  'new-world-largo': {
    name: 'New World Symphony · Largo', url: './missions/new-world-largo.mp3',
    source: 'https://commons.wikimedia.org/wiki/File:Antonin_Dvorak_-_symphony_no._9_in_e_minor_%27from_the_new_world%27,_op._95_-_ii._largo.ogg'
  },
};
const playlists = completeWorks.map(([name, keys]) => {
  const key = 'complete-' + keys[0] + '-' + keys.length;
  tracks[key] = { name, midi: true, movements: keys.map(k => tracks[k]), source: './missions/CREDITS.md' };
  return [key, name];
});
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

export function bindMissions({ setCourse, stopTheme, onPlay }) {
  const get = id => document.getElementById(id);
  const choice = get('missionChoice');
  const load = get('loadMission');
  const status = get('missionStatus');
  const saveButton = get('saveMission');
  const source = get('missionMusicSource');
  const full = document.createElement('optgroup');
  full.label = 'Complete works';
  for (const [key, name] of playlists) full.append(new Option(name, key));
  source.insertBefore(full, source.querySelector('[value="hungarian-dance"]'));
  let group;
  for (const [key, composer, title, duration] of classical) {
    if (group?.label !== composer) {
      group = document.createElement('optgroup');
      group.label = composer;
      source.insertBefore(group, source.querySelector('[value="hungarian-dance"]'));
    }
    group.append(new Option(title + ' (' + duration + ')', key));
  }
  const urlField = get('missionMusicUrl');
  const fileField = get('missionMusicFile');
  const player = createMissionMusic(get('missionAudio'), get('missionMusicStatus'), get('stopMissionMusic'), get('missionBank'));
  const preview = get('missionPreview');
  const docent = attachDocent(preview);
  const episodeLink = get('missionEpisode');
  const trackLink = get('missionTrackSource');
  const study = document.createElement('a');
  study.textContent = 'Open listening card';
  study.target = '_blank';
  study.rel = 'noopener';
  study.hidden = true;
  trackLink.after(study);
  const fork = document.createElement('div');
  fork.className = 'row';
  status.after(fork);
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
    if (!mission) return;
    docent.select(mission);
    study.hidden = !mission.code;
    if (mission.code) study.href = './episode-missions.html#' + mission.code;
    fork.replaceChildren();
    if (mission.choices) {
      const prompt = document.createElement('span');
      prompt.textContent = mission.question;
      fork.append(prompt);
      for (const option of mission.choices) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = option.symbol + ' ' + option.label;
        button.onclick = () => { prompt.textContent = option.result; };
        fork.append(button);
      }
    }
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
  choice.addEventListener('change', () => { player.stop(); get('missionMusicStatus').textContent = ''; previewSelection(); });
  if(pending) window.dispatchEvent(new Event('open-missions'));
  render();

  // Keep the four original mission IDs and their detailed targets. A missing
  // catalog must leave both those starters and the user's saved missions usable.
  async function loadStudies() {
    const response = await fetch('./missions/episode-index.json');
    if (!response.ok) return;
    const studies = await response.json();
    const legacy = { S1E01: 'saturn', S1E07: 'giza', S1E08: 'great-wall', S1E25: 'galactic-goodnight' };
    for (const study of studies) {
      const id = legacy[study.code] || 'study-' + study.code;
      const original = missions.get(id);
      const point = study.first;
      const target = original?.target || (point && !original?.planet
        ? await resolveCourse(new URLSearchParams(point.query)) : undefined);
      if (point && !target && !original?.planet) continue;
      const named = !original && target?.id === 'coordinates' ? { ...target, name: point.name } : target;
      missions.set(id, { ...original, ...study, id, name: study.code + ' · ' + study.name,
        episode: study.source, target: named, studio: !point, destination: original?.destination || point?.name || 'Studio' });
    }
    render(choice.value);
  }
  loadStudies().catch(() => { status.textContent = 'Study catalog unavailable. Starter missions remain available.'; });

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
      if(pending && !pending.startsWith('study-')) {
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
    docent.stop();
    remember(choice.value);
    stopTheme();
    load.disabled = true;
    try {
      // Start from the tap so mobile browsers allow soundtrack playback.
      onPlay?.();
      player.play(mission.track);
      if (mission.studio) {
        status.textContent = mission.name + ' · Studio listening. Course unchanged.';
        return;
      }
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
    docent.stop();
    player.stop();
    get('missionMusicStatus').textContent = '';
  };
}
