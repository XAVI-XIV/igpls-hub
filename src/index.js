// src/index.js
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    headers.set("Content-Security-Policy", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https://vpagwriozrrysfgacbdc.supabase.co https://api-igpls-hub.site https://cloudflareinsights.com https://static.cloudflareinsights.com wss://vpagwriozrrysfgacbdc.supabase.co");
    if (url.protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
    if (url.pathname.endsWith(".js")) headers.set("Content-Type", "text/javascript; charset=utf-8");
    if (!response.ok || url.pathname === "/" || url.pathname.endsWith(".html") || url.pathname.endsWith("config.js")) {
      headers.set("Cache-Control", "no-store");
    } else if (url.pathname.endsWith("igpls-runtime-27stable.js")) {
      headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
    }

    // Inject the shared glass layer after page styles so it normalizes every theme.
    const isHtml = response.ok && (url.pathname === "/" || url.pathname.endsWith(".html"));
    if (isHtml) {
      const html = await response.text();
      const withGlass = html
        // Bust the browser's cached runtime when the particle-layer implementation changes.
        .replace(/(<script\b[^>]*\bsrc=["'])(?:\/)?js\/igpls-runtime-27stable\.js(?:\?[^"']*)?(["'][^>]*>)/gi, '$1/js/igpls-runtime-27stable.js?v=particles-engine-v9-siat-config-v1-nav-hover-expand-v1$2')
        // Refresh the shared content stylesheet across every HTML page after visual-system updates.
        .replace(/(<link\b[^>]*\bhref=["'])(?:\/)?css\/style\.css(?:\?[^"']*)?(["'][^>]*>)/gi, '$1/css/style.css?v=nav-hover-expand-v1$2')
        .replace(
          /<\/head>/i,
          '<link rel="stylesheet" href="/css/glass-surfaces.css?v=particles-engine-v9-siat-config-v1-nav-v8"></head>'
        );
      headers.delete("Content-Length");
      headers.delete("Content-Encoding");
      headers.delete("ETag");
      return new Response(withGlass, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
};
export {
  index_default as default
};
