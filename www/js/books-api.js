// =====================================================================
//  Busca de livros e capas na internet.
//  1) Google Books (melhor para edições brasileiras)
//  2) Open Library (reserva, e tem capas grandes)
//  Os dois são gratuitos e funcionam sem chave. Se o Google Books
//  começar a recusar (limite diário), dá para colocar uma chave grátis
//  em Ajustes > Google Books.
// =====================================================================
import { state } from './store.js';

const timeout = (ms) => {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
};

function https(url) {
  return url ? url.replace(/^http:/, 'https:').replace('&edge=curl', '') : '';
}

async function googleBooks(q) {
  const key = state.settings.googleKey ? `&key=${encodeURIComponent(state.settings.googleKey)}` : '';
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books${key}`;
  const r = await fetch(url, { signal: timeout(8000) });
  if (!r.ok) throw new Error('google ' + r.status);
  const d = await r.json();
  return (d.items || []).map((it) => {
    const v = it.volumeInfo || {};
    const img = v.imageLinks || {};
    let cover = https(img.extraLarge || img.large || img.medium || img.thumbnail || img.smallThumbnail || '');
    if (cover) cover = cover.replace(/zoom=\d/, 'zoom=1');
    return {
      source: 'google',
      title: [v.title, v.subtitle].filter(Boolean).join(': '),
      author: (v.authors || []).join(', '),
      pages: v.pageCount || 0,
      year: (v.publishedDate || '').slice(0, 4),
      language: v.language || '',
      categories: v.categories || [],
      description: (v.description || '').replace(/<[^>]+>/g, '').slice(0, 1200),
      cover,
      isbn: ((v.industryIdentifiers || []).find((i) => i.type === 'ISBN_13') || {}).identifier || '',
    };
  });
}

const OL_LANG = { por: 'pt', eng: 'en', spa: 'es', fre: 'fr', ita: 'it', ger: 'de' };

async function openLibrary(q) {
  const fields = 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,language,subject';
  const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=12&fields=${fields}`, { signal: timeout(9000) });
  if (!r.ok) throw new Error('openlibrary ' + r.status);
  const d = await r.json();
  return (d.docs || []).map((x) => ({
    source: 'openlibrary',
    title: x.title || '',
    author: (x.author_name || []).slice(0, 2).join(', '),
    pages: x.number_of_pages_median || 0,
    year: String(x.first_publish_year || ''),
    language: (x.language || []).includes('por') ? 'pt' : OL_LANG[(x.language || [])[0]] || '',
    categories: (x.subject || []).slice(0, 8),
    description: '',
    cover: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg` : '',
  }));
}

/** Busca nos dois serviços e junta os resultados (com capa primeiro). */
export async function searchBooks(q) {
  const [g, o] = await Promise.allSettled([googleBooks(q), openLibrary(q)]);
  const list = [...(g.value || []), ...(o.value || [])];
  if (!list.length && g.status === 'rejected' && o.status === 'rejected') throw new Error('offline');
  const seen = new Set();
  const out = [];
  for (const b of list) {
    const k = (b.title + '|' + b.author).toLowerCase().replace(/[^a-z0-9|]/g, '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(b);
  }
  return out.sort((a, b) => (b.cover ? 1 : 0) - (a.cover ? 1 : 0)).slice(0, 16);
}

/** Tenta achar só a capa (usado no botão "buscar outra capa"). */
export async function findCovers(title, author) {
  const res = await searchBooks(`${title} ${author || ''}`.trim());
  return [...new Set(res.map((r) => r.cover).filter(Boolean))].slice(0, 9);
}
