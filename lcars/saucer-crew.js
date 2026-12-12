export const flightStations = {
  helm: 'Helm',
  engineering: 'Engineering',
  navigation: 'Navigation'
};

const onboard = /^\/saucer-(?:world|crew)\.html$/.test(location.pathname);
const relay = '/api/nautilus-crew';
const bus = !onboard && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('astrarium-flight-crew') : null;

export async function sendStationCommand(station, command) {
  if (onboard) {
    const response = await fetch(relay, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ station, command }),
      signal: AbortSignal.timeout(850)
    });
    if (!response.ok) throw new Error('Crew relay unavailable');
    return;
  }
  if (!bus) throw new Error('Crew connection unavailable');
  bus.postMessage({ station, command });
}

export function watchStationCommands(isEnabled, receive) {
  if (bus) bus.onmessage = ({ data }) => {
    if (isEnabled() && Object.hasOwn(flightStations, data?.station)) receive(data.station, data.command);
  };
  if (!onboard) return;

  const sequences = new Map();
  let initialized = false;
  async function poll() {
    let delay = 135;
    try {
      const response = await fetch(relay, { cache: 'no-store', signal: AbortSignal.timeout(850) });
      if (!response.ok) throw new Error('Crew relay unavailable');
      const messages = await response.json();
      for (const [station, { sequence, command }] of Object.entries(messages)) {
        if (!Object.hasOwn(flightStations, station) || sequences.get(station) === sequence) continue;
        sequences.set(station, sequence);
        if (initialized && isEnabled()) receive(station, command);
      }
      initialized = true;
    } catch {
      delay = 1200;
    }
    setTimeout(poll, delay);
  }
  poll();
}
