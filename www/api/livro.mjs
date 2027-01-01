// =====================================================================
//  Função do Vercel: busca livros na Amazon brasileira pelo SerpApi.
//  A chave fica só no Vercel (variável SERPAPI_KEY), nunca no celular.
//    /api/livro?q=titulo   -> { livros: [{ asin, titulo, capa }] }
//    /api/livro?asin=XXXX&titulo=... -> { autor, paginas, ano, genero, sinopse, capa }
//  O plano grátis tem 250 pesquisas por mês, por isso as respostas boas
//  ficam guardadas no cache do Vercel.
// =====================================================================
const reply = (body, status = 200, cache = false) => Response.json(body, {
  status, headers: { 'Cache-Control': cache ? 'public, max-age=3600, s-maxage=2592000' : 'no-store' },
});

async function serp(params) {
  const url = new URL('https://serpapi.com/search.json');
  for (const [k, v] of Object.entries({ ...params, api_key: process.env.SERPAPI_KEY })) url.searchParams.set(k, v);
  const r = await fetch(url, { signal: AbortSignal.timeout(25000) });
  const d = await r.json().catch(() => ({}));
  // "não houve resultados" também vem em error, mas com status 200
  if (!r.ok) throw Object.assign(new Error(String(d.error || r.status)), { status: r.status });
  return d;
}

/** Tira "(Série Livro 1)" e subtítulos de divulgação. */
export function cleanTitle(t) {
  let s = (t || '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s*\|.*$/, '').trim();
  const [head, ...rest] = s.split(/\s*:\s+/);
  if (rest.length && /romance|livro|edi[cç][aã]o|hist[oó]ria de amor|s[eé]rie|best.?seller|ebook/i.test(rest.join(' '))) s = head;
  return s.trim();
}

const GENEROS = [['Romance de época', /romance de [eé]poca|romance hist[oó]rico/i], ['Fantasia', /fantasia|romantasy/i], ['Suspense', /suspense|thriller|policial/i], ['Terror', /terror|horror/i], ['Ficção científica', /fic[cç][aã]o cient[ií]fica|distopia/i], ['Poesia', /poesia|poemas/i], ['Biografia', /biografia|mem[oó]rias de/i], ['Autoajuda', /autoajuda|desenvolvimento pessoal/i], ['Romance', /romance|com[eé]dia rom[aâ]ntica|se apaixon/i]];
/** O gênero, se o título ou a sinopse disserem qual é. */
export const findGenre = (...texts) => {
  for (const t of texts) { const g = GENEROS.find(([, re]) => re.test(t || '')); if (g) return g[0]; }
  return '';
};

const SKIP = /related|bought|review|sponsored|brands|offers|purchase|ranks?$|search_|about_the_author/i;
/** Percorre a ficha do produto chamando fn(chave, valor) em cada texto ou número. */
function walk(o, fn, key = '') {
  if (o == null) return;
  if (typeof o !== 'object') return fn(key, String(o));
  for (const [k, v] of Object.entries(o)) if (!SKIP.test(k)) walk(v, fn, Array.isArray(o) ? key : k);
}

const cleanAuthor = (s) => s.replace(/\((autor|author|escritor)[^)]*\)/gi, '').replace(/^(por|by|de)\s+/i, '').replace(/\s*(format|formato):.*$/i, '').replace(/[,\s]+$/, '').trim();

export function readProduct(d) {
  const out = { autor: '', paginas: 0, ano: '', genero: '', sinopse: '', capa: '' };
  const p = d.product_results || {};
  const names = (v) => [v].flat().map((a) => cleanAuthor(typeof a === 'string' ? a : a?.name || '')).filter(Boolean);
  out.autor = names(p.authors || p.author || d.authors || d.author || d.about_the_author?.name || d.about_the_author?.title).slice(0, 2).join(', ');
  walk(d, (k, v) => {
    if (!out.autor && /^(authors?|autor(es)?|byline|contributors?|escritor)$/i.test(k)) out.autor = cleanAuthor(v);
    if (!out.paginas) {
      const m = v.match(/(\d{1,2}\.?\d{3}|\d{2,3})\s*(páginas|pages)\b/i) || (/print_length|paginas|pages|numero_de_pag/i.test(k) && v.match(/^(\d{2,4})$/));
      if (m) out.paginas = Number(m[1].replace('.', ''));
    }
    if (!out.ano && /publica|publisher|editora|date/i.test(k)) out.ano = (v.match(/\b(1[89]|20)\d{2}\b/) || [''])[0];
  });
  // em livros, a "marca" costuma ser a autora
  if (!out.autor && p.brand && !/visit|visite|loja|store|amazon/i.test(p.brand)) out.autor = cleanAuthor(p.brand);
  const texts = [];
  for (const src of [d.product_description, p.description, d.about_item]) {
    walk(src, (k, v) => { if (!/link|url|image|thumbnail/i.test(k) && v.length > 60 && !/^https?:/.test(v)) texts.push(v); });
    if (texts.length) break;
  }
  out.sinopse = texts.join('\n\n').replace(/<[^>]+>/g, ' ')
    .replace(/([.!?…])(?=[A-ZÀ-Ú“"—])/g, '$1\n').slice(0, 1200); // a Amazon cola os parágrafos
  out.genero = findGenre(p.title, texts.join(' '));
  out.capa = [p.thumbnail, ...(p.thumbnails || [])].find((u) => typeof u === 'string' && /^https:/.test(u)) || '';
  return out;
}

/** O título do resultado do Google traz a autora: "Livro eBook : Leme, Aurora: Amazon.com.br". */
export function readGoogle(d, asin) {
  const out = { autor: '', paginas: 0 };
  const rs = (d.organic_results || []);
  const same = rs.filter((r) => (r.link || '').includes(asin));
  for (const r of [...same, ...rs]) {
    const m = (r.title || '').match(/:\s*([^:|]+?)\s*:\s*Amazon/i);
    if (m && !out.autor) out.autor = m[1].split(/\s*;\s*/)[0].replace(/^([^,]+),\s*(.+)$/, '$2 $1');
    const n = (r.snippet || '').match(/(\d{2,4})\s*(páginas|pages)\b/i);
    if (n && !out.paginas && (same.includes(r) || out.autor)) out.paginas = Number(n[1]);
  }
  return out;
}

export async function GET(request) {
  if (!process.env.SERPAPI_KEY) return reply({ erro: 'sem chave' }, 503);
  // só o próprio app usa, para estranhos não gastarem a cota
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return reply({ erro: 'proibido' }, 403);
  const u = new URL(request.url).searchParams;
  const q = (u.get('q') || '').trim().slice(0, 120), asin = (u.get('asin') || '').toUpperCase();
  try {
    if (/^[A-Z0-9]{10}$/.test(asin)) {
      const out = readProduct(await serp({ engine: 'amazon_product', asin, amazon_domain: 'amazon.com.br' }));
      const titulo = (u.get('titulo') || '').slice(0, 120);
      if (titulo && !out.autor) {
        const g = readGoogle(await serp({ engine: 'google', q: `"${titulo}" livro amazon`, google_domain: 'google.com.br', gl: 'br', hl: 'pt-br' }), asin);
        out.autor = g.autor; out.paginas ||= g.paginas;
      }
      return reply(out, 200, !!out.autor);
    }
    if (q.length < 3) return reply({ livros: [] });
    const d = await serp({ engine: 'amazon', k: `${q} livro`, amazon_domain: 'amazon.com.br' });
    const livros = (d.organic_results || []).filter((r) => r.asin && r.title).slice(0, 20)
      .map((r) => ({ asin: r.asin, titulo: cleanTitle(r.title), capa: r.thumbnail || '' }));
    return reply({ livros }, 200, livros.length > 0);
  } catch (e) {
    console.error(e.message);
    return reply({ erro: e.status === 429 ? 'limite' : 'falhou' }, e.status === 429 ? 429 : 502);
  }
}
