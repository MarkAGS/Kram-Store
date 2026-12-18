import { runStoreMaintenance } from '../server/storeMaintenanceEngine.mjs';

const args = new Set(process.argv.slice(2));
const applyUpdates = args.has('--apply');
const autoAddPromos = args.has('--auto-add-promos');
const skipCovers = args.has('--skip-covers');

async function main() {
  console.log(
    `[Store Engine] Starting verification (apply=${applyUpdates}, autoAddPromos=${autoAddPromos})...`
  );
  const report = await runStoreMaintenance({
    applyUpdates,
    autoAddPromos,
    verifyCovers: !skipCovers,
  });

  const s = report.summary;
  console.log(`\n=== STORE HEALTH REPORT (${report.status.toUpperCase()}) ===`);
  console.log(`Duration: ${(report.durationMs / 1000).toFixed(1)}s`);
  console.log(
    `Games: ${s.totalGames} | Synced TR: ${s.syncedPrices} | Price changes: ${s.priceChanges} | Active offers: ${s.activeOffers}`
  );
  console.log(
    `Unavailable TR: ${s.unavailableInTr} | Covers checked: ${s.checkedCovers} (broken: ${s.brokenCovers})`
  );
  console.log(
    `Rates: BCV ${s.bcvOk ? s.bcvRate + ' Bs' : 'FAIL'} | Binance P2P ${s.binanceOk ? s.binanceRate + ' Bs' : 'FAIL'}`
  );
  console.log(
    `New promos detected (TR+US): ${s.newPromosDetected} (imported: ${s.newPromosImported})`
  );
  console.log(`Alerts: ${report.alerts.length}`);
  for (const a of report.alerts.slice(0, 10)) {
    console.log(` - [${a.severity}] ${a.title}`);
  }
}

main().catch((err) => {
  console.error('[Store Engine] Fatal error:', err);
  process.exit(1);
});
