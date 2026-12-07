export const gib = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(bytes < 10 * 1024 ** 3 ? 1 : 0)} GiB`;
export const gibPrecise = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1)} GiB`;
export const memory = (mib: number) => (mib >= 1024 ? `${(mib / 1024).toFixed(0)} GiB` : `${mib} MiB`);
export const percent = (done: number, total: number) => (total ? Math.floor((done / total) * 100) : 0);
