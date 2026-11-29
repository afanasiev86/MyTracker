// A canonical repository key is only used for matching. Credentials and query strings are never stored.
export function repositoryKey(value) {
  if (typeof value !== 'string' || !value) return '';
  const scp = /^git@([^/:]+):(.+)$/.exec(value);
  try {
    const url = new URL(scp ? `ssh://${scp[1]}/${scp[2]}` : value);
    if (!['https:', 'ssh:'].includes(url.protocol) || url.search || url.hash) return '';
    const path = url.pathname.replace(/\/+$/, '').replace(/\.git$/i, '');
    if (!/^\/[\w.-]+(?:\/[\w.-]+)+$/.test(path)) return '';
    const host = url.hostname.toLowerCase();
    const port = url.port && !(url.protocol === 'ssh:' && url.port === '22') ? ':' + url.port : '';
    return host + port + (host === 'github.com' ? path.toLowerCase() : path);
  } catch {
    return '';
  }
}
