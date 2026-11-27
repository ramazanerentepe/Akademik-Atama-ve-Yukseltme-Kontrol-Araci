// @ts-check

const ETIKET = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?';
const ALAN_ADI = new RegExp(`^${ETIKET}(?:\\.${ETIKET})*$`);
const IPV6 = /^\[[0-9A-Fa-f:.]{2,45}\]$/;
const PORT = /^[0-9]{1,5}$/;

/**
 * "ana-bilgisayar[:port]" metninden yalnızca ana bilgisayar adını (portsuz) çıkarır.
 * Geçerli bir alan adı, IPv4 ya da köşeli parantezli IPv6 değilse null döner.
 * @param {string | undefined} deger
 * @returns {string | null}
 */
export function anaBilgisayarCoz(deger) {
  if (!deger || deger.length > 262) return null;
  if (deger.startsWith('[')) {
    const kapanis = deger.indexOf(']');
    if (kapanis === -1) return null;
    const port = deger.slice(kapanis + 1);
    if (port && !(port.startsWith(':') && PORT.test(port.slice(1)) && Number(port.slice(1)) <= 65535)) return null;
    const ad = deger.slice(0, kapanis + 1);
    return IPV6.test(ad) ? ad : null;
  }
  let ad = deger;
  const ayrac = deger.indexOf(':');
  if (ayrac !== -1) {
    const port = deger.slice(ayrac + 1);
    if (!PORT.test(port) || Number(port) > 65535) return null;
    ad = deger.slice(0, ayrac);
  }
  return ad.length <= 253 && ALAN_ADI.test(ad) ? ad : null;
}

/**
 * HTTP isteklerini HTTPS'e yönlendiren (ve yerel sağlık denetimine yanıt veren) istek işleyicisi.
 * Host başlığı doğrulanır; geçersizse 400 döner (açık yönlendirme/başlık enjeksiyonu olmaz).
 * @param {{ httpsPort: number, disPort?: number, alanAdi?: string | null }} secenek
 *   disPort: tarayıcının gördüğü HTTPS portu (yayımlanan port farklıysa); alanAdi: verilirse Host yerine kullanılır.
 * @returns {(req: any, res: any) => void}
 */
export function yonlendiriciOlustur({ httpsPort, disPort, alanAdi }) {
  const sabitAd = alanAdi ? anaBilgisayarCoz(alanAdi) : null;
  if (alanAdi && (!sabitAd || alanAdi.includes(':') && !alanAdi.startsWith('['))) {
    throw new Error('SUNUCU_ALAN_ADI geçerli bir alan adı ya da IP olmalı (port içermemeli)');
  }
  const port = disPort || httpsPort;
  const portEki = port === 443 ? '' : `:${port}`;

  /** @param {any} res */
  const baslikla = (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
  };

  return (req, res) => {
    baslikla(res);
    const yol = typeof req.url === 'string' ? req.url : '';
    if (req.method === 'GET' && yol.split('?')[0] === '/api/saglik') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ durum: 'ok' }));
      return;
    }
    const ad = sabitAd ?? anaBilgisayarCoz(req.headers.host);
    if (!ad || !yol.startsWith('/')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Geçersiz istek');
      return;
    }
    res.writeHead(301, { Location: `https://${ad}${portEki}${yol}`, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Kalıcı olarak taşındı: HTTPS kullanın');
  };
}
