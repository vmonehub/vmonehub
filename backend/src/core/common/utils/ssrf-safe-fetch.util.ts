import * as dns from 'dns';
import { promisify } from 'util';
import * as http from 'http';
import * as https from 'https';

const lookup = promisify(dns.lookup);

const MAX_REDIRECTS = 5;

/**
 * Validates if an IP address is a strictly public, routable IP.
 * Rejects loopback, private networks, cloud metadata, and other reserved ranges.
 */
export function isPublicIP(ip: string, family: number): boolean {
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return false;

    // 0.0.0.0/8 (Current network)
    if (parts[0] === 0) return false;

    // 10.0.0.0/8 (Private)
    if (parts[0] === 10) return false;

    // 127.0.0.0/8 (Loopback)
    if (parts[0] === 127) return false;

    // 169.254.0.0/16 (Link-local / Cloud metadata)
    if (parts[0] === 169 && parts[1] === 254) return false;

    // 172.16.0.0/12 (Private)
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;

    // 192.168.0.0/16 (Private)
    if (parts[0] === 192 && parts[1] === 168) return false;

    // 224.0.0.0/4 (Multicast)
    if (parts[0] >= 224 && parts[0] <= 239) return false;

    // 255.255.255.255/32 (Broadcast)
    if (ip === '255.255.255.255') return false;

    return true;
  } else if (family === 6) {
    const ipLower = ip.toLowerCase();

    // ::1/128 (Loopback)
    if (ipLower === '::1') return false;

    // ::/128 (Unspecified)
    if (ipLower === '::') return false;

    // fc00::/7 (Unique Local Addresses)
    if (ipLower.startsWith('fc') || ipLower.startsWith('fd')) return false;

    // fe80::/10 (Link-local)
    if (
      ipLower.startsWith('fe8') ||
      ipLower.startsWith('fe9') ||
      ipLower.startsWith('fea') ||
      ipLower.startsWith('feb')
    )
      return false;

    // ff00::/8 (Multicast)
    if (ipLower.startsWith('ff')) return false;

    // IPv4-mapped IPv6 (e.g. ::ffff:169.254.169.254 or ::ffff:127.0.0.1)
    if (ipLower.startsWith('::ffff:')) {
      const ipv4Part = ipLower.split(':').pop();
      if (ipv4Part && ipv4Part.includes('.')) {
        return isPublicIP(ipv4Part, 4);
      }
    }

    return true;
  }
  return false;
}

interface SafeFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
  timeout?: number;
}

export interface SafeFetchResponse {
  status: number;
  statusText: string;
  headers: Record<string, string | string[] | undefined>;
  text: () => Promise<string>;
  json: () => Promise<any>;
  ok: boolean;
}

export async function safeFetch(
  url: string,
  options: SafeFetchOptions = {},
  redirectCount = 0,
): Promise<SafeFetchResponse> {
  if (redirectCount > MAX_REDIRECTS) {
    throw new Error('SSRF_PROTECTION: Too many redirects.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch (err) {
    throw new Error(`SSRF_PROTECTION: Invalid URL format.`);
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(
      `SSRF_PROTECTION: Unsupported scheme ${parsedUrl.protocol}`,
    );
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error(`SSRF_PROTECTION: URL credentials not allowed.`);
  }

  const hostname = parsedUrl.hostname;

  // Resolve DNS manually
  let lookupResults: dns.LookupAddress[];
  try {
    lookupResults = await lookup(hostname, { all: true });
  } catch (err) {
    throw new Error(`SSRF_PROTECTION: DNS resolution failed for ${hostname}`);
  }

  if (!lookupResults || lookupResults.length === 0) {
    throw new Error(`SSRF_PROTECTION: No IP addresses found for ${hostname}`);
  }

  // Validate EVERY resolved address
  for (const result of lookupResults) {
    if (!isPublicIP(result.address, result.family)) {
      throw new Error(
        `SSRF_PROTECTION: Hostname resolves to an unsafe/private IP: ${result.address}`,
      );
    }
  }

  // Use the first resolved IP for the actual connection to avoid DNS rebinding race
  const targetIp = lookupResults[0].address;

  const isHttps = parsedUrl.protocol === 'https:';
  const requestModule = isHttps ? https : http;

  const reqOptions: http.RequestOptions | https.RequestOptions = {
    hostname: targetIp,
    port: parsedUrl.port || (isHttps ? 443 : 80),
    path: parsedUrl.pathname + parsedUrl.search,
    method: options.method || 'GET',
    headers: {
      ...options.headers,
      Host: hostname, // Preserve original hostname
    },
    timeout: options.timeout || 10000,
  };

  if (isHttps) {
    (reqOptions as https.RequestOptions).servername = hostname; // SNI
    (reqOptions as https.RequestOptions).rejectUnauthorized = true; // Strict TLS
  }

  // PROOF OF CONFIGURATION
  if (process.env.SSRF_DEBUG_PROOF === 'true') {
    console.log(
      '\n[CODE-LEVEL PROOF] Internal safeFetch request configuration:',
    );
    console.log(`- TCP/socket destination (IP) = ${reqOptions.hostname}`);
    console.log(`- HTTP Host header = ${reqOptions.headers?.['Host']}`);
    console.log(
      `- TLS SNI/servername = ${(reqOptions as https.RequestOptions).servername}`,
    );
    console.log(
      `- rejectUnauthorized = ${(reqOptions as https.RequestOptions).rejectUnauthorized}`,
    );
    console.log(
      `Is direct socket connection to validated IP? ${/^[0-9\.]+$/.test(reqOptions.hostname as string) || /^[a-fA-F0-9:]+$/.test(reqOptions.hostname as string) ? 'YES' : 'NO'}\n`,
    );
  }

  return new Promise((resolve, reject) => {
    const req = requestModule.request(reqOptions, (res) => {
      const status = res.statusCode || 200;

      // Handle Redirects
      if (status >= 300 && status <= 308) {
        if (!res.headers.location) {
          reject(
            new Error('SSRF_PROTECTION: Redirect without location header.'),
          );
          return;
        }
        let redirectUrl = res.headers.location;
        if (!redirectUrl.startsWith('http')) {
          redirectUrl = new URL(redirectUrl, parsedUrl.toString()).toString();
        }
        resolve(safeFetch(redirectUrl, options, redirectCount + 1));
        return;
      }

      let responseData: Buffer[] = [];
      res.on('data', (chunk) => {
        responseData.push(chunk);
      });

      res.on('end', () => {
        const buffer = Buffer.concat(responseData);
        const text = buffer.toString('utf-8');
        resolve({
          status,
          statusText: res.statusMessage || '',
          headers: res.headers,
          ok: status >= 200 && status < 300,
          text: async () => text,
          json: async () => JSON.parse(text),
        });
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () =>
      req.destroy(new Error('SSRF_PROTECTION: Request timeout')),
    );

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}
