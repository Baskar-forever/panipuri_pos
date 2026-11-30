/* Pani Puri Shop POS — local backup and restore */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const APP_ID = 'panipuri-shop-pos';
  const BACKUP_SCHEMA = 2;
  const MAX_SNAPSHOTS = 5;
  const REQUIRED_TABLES = [
    'products',
    'bills',
    'billItems',
    'expenses',
    'cashDays',
    'cashTransactions',
  ];

  const backupDb = new Dexie('panipuri_shop_pos_backup_v1');
  backupDb.version(1).stores({
    snapshots: '++id, createdAt',
  });

  let scheduleTimer = null;
  let snapshotPromise = null;
  let restoring = false;
  let ready = false;

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function fileStamp(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(
      date.getHours(),
    )}${pad(date.getMinutes())}`;
  }

  async function requestPersistence() {
    if (!navigator.storage || typeof navigator.storage.persist !== 'function') return;
    try {
      await navigator.storage.persist();
    } catch (error) {
      // Persistence is a best-effort browser hint.
    }
  }

  async function buildPayload() {
    const data = {};
    for (const table of [...REQUIRED_TABLES, 'settings']) {
      data[table] = await POS.database.db[table].toArray();
    }
    return {
      app: APP_ID,
      schema: BACKUP_SCHEMA,
      createdAt: new Date().toISOString(),
      data,
    };
  }

  function validatePayload(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('This is not a Pani Puri Shop backup file.');
    }
    if (payload.app !== APP_ID || !payload.data || typeof payload.data !== 'object') {
      throw new Error('This is not a Pani Puri Shop backup file.');
    }
    for (const table of REQUIRED_TABLES) {
      if (!Array.isArray(payload.data[table])) {
        throw new Error('The backup file is missing required data.');
      }
    }
    if (payload.data.settings != null && !Array.isArray(payload.data.settings)) {
      throw new Error('The backup file has invalid settings data.');
    }
    return payload;
  }

  async function trimSnapshots() {
    const rows = await backupDb.snapshots.orderBy('createdAt').toArray();
    if (rows.length <= MAX_SNAPSHOTS) return;
    const remove = rows.slice(0, rows.length - MAX_SNAPSHOTS);
    await backupDb.snapshots.bulkDelete(remove.map((row) => row.id));
  }

  async function createSnapshot() {
    if (restoring) throw new Error('A restore is in progress.');
    if (snapshotPromise) return snapshotPromise;

    snapshotPromise = (async () => {
      const payload = await buildPayload();
      await backupDb.snapshots.add({
        createdAt: payload.createdAt,
        payload,
      });
      await POS.database.setSetting('lastBackupAt', payload.createdAt);
      await trimSnapshots();
      return payload;
    })();

    try {
      return await snapshotPromise;
    } finally {
      snapshotPromise = null;
    }
  }

  async function isAutoBackupEnabled() {
    return (await POS.database.getSetting('autoBackup', true)) !== false;
  }

  async function schedule() {
    try {
      if (!ready || restoring) return;
      if (!(await isAutoBackupEnabled())) return;

      clearTimeout(scheduleTimer);
      scheduleTimer = setTimeout(async () => {
        try {
          if (restoring) return;
          if (!(await isAutoBackupEnabled())) return;
          await createSnapshot();
        } catch (error) {
          console.warn('Automatic local backup failed', error);
        }
      }, 1200);
    } catch (error) {
      console.warn('Could not schedule a local backup', error);
    }
  }

  async function getLatestSnapshot() {
    return (await backupDb.snapshots.orderBy('createdAt').last()) || null;
  }

  async function getStatus() {
    const [autoBackup, lastBackupAt, latest, count] = await Promise.all([
      isAutoBackupEnabled(),
      POS.database.getSetting('lastBackupAt', null),
      getLatestSnapshot(),
      backupDb.snapshots.count(),
    ]);
    return {
      autoBackup,
      lastBackupAt,
      latestCreatedAt: latest ? latest.createdAt : null,
      snapshotCount: count,
    };
  }

  async function setAutoBackup(enabled) {
    await POS.database.setSetting('autoBackup', !!enabled);
    if (enabled) {
      await requestPersistence();
      await createSnapshot();
    } else {
      clearTimeout(scheduleTimer);
      scheduleTimer = null;
    }
  }

  async function download(payload) {
    const backup = payload || (await createSnapshot());
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `panipuri-shop-backup-${fileStamp()}.json`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return backup;
  }

  async function parseFile(file) {
    if (!file) throw new Error('Choose a backup file first.');
    if (file.size > 25 * 1024 * 1024) {
      throw new Error('That backup file is too large (maximum 25 MB).');
    }
    let payload;
    try {
      payload = JSON.parse(await file.text());
    } catch (error) {
      throw new Error('That file is not valid JSON.');
    }
    return validatePayload(payload);
  }

  async function restore(payload) {
    validatePayload(payload);
    restoring = true;
    clearTimeout(scheduleTimer);
    scheduleTimer = null;
    try {
      await POS.database.replaceAllData(payload.data);
      POS.products.invalidate();
      await POS.products.load(true);
    } finally {
      restoring = false;
    }

    // Make the restored state the newest local snapshot so "Restore latest"
    // cannot silently roll the shop back to the pre-restore data.
    try {
      await createSnapshot();
    } catch (error) {
      console.warn('Could not snapshot the restored data', error);
    }
  }

  async function clearSnapshots() {
    clearTimeout(scheduleTimer);
    scheduleTimer = null;
    await backupDb.snapshots.clear();
    await POS.database.setSetting('lastBackupAt', null);
  }

  async function init() {
    await backupDb.open();
    ready = true;
    await requestPersistence();

    const status = await getStatus();
    if (status.autoBackup) {
      const latest = await getLatestSnapshot();
      const lastTime = latest ? new Date(latest.createdAt).getTime() : 0;
      if (!latest || Date.now() - lastTime > 6 * 60 * 60 * 1000) {
        await createSnapshot();
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'hidden' || restoring) return;
      isAutoBackupEnabled()
        .then((enabled) => {
          if (enabled) return createSnapshot();
          return null;
        })
        .catch(() => {});
    });
  }

  POS.backup = {
    init,
    schedule,
    snapshotNow: createSnapshot,
    download,
    getLatestSnapshot,
    getStatus,
    setAutoBackup,
    parseFile,
    restore,
    clearSnapshots,
    validatePayload,
  };
})();
