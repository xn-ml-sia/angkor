export interface LoadJob {
  name: string;
  run: () => void;
}

/**
 * Time-budgeted queue so the first Angkor Wat frame is not blocked on the
 * wider park, foliage, or film setup.
 */
export class LoadQueue {
  private readonly jobs: LoadJob[] = [];
  private current: string | null = null;

  enqueue(name: string, run: () => void): void {
    this.jobs.push({ name, run });
  }

  get pending(): number {
    return this.jobs.length;
  }

  get activeJob(): string | null {
    return this.current;
  }

  get idle(): boolean {
    return this.jobs.length === 0 && this.current === null;
  }

  /** Run jobs until the budget is spent. Always finishes a started job. */
  pump(budgetMs = 8): void {
    const started = performance.now();
    while (this.jobs.length > 0) {
      const job = this.jobs.shift();
      if (!job) break;
      this.current = job.name;
      job.run();
      this.current = null;
      if (performance.now() - started >= budgetMs) break;
    }
  }

  flush(): void {
    while (this.jobs.length > 0) {
      this.pump(Number.POSITIVE_INFINITY);
    }
  }
}
