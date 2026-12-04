const { Client } = require('ads-client');
const T = '169.254.106.244.1.1';
const variants = [
  { targetAmsNetId: T, targetAdsPort: 851 },
  { targetAmsNetId: T, targetAdsPort: 851, routerAddress: '127.0.0.1', localAmsNetId: '127.0.0.1.1.5', localAdsPort: 32750 },
  { targetAmsNetId: T, targetAdsPort: 851, routerAddress: '169.254.54.237', localAmsNetId: '169.254.54.237.1.1', localAdsPort: 32750 },
  { targetAmsNetId: T, targetAdsPort: 851, routerAddress: '10.134.56.203', localAmsNetId: '10.134.56.203.1.1', localAdsPort: 32750 },
];
(async () => {
  for (const v of variants) {
    const c = new Client(v);
    try {
      const r = await c.connect();
      console.log('OK', JSON.stringify(v), JSON.stringify(r));
      await c.disconnect();
    } catch (e) { console.log('FAIL', JSON.stringify(v), e.message); try { await c.disconnect(); } catch {} }
  }
  process.exit(0);
})();
