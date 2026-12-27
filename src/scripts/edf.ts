// Earliest-deadline-first scheduling, one millisecond at a time.
// The ready task with the nearest deadline runs; a tie goes to the lower task number.
export interface Task { period: number; run: number }

export function schedule(tasks: Task[], length: number) {
  const left = tasks.map(() => 0);
  const due = tasks.map(() => 0);
  const slots: number[] = []; // which task ran in each millisecond, or -1 when all are asleep
  const misses: { task: number; at: number }[] = [];
  for (let t = 0; t < length; t++) {
    tasks.forEach((task, i) => {
      if (t % task.period) return;
      if (left[i] > 0) misses.push({ task: i, at: t });
      left[i] = task.run;
      due[i] = t + task.period;
    });
    let next = -1;
    for (let i = 0; i < tasks.length; i++) if (left[i] > 0 && (next < 0 || due[i] < due[next])) next = i;
    if (next >= 0) left[next]--;
    slots.push(next);
  }
  // Work that was due right at the end counts too.
  left.forEach((n, i) => { if (n > 0 && due[i] <= length) misses.push({ task: i, at: due[i] }); });
  return { slots, misses };
}
