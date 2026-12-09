const queues = new Map();

async function withKeyLock(key, task) {
  const lockKey = String(key || 'global');
  const previous = queues.get(lockKey) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  queues.set(lockKey, chained);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (queues.get(lockKey) === chained) {
      queues.delete(lockKey);
    }
  }
}

module.exports = { withKeyLock };
