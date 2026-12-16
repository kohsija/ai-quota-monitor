'use strict';
/**
 * Mirrors console output into %APPDATA%\AI Quota Monitor\logs\main.log
 * (rotated at 1 MB, one backup) so problems can be diagnosed on user machines.
 * Secrets are never logged: providers only log error codes/messages.
 */
const fs = require('fs');
const path = require('path');
const util = require('util');

function installLogger(dir) {
  const logDir = path.join(dir, 'logs');
  const file = path.join(logDir, 'main.log');
  try { fs.mkdirSync(logDir, { recursive: true }); } catch { /* ignore */ }
  const rotate = () => {
    try {
      if (fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, file + '.1');
    } catch { /* no file yet */ }
  };
  rotate();
  const write = (level, args) => {
    const line = `${new Date().toISOString()} [${level}] ${util.format(...args)}\n`;
    try { fs.appendFileSync(file, line); } catch { /* ignore */ }
  };
  for (const level of ['log', 'info', 'warn', 'error']) {
    const orig = console[level].bind(console);
    console[level] = (...args) => { write(level.toUpperCase(), args); try { orig(...args); } catch { /* closed stdout */ } };
  }
  setInterval(rotate, 10 * 60_000).unref();
  return file;
}

module.exports = { installLogger };
