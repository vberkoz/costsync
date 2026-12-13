import { get, update } from './db.js';
import { queueOperation } from './sync.js';

export const DEFAULT_SETTINGS = {
  id: '__settings__',
  categories: [
    'Development', 'Investing', 'Reserving', 'Service',
    'Utilities', 'Charity', 'Health', 'Travel',
    'Food', 'Wants', 'Clothes', 'Education', 'Household'
  ],
  version: Date.now(),
  isSettings: true
};

let cachedSettings = null;

export async function getSettings() {
  if (cachedSettings) return cachedSettings;
  
  const localSettings = await get('costs', '__settings__');
  if (localSettings) {
    cachedSettings = localSettings;
    return localSettings;
  }
  
  await update('costs', DEFAULT_SETTINGS);
  cachedSettings = DEFAULT_SETTINGS;
  return DEFAULT_SETTINGS;
}

export async function updateSettings(settings) {
  settings.id = '__settings__';
  settings.version = Date.now();
  settings.isSettings = true;
  await update('costs', settings);
  cachedSettings = settings;
  
  await queueOperation('update', settings);
  
  window.dispatchEvent(new CustomEvent('costsync:settings-updated', { detail: settings }));
}

export function clearCache() {
  cachedSettings = null;
}
