  // Prepended by run.sh to every suite except mobile-app: pins the classic phone/tablet layout (ui.mobApp = false)
  // so these suites keep covering it. The app-style mobile view has its own suite.
  { const pin = () => { const k = 'prep-tracker-ui-v1', set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (a, b) { if (a === k) { try { const o = JSON.parse(b); if (o && o.mobApp === undefined) { o.mobApp = false; b = JSON.stringify(o); } } catch (e) {} } return set.call(this, a, b); };
      try { const v = localStorage.getItem(k); if (!v) set.call(localStorage, k, '{"mobApp":false}'); } catch (e) {} };
    const br = page.context().browser(), nc = br.newContext.bind(br);
    br.newContext = async (...a) => { const c = await nc(...a); await c.addInitScript(pin); return c; };
    await page.context().addInitScript(pin); }
