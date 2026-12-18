import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVisitorDataExport, VISITOR_EXPORT_DATASETS } from '../src/lib/visitorDataExport.ts';
import { visitorDataCsv } from '../src/lib/visitorDataCsv.ts';

const page = (dataset, p, rows, total, fromDate = '2027-12-01', toDate = '2027-12-07') => ({
  success: true, dataset, range: { fromDate, toDate, timezone: 'Asia/Dhaka' }, data: rows,
  meta: { page: p, pageSize: 100, total, totalPages: Math.max(1, Math.ceil(total / 100)), returned: rows.length, complete: p >= Math.max(1, Math.ceil(total / 100)) },
});

test('all six datasets export with counts, date metadata and completeness integrity', async () => {
  const calls = [];
  const result = await buildVisitorDataExport({ preset: 'last_7_days' }, {
    async dataExportPage(params) {
      calls.push(params);
      return page(params.dataset, Number(params.page), [{ id: `${params.dataset}-1` }], 1);
    },
  });
  assert.deepEqual(Object.keys(result.datasets), [...VISITOR_EXPORT_DATASETS]);
  assert.deepEqual(result.counts, { visitors: 1, sessions: 1, page_views: 1, events: 1, campaign_attribution: 1, product_interactions: 1 });
  assert.equal(result.integrity.complete, true);
  assert.equal(calls.length, 6);
});

test('empty datasets are valid and remain complete', async () => {
  const result = await buildVisitorDataExport({}, { async dataExportPage(p) { return page(p.dataset, 1, [], 0); } });
  assert.equal(result.integrity.complete, true);
  assert.deepEqual(result.counts, { visitors: 0, sessions: 0, page_views: 0, events: 0, campaign_attribution: 0, product_interactions: 0 });
});

test('one requested dataset can be exported independently', async () => {
  const result = await buildVisitorDataExport({}, { async dataExportPage(p) { return page(p.dataset, 1, [{ id: 'session-a' }], 1); } }, undefined, ['sessions']);
  assert.deepEqual(Object.keys(result.datasets), ['sessions']);
});

test('CSV export escapes quotes and prevents spreadsheet formula injection', () => {
  const csv = visitorDataCsv('events', [{ id: '1', path: '=HYPERLINK("x")', type: '+cmd', value: '-3', note: '@SUM(A1)' }], { fromDate: '2026-12-01', toDate: '2026-12-02' }, 1);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /'=HYPERLINK\(""x""\)/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-3/);
  assert.match(csv, /'@SUM/);
  assert.match(csv, /complete=true/);
});

test('date changes, missing rows and duplicate IDs make the export fail closed', async () => {
  let calls = 0;
  await assert.rejects(() => buildVisitorDataExport({}, { async dataExportPage(p) {
    calls++;
    return page(p.dataset, 1, [{ id: `${p.dataset}-1` }], 1, calls > 1 ? '2027-11-30' : '2027-12-01');
  } }), /Date range changed/);
  await assert.rejects(() => buildVisitorDataExport({}, { async dataExportPage(p) { return page(p.dataset, 1, [], 1); } }), /Incomplete visitors export/);
  await assert.rejects(() => buildVisitorDataExport({}, { async dataExportPage(p) { return page(p.dataset, 1, [{ id: 'same' }, { id: 'same' }], 2); } }), /Incomplete visitors export/);
});

test('an aborted export stops before requesting subsequent data', async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(() => buildVisitorDataExport({}, { async dataExportPage(p) { calls++; controller.abort(); return page(p.dataset, 1, [{ id: 'v' }], 1); } }, controller.signal), { name: 'AbortError' });
  assert.equal(calls, 1);
});
