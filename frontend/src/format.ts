export const gib = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(0)} GiB`;
export const memory = (mib: number) => (mib >= 1024 ? `${(mib / 1024).toFixed(0)} GiB` : `${mib} MiB`);
