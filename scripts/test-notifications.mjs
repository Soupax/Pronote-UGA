import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Node 24 : modules React Native/Expo simulés et imports TypeScript relatifs sans extension.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react-native') {
      return {
        url: `data:text/javascript,${encodeURIComponent('export const Platform = globalThis.__testPlatform;')}`,
        shortCircuit: true,
      };
    }
    if (specifier === 'expo-notifications') {
      const source = `
        const call = (name, args) => globalThis.__testNotifications[name](...args);
        export const AndroidImportance = { DEFAULT: 3 };
        export const SchedulableTriggerInputTypes = { DATE: 'date' };
        export const setNotificationChannelAsync = (...args) => call('setNotificationChannelAsync', args);
        export const requestPermissionsAsync = (...args) => call('requestPermissionsAsync', args);
        export const getExactAlarmPermissionsAsync = (...args) => call('getExactAlarmPermissionsAsync', args);
        export const requestExactAlarmPermissionsAsync = (...args) => call('requestExactAlarmPermissionsAsync', args);
        export const cancelAllScheduledNotificationsAsync = (...args) => call('cancelAllScheduledNotificationsAsync', args);
        export const scheduleNotificationAsync = (...args) => call('scheduleNotificationAsync', args);
      `;
      return { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true };
    }
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // Laisse l'erreur de résolution d'origine si le fichier n'existe pas.
      }
    }
    return nextResolve(specifier, context);
  },
});

const RealDate = Date;
let nowMs = new RealDate(2026, 11, 23, 17, 0, 0, 0).getTime();
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(nowMs);
    else super(...args);
  }
  static now() { return nowMs; }
};
const setNow = (date) => { nowMs = date.getTime(); };

globalThis.__testPlatform = { OS: 'android' };
const calls = [];
const scheduled = [];
let notificationGranted = false;
let exactGranted = false;
let exactRequestGranted = false;
globalThis.__testNotifications = {
  setNotificationChannelAsync: async () => { calls.push('channel'); },
  requestPermissionsAsync: async () => { calls.push('permission'); return { granted: notificationGranted }; },
  getExactAlarmPermissionsAsync: async () => { calls.push('getExact'); return { granted: exactGranted }; },
  requestExactAlarmPermissionsAsync: async () => { calls.push('requestExact'); return { granted: exactRequestGranted }; },
  cancelAllScheduledNotificationsAsync: async () => { calls.push('cancel'); },
  scheduleNotificationAsync: async (request) => { calls.push('schedule'); scheduled.push(request); return 'notification-id'; },
};

const { syncReminders } = await import('../src/lib/notifications.ts');
const homework = (due) => [{
  id: `devoir-${due}`, code: '', subject: 'Maths', text: 'Exercices', due, done: false, source: 'perso',
}];

let count = 0;
async function test(name, run) {
  await run();
  count += 1;
  console.log(`ok ${count} ${name}`);
}

await test('un refus de notification ne supprime pas les rappels existants', async () => {
  calls.length = 0;
  notificationGranted = false;
  const why = await syncReminders(homework('2026-12-24'), true);
  assert.match(why, /Autorise les notifications/);
  assert.ok(!calls.includes('cancel'));
  assert.ok(!calls.includes('getExact'));
});

await test('un refus des alarmes exactes est explicite et conserve les rappels', async () => {
  calls.length = 0;
  notificationGranted = true;
  exactGranted = false;
  exactRequestGranted = false;
  const why = await syncReminders(homework('2026-12-24'), true);
  assert.match(why, /alarmes exactes/);
  assert.ok(!calls.includes('cancel'));
});

await test('Android demande les deux autorisations puis programme la veille à 18 h', async () => {
  calls.length = 0;
  scheduled.length = 0;
  exactRequestGranted = true;
  const why = await syncReminders(homework('2026-12-24'), true);
  assert.equal(why, '');
  assert.deepEqual(calls, ['channel', 'permission', 'getExact', 'requestExact', 'cancel', 'schedule']);
  assert.equal(scheduled.length, 1);
  const trigger = scheduled[0].trigger;
  assert.equal(trigger.type, 'date');
  assert.equal(trigger.channelId, 'devoirs');
  assert.equal(trigger.date.getFullYear(), 2026);
  assert.equal(trigger.date.getMonth(), 11);
  assert.equal(trigger.date.getDate(), 23);
  assert.equal(trigger.date.getHours(), 18);
  assert.equal(trigger.date.getMinutes(), 0);
});

await test('la désactivation annule sans redemander les autorisations', async () => {
  calls.length = 0;
  globalThis.__testNotifications.requestPermissionsAsync = async () => { throw new Error('ne doit pas être appelé'); };
  const why = await syncReminders([], false);
  assert.equal(why, '');
  assert.deepEqual(calls, ['cancel']);
  globalThis.__testNotifications.requestPermissionsAsync = async () => {
    calls.push('permission');
    return { granted: notificationGranted };
  };
});

// Ordinateur : pont et minuteurs simulés, importés après la création du pont.
globalThis.__testPlatform.OS = 'web';
const displayed = [];
globalThis.pronote = { notify: (n) => displayed.push(n) };
let intervalFn = null;
globalThis.setInterval = (fn) => { intervalFn = fn; return 1; };
globalThis.clearInterval = () => { intervalFn = null; };
const { syncReminders: syncRemindersWeb } = await import('../src/lib/notifications.web.ts');

await test('desktop rattrape le rappel de 18 h à l’activation sans doublon', async () => {
  setNow(new RealDate(2026, 11, 23, 19, 0, 0, 0));
  displayed.length = 0;
  assert.equal(await syncRemindersWeb(homework('2026-12-24'), true), '');
  assert.equal(displayed.length, 1);
  assert.equal(displayed[0].id, 'devoirs-2026-12-24');
  assert.equal(await syncRemindersWeb(homework('2026-12-24'), true), '');
  assert.equal(displayed.length, 1);
});

await test('desktop déclenche un rappel futur à 18 h', async () => {
  setNow(new RealDate(2026, 11, 23, 17, 0, 0, 0));
  displayed.length = 0;
  assert.equal(await syncRemindersWeb(homework('2026-12-25'), true), '');
  assert.equal(displayed.length, 0);
  assert.equal(typeof intervalFn, 'function');
  const fire = intervalFn;
  setNow(new RealDate(2026, 11, 24, 18, 1, 0, 0));
  fire();
  assert.equal(displayed.length, 1);
  assert.equal(displayed[0].id, 'devoirs-2026-12-25');
});

await test('desktop ignore un rappel vieux de plus de trois heures', async () => {
  setNow(new RealDate(2026, 11, 26, 21, 1, 0, 0));
  displayed.length = 0;
  assert.equal(await syncRemindersWeb(homework('2026-12-27'), true), '');
  assert.equal(displayed.length, 0);
  assert.equal(intervalFn, null);
});

await test('desktop ne déclenche plus un rappel futur après désactivation', async () => {
  setNow(new RealDate(2026, 11, 26, 17, 0, 0, 0));
  displayed.length = 0;
  assert.equal(await syncRemindersWeb(homework('2026-12-28'), true), '');
  assert.equal(typeof intervalFn, 'function');
  assert.equal(await syncRemindersWeb([], false), '');
  assert.equal(intervalFn, null);
  setNow(new RealDate(2026, 11, 27, 18, 1, 0, 0));
  assert.equal(displayed.length, 0);
});

globalThis.Date = RealDate;
console.log(`\n${count} tests de notifications réussis.`);
