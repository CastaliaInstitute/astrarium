'use strict';
/*
 * Astrarium mission telemetry.
 * Track the missions, never the children.
 *
 * Rules enforced by this module:
 * - No person profiles. The session id is random per visit and never persisted.
 * - No free text, names, ages, video, audio, body-tracking or device data.
 * - Only allowlisted event names and only allowlisted coarse property keys pass through.
 * - Consent is operator-level: an adult enables telemetry for the room or deployment
 *   (localStorage key `astrarium-telemetry`). Children are never prompted.
 * - Local-first: with no endpoint and no PostHog, events stay in memory for this
 *   visit only and vanish on reload. An endpoint receives anonymous batches.
 */
(function (global) {
  const ALLOWED_EVENTS = new Set([
    'mission_open',      // {mission, source}
    'activity_open',     // {site, activity, pedagogy}
    'control_use',       // {control, mission}
    'observation_saved', // {mission}   (adult form only)
    'error'              // {kind}
  ]);
  const ALLOWED_KEYS = new Set([
    'mission', 'source', 'site', 'activity', 'pedagogy', 'control', 'kind', 'durationBucket'
  ]);
  const MAX_QUEUE = 200;      // local-only buffer cap
  const BATCH = 50;

  const state = {
    enabled: false,
    endpoint: null,
    session: randomId(),      // random per visit; never written to storage
    started: Date.now(),
    queue: []
  };

  function randomId() {
    try { return 's' + crypto.randomUUID(); }
    catch (e) { return 's' + Math.random().toString(36).slice(2) + Date.now().toString(36); }
  }

  function clean(value) {
    return String(value ?? '').slice(0, 64);
  }

  function sanitize(props) {
    const out = {};
    for (const key of Object.keys(props || {})) {
      if (ALLOWED_KEYS.has(key)) out[key] = clean(props[key]);
    }
    return out;
  }

  function durationBucket(ms) {
    if (ms < 2 * 60000) return 'under-2m';
    if (ms < 10 * 60000) return 'under-10m';
    if (ms < 30 * 60000) return 'under-30m';
    return 'over-30m';
  }

  function record(name, props) {
    return {
      event: name,
      session: state.session,
      at: new Date().toISOString(),
      ...sanitize(props)
    };
  }

  function emit(record) {
    if (global.posthog && typeof global.posthog.capture === 'function') {
      // PostHog is configured elsewhere with autocapture:false, capture_pageview:false,
      // persistence:'memory', person_profiles:'never', session_recording:false.
      global.posthog.capture(record.event, record);
      return;
    }
    if (state.endpoint && navigator.sendBeacon) {
      try { navigator.sendBeacon(state.endpoint, JSON.stringify([record])); return; }
      catch (e) { /* fall through to local buffer */ }
    }
    if (state.queue.length < MAX_QUEUE) state.queue.push(record);
  }

  const telemetry = {
    /* Read operator config: {"enabled":true,"endpoint":"https://..."} in
       localStorage key `astrarium-telemetry`. Absent or disabled means off. */
    config() {
      try {
        const raw = global.localStorage.getItem('astrarium-telemetry');
        return raw ? JSON.parse(raw) : { enabled: false };
      } catch (e) { return { enabled: false }; }
    },
    enable(options) {
      state.enabled = true;
      state.endpoint = (options && options.endpoint) || null;
    },
    disable() { state.enabled = false; },
    event(name, props) {
      if (!state.enabled || !ALLOWED_EVENTS.has(name)) return false;
      emit(record(name, props));
      return true;
    },
    sessionEnd() {
      if (!state.enabled) return;
      emit({ event: 'session_end', session: state.session,
             at: new Date().toISOString(),
             durationBucket: durationBucket(Date.now() - state.started) });
      this.flushQueue();
    },
    /* Only used in local mode when an endpoint becomes available mid-visit. */
    flushQueue() {
      if (!state.endpoint || !state.queue.length || !navigator.sendBeacon) return;
      try { navigator.sendBeacon(state.endpoint, JSON.stringify(state.queue)); state.queue.length = 0; }
      catch (e) { /* keep buffer */ }
    },
    /* For an adult to copy the visit's buffered events before leaving the page. */
    dumpLocal() { return JSON.stringify(state.queue, null, 2); },
    status() {
      return { enabled: state.enabled, endpoint: !!state.endpoint,
               session: state.session, buffered: state.queue.length,
               posthog: !!(global.posthog && global.posthog.capture) };
    }
  };

  const cfg = telemetry.config();
  if (cfg && cfg.enabled) telemetry.enable(cfg);

  global.addEventListener('pagehide', function () { telemetry.sessionEnd(); });

  global.telemetry = telemetry;
})(window);
