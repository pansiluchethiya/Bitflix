'use strict';

const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Minecraft 26.3 data bootstrap
// ---------------------------------------------------------------------------
// The published minecraft-data package still stops at 26.1. The Dockerfile
// overlays the upstream pc_26_3 data files, but minecraft-data's generated
// data.js version table also needs a 26.3 entry before mineflayer loads it.
function registerMinecraft263Data() {
  try {
    const data = require('minecraft-data/data.js');
    if (data.pc['26.3']) return;

    const dataPaths = require('minecraft-data/minecraft-data/data/dataPaths.json');
    const paths = dataPaths.pc && dataPaths.pc['26.3'];
    if (!paths) return;

    const entry = {};
    const fallback = data.pc['26.1'];
    for (const [type, dir] of Object.entries(paths)) {
      if (type === 'proto') {
        entry.proto = path.join(
          __dirname,
          'node_modules/minecraft-data/minecraft-data/data',
          dir,
          'proto.yml'
        );
      } else {
        Object.defineProperty(entry, type, {
          enumerable: true,
          get() {
            const rel = `minecraft-data/minecraft-data/data/${dir}/${type}.json`;
            const file = path.join(__dirname, 'node_modules', rel);
            if (fs.existsSync(file)) return require(rel);
            if (fallback && fallback[type]) return fallback[type];
            return require(rel); // throw the original, useful error
          },
        });
      }
    }
    data.pc['26.3'] = entry;
  } catch (err) {
    console.error(
      `[${new Date().toISOString()}] Failed to register Minecraft 26.3 data:`,
      err && err.message ? err.message : err
    );
  }
}

registerMinecraft263Data();

const mineflayer = require('mineflayer');

// ---------------------------------------------------------------------------
// Configuration (environment variables only)
// ---------------------------------------------------------------------------
const MC_HOST = process.env.MC_HOST || 'pixel-smp.play.hosting';
const MC_PORT = Number.parseInt(process.env.MC_PORT || '25565', 10);
const MC_USERNAME = process.env.MC_USERNAME || 'GOD';
const MC_VERSION = parseVersion(process.env.MC_VERSION);
const BOT_PASSWORD = (process.env.BOT_PASSWORD || '').trim();

const RECONNECT_EMPTY_MS = 35000; // waiting for real players to leave
const RECONNECT_ERROR_MS = 15000; // after kicks / errors / unexpected end
const LOGIN_DELAY_MS = 3000; // AuthMe / EasyAuth grace period
const MOVE_MIN_MS = 5000;
const MOVE_MAX_MS = 10000;

function parseVersion(raw) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  if (lower === 'false' || lower === 'auto') return false;
  return value;
}

function timestamp() {
  return new Date().toISOString();
}

function log(...args) {
  console.log(`[${timestamp()}]`, ...args);
}

function describe(value) {
  if (value == null) return 'unknown';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

// ---------------------------------------------------------------------------
// Runtime state
// ---------------------------------------------------------------------------
let bot = null;
let sessionId = 0;
let reconnectTimer = null;
let stopping = false;

function scheduleReconnect(delayMs) {
  if (stopping || reconnectTimer) return;
  log(`Reconnecting in ${Math.round(delayMs / 1000)}s...`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delayMs);
}

function otherPlayers(instance) {
  if (!instance || !instance.players) return [];
  const self = String(instance.username || MC_USERNAME).toLowerCase();
  return Object.keys(instance.players).filter((name) => name.toLowerCase() !== self);
}

// ---------------------------------------------------------------------------
// Single connection session
// ---------------------------------------------------------------------------
function connect() {
  if (stopping) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const sid = ++sessionId;
  const timers = new Set();

  function later(fn, ms) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (sid !== sessionId || stopping) return;
      fn();
    }, ms);
    timers.add(timer);
    return timer;
  }

  function clearTimers() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  }

  log(
    `Connecting to ${MC_HOST}:${MC_PORT} as ${MC_USERNAME} ` +
      `(version: ${MC_VERSION === false ? 'auto-detect' : MC_VERSION})`
  );

  let instance;
  try {
    instance = mineflayer.createBot({
      host: MC_HOST,
      port: MC_PORT,
      username: MC_USERNAME,
      auth: 'offline',
      version: MC_VERSION,
    });
  } catch (err) {
    log('Failed to create bot:', err && err.message ? err.message : err);
    scheduleReconnect(RECONNECT_ERROR_MS);
    return;
  }

  bot = instance;

  let ended = false;

  const alive = () => sid === sessionId && !stopping && bot === instance;

  function finish(kind, detail) {
    if (ended || sid !== sessionId) return;
    ended = true;
    clearTimers();
    if (bot === instance) bot = null;

    if (detail) log(`Disconnected: ${detail}`);

    const delay = kind === 'wait' ? RECONNECT_EMPTY_MS : RECONNECT_ERROR_MS;
    try {
      instance.quit();
    } catch {
      // Socket already closed; nothing else to clean up.
    }
    scheduleReconnect(delay);
  }

  // --- Human-like anti-AFK movement ---------------------------------------
  function scheduleMove() {
    later(() => {
      if (!alive()) return;
      doHumanMove();
    }, MOVE_MIN_MS + Math.random() * (MOVE_MAX_MS - MOVE_MIN_MS));
  }

  function doHumanMove() {
    if (!alive()) return;

    if (!instance.entity) {
      // Dead / not spawned yet; try again on the next tick.
      scheduleMove();
      return;
    }

    const others = otherPlayers(instance);
    if (others.length > 0) {
      log(`Real player(s) online: ${others.join(', ')} — leaving to free RAM.`);
      finish('wait', 'players online');
      return;
    }

    // Clear any stuck controls before each burst.
    try {
      instance.clearControlStates();
    } catch {
      // ignore
    }

    const yaw = Math.random() * Math.PI * 2;
    const pitch = (Math.random() - 0.5) * 0.8;
    const sprint = Math.random() < 0.4;
    const sneak = Math.random() < 0.15;
    const jump = Math.random() < 0.35;

    try {
      instance.look(yaw, pitch, true);
      instance.setControlState('forward', true);
      if (sprint) instance.setControlState('sprint', true);
      if (sneak) instance.setControlState('sneak', true);
      if (jump) {
        instance.setControlState('jump', true);
        later(() => {
          if (!alive()) return;
          try {
            instance.setControlState('jump', false);
          } catch {
            // ignore
          }
        }, 250 + Math.random() * 250);
      }
    } catch (err) {
      log('Movement error:', err && err.message ? err.message : err);
    }

    log(
      `Anti-AFK: walking ${sprint ? 'sprint ' : ''}${sneak ? 'sneak ' : ''}` +
        `${jump ? 'jump ' : ''}(${Math.round((yaw * 180) / Math.PI)} deg)`
    );

    later(() => {
      if (!alive()) return;
      try {
        instance.clearControlStates();
      } catch {
        // ignore
      }
      scheduleMove();
    }, 1000 + Math.random() * 1000);
  }

  // --- Lifecycle events ---------------------------------------------------
  instance.once('login', () => {
    if (!alive()) return;
    log(`Login accepted as ${instance.username}.`);
  });

  instance.once('spawn', () => {
    if (!alive()) return;
    log(`Spawned as ${instance.username} on ${MC_HOST}.`);

    const others = otherPlayers(instance);
    if (others.length > 0) {
      log(`Real player(s) online at spawn: ${others.join(', ')} — leaving now.`);
      finish('wait', 'players online');
      return;
    }

    if (BOT_PASSWORD) {
      later(() => {
        if (!alive()) return;
        try {
          instance.chat(`/login ${BOT_PASSWORD}`);
          log('Sent /login <BOT_PASSWORD>.');
        } catch (err) {
          log('Failed to send /login:', err && err.message ? err.message : err);
        }
      }, LOGIN_DELAY_MS);
    } else {
      log('BOT_PASSWORD is empty — skipping /login.');
    }

    scheduleMove();
  });

  instance.on('playerJoined', (player) => {
    if (!alive() || !player || !player.username) return;
    const self = String(instance.username || MC_USERNAME).toLowerCase();
    if (player.username.toLowerCase() === self) return;

    log(`Real player joined: ${player.username} — disconnecting to free RAM.`);
    finish('wait', `player ${player.username} joined`);
  });

  instance.on('death', () => {
    if (alive()) log('Bot died; waiting for automatic respawn.');
  });

  instance.on('kicked', (reason) => {
    if (!alive()) return;
    const text = describe(reason);
    log('Kicked by server:', text);
    finish('error', `kicked: ${text}`);
  });

  instance.on('error', (err) => {
    if (!alive()) return;
    log('Connection error:', err && err.message ? err.message : err);
    finish('error', 'connection error');
  });

  instance.on('end', (reason) => {
    if (!alive()) return;
    log('Connection ended:', describe(reason));
    finish('error', 'connection ended');
  });
}

// ---------------------------------------------------------------------------
// Process lifecycle
// ---------------------------------------------------------------------------
function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log(`Received ${signal}; shutting down.`);

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  sessionId += 1; // invalidate every pending session timer
  const current = bot;
  bot = null;
  if (current) {
    try {
      current.quit();
    } catch {
      // ignore
    }
  }

  setTimeout(() => process.exit(0), 500).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  log('Unhandled rejection:', describe(reason));
});

log(
  `GOD uptime bot starting (host=${MC_HOST} port=${MC_PORT} ` +
    `username=${MC_USERNAME} version=${MC_VERSION === false ? 'auto' : MC_VERSION} ` +
    `password=${BOT_PASSWORD ? 'set' : 'empty'})`
);

connect();
