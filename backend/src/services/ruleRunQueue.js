/** One global queue, and a skip when the same rule is already queued or running. */
export class RuleRunQueue {
  constructor() {
    this.chain = Promise.resolve();
    this.active = new Set();
  }

  enqueue(ruleId, run) {
    const key = String(ruleId);
    if (this.active.has(key)) {
      return Promise.resolve({ skipped: true, ruleId: key });
    }
    this.active.add(key);
    const task = this.chain.then(() => run());
    this.chain = task.then(
      () => undefined,
      () => undefined
    );
    return task.finally(() => {
      this.active.delete(key);
    });
  }
}
