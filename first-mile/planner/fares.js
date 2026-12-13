'use strict';

// Two adult single fares per student. Monetary values are integer hundredths.
const farePlanner = (() => {
  const checked = '13 December 2026 (UTC)';
  const amba = 'https://www.argentina.gob.ar/redsube/tarifas-de-transporte-publico-amba';
  const rates = {
    buenosAires: {
      city: 'Buenos Aires, Argentina', currency: 'ARS',
      center: [196600, 'Subte · registered SUBE, first 20 journeys', amba],
      outer: [79000, 'Rail section 3 · registered SUBE, train only', amba],
    },
    montevideo: {
      city: 'Montevideo, Uruguay', currency: 'UYU',
      center: [5200, 'Urban bus · STM electronic, one hour',
        'https://montevideo.gub.uy/tipo/area-tematica/sistema-de-transporte-metropolitano/tarifas-del-transporte-colectivo-urbano'],
      outer: [11000, 'Suburban bus · Anillo 1',
        'https://www.gub.uy/ministerio-transporte-obras-publicas/institucional/normativa/resolucion-sn026-ajuste-tarifas-transporte-suburbano-pasajeros'],
    },
    lisbon: {
      city: 'Lisbon, Portugal', currency: 'EUR',
      center: [190, 'Carris / Metro · single ticket', 'https://www.carris.pt/en/discover/prices-table-2026/'],
      outer: [255, 'CP urban train · four zones', 'https://www.cp.pt/info/documents/d/cp/precos-comboios-urbanos-lisboa-1'],
    },
    madrid: {
      city: 'Madrid, Spain', currency: 'EUR',
      center: [200, 'Metro Zone A · upper estimate, 10+ stations',
        'https://www.crtm.es/billetes-sencillos-diez-viajes?lang=es&zona=A'],
      outer: [260, 'Renfe Cercanías · four zones',
        'https://www.renfe.com/es/es/cercanias/cercanias-madrid/tarifas/billetes'],
    },
  };
  function quote(city, mode) {
    if (!Object.hasOwn(rates, city)) throw new Error('Check this city and route manually.');
    if (mode === 'test') return { currency: 'test units', center: 500n, outer: 600n };
    if (mode !== 'local') throw new Error('Choose a fare source.');
    const rate = rates[city];
    return { currency: rate.currency, center: BigInt(rate.center[0]) * 2n, outer: BigInt(rate.outer[0]) * 2n };
  }
  function parseBudget(text) {
    if (!/^\d{1,15}([.,]\d{1,2})?$/.test(text.trim()))
      throw new Error('Enter a nonnegative budget with up to 15 digits and two decimals. Omit thousands separators.');
    const [whole, fraction = ''] = text.trim().split(/[.,]/);
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }
  function plan(fare, amount, strategy, minimum = '') {
    const budget = parseBudget(amount);
    if (!['center', 'outer', 'mixed'].includes(strategy)) throw new Error('Choose an allocation.');
    if (strategy === 'mixed' && !/^\d{1,15}$/.test(minimum.trim()))
      throw new Error('Enter a whole number of outer riders, zero or more.');
    const requested = strategy === 'mixed' ? BigInt(minimum) : 0n;
    const shortfall = requested * fare.outer - budget;
    if (shortfall > 0n) return { center: 0n, outer: 0n, cost: 0n, left: budget, shortfall };
    const outer = strategy === 'outer' ? budget / fare.outer : requested;
    const center = strategy === 'outer' ? 0n : (budget - outer * fare.outer) / fare.center;
    const cost = center * fare.center + outer * fare.outer;
    return { center, outer, cost, left: budget - cost, shortfall: 0n };
  }
  return { rates, checked, quote, plan };
})();
if (typeof module !== 'undefined') module.exports = farePlanner;
