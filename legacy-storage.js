// Take one snapshot of compatible saves from before the editions had separate slots.
function legacySavePrefix(edition) {
  const prefix = 'planet-defense-' + edition + ':';
  const imported = prefix + 'imported';
  try {
    if (localStorage.getItem(imported)) return prefix;
    const checkpoint = 'obrona-planety-zapis-fali';
    const keys = [checkpoint, 'planet-defense-research-v1', 'planet-defense-statistics-v1',
      'obrona-planety-rekord', 'planet-defense-settings-v1', 'planet-defense-store-test-v1'];
    for (const key of keys) {
      const value = localStorage.getItem(key);
      if (value === null || localStorage.getItem(prefix + key) !== null) continue;
      if (key === checkpoint) {
        let saved;
        try { saved = JSON.parse(value); } catch { continue; }
        if (!Number.isInteger(saved?.version) || saved.version < 1 || saved.version > 20) continue;
      }
      localStorage.setItem(prefix + key, value);
    }
    localStorage.setItem(imported, '1');
  } catch { /* Continue with isolated keys when browser storage is unavailable. */ }
  return prefix;
}
