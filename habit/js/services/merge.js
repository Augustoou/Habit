// Junta dados que vêm de fora (backup ou conta) com os daqui.
// Cada registro tem a hora da última mudança, e o mais novo vence.

import { raw, writeRows } from '../store.js';

/** Só passa registro com formato de registro. Um arquivo estranho não entra no banco. */
const valid = (row) => row && typeof row === 'object' && !Array.isArray(row) && typeof row.id === 'string' && row.id.length < 200;

/** Conta pura, para poder testar: o que é novo para este aparelho e o que chegou mais velho do que já temos. */
export function compare(local, remote) {
  const incoming = {};
  const stale = [];
  for (const table of Object.keys(local)) {
    const theirs = new Map((Array.isArray(remote[table]) ? remote[table] : []).filter(valid).map((r) => [r.id, r]));
    const mine = new Map(local[table].map((r) => [r.id, r]));
    const rows = [...theirs.values()].filter((r) => !(mine.get(r.id)?.updatedAt >= (r.updatedAt || 0)));
    if (rows.length) incoming[table] = rows;
    for (const r of theirs.values()) if (mine.get(r.id)?.updatedAt > (r.updatedAt || 0)) stale.push([table, r.id]);
  }
  return { incoming, stale };
}

/** Grava o que é novo. Devolve quantos registros mudaram e quais chegaram velhos. */
export async function mergeRows(remote, options) {
  const { incoming, stale } = compare(raw(), remote);
  // Tudo de uma vez, com os foguinhos por último: pela metade, a contagem cairia e chamas antigas seriam comemoradas de novo.
  const { streaks = [], ...others } = incoming;
  const tables = Object.entries({ ...others, streaks });
  await Promise.all(tables.map(([table, rows]) => writeRows(table, rows, options)));
  return { count: tables.reduce((sum, [, rows]) => sum + rows.length, 0), stale };
}
