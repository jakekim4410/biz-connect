const assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs");
let events = {},
  result,
  done,
  prefs;
vm.runInNewContext(fs.readFileSync("public/sw.js", "utf8"), {
  caches: { open: async () => ({ match: async () => Response.json(prefs) }) },
  fetch: async () => {},
  self: {
    addEventListener: (key, cb) => (events[key] = cb),
    registration: { showNotification: (_, opt) => (result = opt) },
    clients: { matchAll: () => [] },
  },
});
(async () => {
  for (const [mode, tag, until, silent] of [
    ["all", "message-5", 0, false],
    ["invites", "message-5", 0, true],
    ["invites", "instant-1", 0, false],
    ["invites", "invitation-3", 0, false],
    ["quiet", "instant-1", Date.now() + 50000, true],
    ["quiet", "test-invite", Date.now() + 50000, false],
    ["quiet", "message-5", 100, false],
  ]) {
    prefs = { mode, until };
    events.push({
      data: {
        json: () => ({ tag, testId: tag.startsWith("test") ? "t" : null }),
      },
      waitUntil: (p) => (done = p),
    });
    await done;
    assert.equal(result.renotify, !silent);
    assert.equal(!!result.silent, silent);
    assert.equal(result.badge, "/bc-notification.png");
  }
  console.log("7 passed");
})();
