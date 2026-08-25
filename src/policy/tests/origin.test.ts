import { describe, it, expect } from 'vitest';
import { classifyOrigin, isLocalHostname, isLocalIPv4 } from '../origin';

describe('isLocalIPv4', () => {
  it('accepts 127.0.0.0/8 exact', () => {
    expect(isLocalIPv4('127.0.0.1')).toBe(true);
    expect(isLocalIPv4('127.0.0.1'.toLowerCase())).toBe(true);
    expect(isLocalIPv4('127.12.34.56')).toBe(true);
    expect(isLocalIPv4('127.255.255.255')).toBe(true);
    expect(isLocalIPv4('127.0.0.0')).toBe(true);
  });
  it('rejects non-127', () => {
    expect(isLocalIPv4('192.168.1.1')).toBe(false);
    expect(isLocalIPv4('10.0.0.1')).toBe(false);
    expect(isLocalIPv4('172.16.0.1')).toBe(false);
    expect(isLocalIPv4('128.0.0.1')).toBe(false);
    expect(isLocalIPv4('0.0.0.0')).toBe(false);
    expect(isLocalIPv4('126.255.255.255')).toBe(false);
  });
  it('rejects deceptive hostname that merely starts with 127.', () => {
    // These are caught before reaching isLocalIPv4 at classifyOrigin level (hostname is not exactly an IPv4 literal),
    // but isLocalIPv4 must still reject non-exact forms
    expect(isLocalIPv4('127.0.0.1.evil.com')).toBe(false);
  });
});

describe('isLocalHostname', () => {
  it('localhost exact', () => {
    expect(isLocalHostname('localhost')).toBe(true);
    expect(isLocalHostname('LOCALHOST')).toBe(true);
    expect(isLocalHostname('localhost.')).toBe(true); // trailing dot
  });
  it('*.localhost suffix', () => {
    expect(isLocalHostname('app.localhost')).toBe(true);
    expect(isLocalHostname('a.b.localhost')).toBe(true);
    expect(isLocalHostname('foo.localhost')).toBe(true);
    expect(isLocalHostname('APP.LOCALHOST')).toBe(true);
  });
  it('::1 exact', () => {
    expect(isLocalHostname('::1')).toBe(true);
    expect(isLocalHostname('[::1]')).toBe(true);
    expect(isLocalHostname('0:0:0:0:0:0:0:1')).toBe(true);
  });
  it('deceptive hosts are not local', () => {
    expect(isLocalHostname('localhost.evil.com')).toBe(false);
    expect(isLocalHostname('evil-localhost.com')).toBe(false);
    expect(isLocalHostname('127.0.0.1.evil.com')).toBe(false);
  });
});

describe('classifyOrigin', () => {
  it('localhost → LOCAL (with port, path, query)', () => {
    expect(classifyOrigin('http://localhost')).toBe('local');
    expect(classifyOrigin('http://localhost:3000')).toBe('local');
    expect(classifyOrigin('http://localhost:3000/foo?x=1')).toBe('local');
    expect(classifyOrigin('https://localhost/path')).toBe('local');
    expect(classifyOrigin('http://LOCALHOST:5173')).toBe('local');
    expect(classifyOrigin('http://localhost.')).toBe('local');
  });

  it('*.localhost → LOCAL', () => {
    expect(classifyOrigin('http://app.localhost')).toBe('local');
    expect(classifyOrigin('http://a.b.localhost:5173')).toBe('local');
    expect(classifyOrigin('http://foo.localhost')).toBe('local');
    expect(classifyOrigin('http://my-app.localhost:3000/api')).toBe('local');
  });

  it('127.0.0.0/8 → LOCAL', () => {
    expect(classifyOrigin('http://127.0.0.1')).toBe('local');
    expect(classifyOrigin('http://127.0.0.1:8765')).toBe('local');
    expect(classifyOrigin('http://127.12.34.56/path')).toBe('local');
    expect(classifyOrigin('http://127.255.255.255')).toBe('local');
    expect(classifyOrigin('http://127.0.0.0')).toBe('local');
    expect(classifyOrigin('http://127.0.0.1:3000/foo')).toBe('local');
  });

  it('::1 → LOCAL', () => {
    expect(classifyOrigin('http://[::1]')).toBe('local');
    expect(classifyOrigin('http://[::1]:3000')).toBe('local');
    expect(classifyOrigin('http://[::1]:3000/path?x=1')).toBe('local');
    expect(classifyOrigin('https://[::1]/')).toBe('local');
  });

  it('deceptive localhost → REMOTE', () => {
    expect(classifyOrigin('http://localhost.evil.com')).toBe('remote');
    expect(classifyOrigin('http://evil-localhost.com')).toBe('remote');
    expect(classifyOrigin('http://127.0.0.1.evil.com')).toBe('remote');
    expect(classifyOrigin('http://127.0.0.1com')).toBe('remote');
  });

  it('private LAN → REMOTE', () => {
    expect(classifyOrigin('http://192.168.1.1')).toBe('remote');
    expect(classifyOrigin('http://10.0.0.5')).toBe('remote');
    expect(classifyOrigin('http://10.1.2.3:3000')).toBe('remote');
    expect(classifyOrigin('http://172.16.0.1')).toBe('remote');
    expect(classifyOrigin('http://172.31.255.255')).toBe('remote');
    expect(classifyOrigin('http://0.0.0.0')).toBe('remote');
    expect(classifyOrigin('http://0.0.0.0:3000')).toBe('remote');
  });

  it('public HTTPS → REMOTE', () => {
    expect(classifyOrigin('https://example.com')).toBe('remote');
    expect(classifyOrigin('https://github.com/hydro13/tandem-browser')).toBe('remote');
    expect(classifyOrigin('https://google.com:443/search')).toBe('remote');
  });

  it('file:/about:/data:/blob:/chrome:/devtools: and unknown → REMOTE (no allowlist)', () => {
    expect(classifyOrigin('file:///Users/vike/Desktop/tandem-browser/shell/newtab.html')).toBe('remote');
    expect(classifyOrigin('file:///tmp/foo.html')).toBe('remote');
    expect(classifyOrigin('about:blank')).toBe('remote');
    expect(classifyOrigin('data:text/html,hi')).toBe('remote');
    expect(classifyOrigin('blob:http://localhost/blob-id')).toBe('remote');
    expect(classifyOrigin('chrome://settings')).toBe('remote');
    expect(classifyOrigin('devtools://devtools/bundled/inspector.html')).toBe('remote');
  });

  it('malformed / empty → REMOTE', () => {
    expect(classifyOrigin('')).toBe('remote');
    expect(classifyOrigin('   ')).toBe('remote');
    expect(classifyOrigin('not a url')).toBe('remote');
    expect(classifyOrigin('http://')).toBe('remote');
    expect(classifyOrigin('localhost')).toBe('remote'); // no scheme → URL parse fails → remote
  });

  it('case normalization', () => {
    expect(classifyOrigin('http://LOCALHOST')).toBe('local');
    expect(classifyOrigin('http://LocalHost:3000')).toBe('local');
    expect(classifyOrigin('http://APP.LOCALHOST')).toBe('local');
  });
});
