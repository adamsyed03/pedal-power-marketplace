import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('default Vercel schedules fit the daily Hobby deployment limit', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  for (const cron of config.crons) {
    const [minute, hour, day, month, weekday] = cron.schedule.trim().split(/\s+/);
    assert.match(minute, /^\d{1,2}$/, `${cron.path}: a repeating minute field prevents Hobby deployment`);
    assert.match(hour, /^\d{1,2}$/, `${cron.path}: a repeating hour field prevents Hobby deployment`);
    assert.ok(Number(minute) < 60 && Number(hour) < 24);
    assert.deepEqual([day, month, weekday], ['*', '*', '*']);
  }
  assert.ok(config.crons.some(cron => cron.path === '/api/admin/orders?action=retry&scheduled=1'), 'preorder recovery remains scheduled');
});
