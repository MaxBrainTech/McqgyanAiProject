import dns from "node:dns";

// Fallback to Google and Cloudflare public DNS resolvers when local router/ISP DNS (e.g. JioFiber)
// refuses or fails to resolve external cloud endpoints (such as Neon PostgreSQL).
const originalLookup = dns.lookup;
const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);

dns.lookup = function (hostname: any, options: any, callback: any) {
  let cb = callback;
  let opts = options;
  if (typeof options === "function") {
    cb = options;
    opts = {};
  }
  originalLookup(hostname, opts, (err: any, address: any, family: any) => {
    if (!err) {
      return cb(null, address, family);
    }
    fallbackResolver.resolve4(hostname, (resErr: any, addresses: any) => {
      if (!resErr && addresses && addresses.length > 0) {
        if (opts && opts.all) {
          return cb(null, addresses.map((addr: string) => ({ address: addr, family: 4 })));
        }
        return cb(null, addresses[0], 4);
      }
      return cb(err, address, family);
    });
  });
} as typeof dns.lookup;
