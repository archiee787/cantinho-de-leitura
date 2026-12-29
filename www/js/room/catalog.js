// =====================================================================
//  CATÁLOGO DA LOJA DA SALA 3D  (fácil de editar!)
//
//  Para trocar um móvel por outro modelo pronto:
//   1. coloque o arquivo .glb em  www/models/  (ex.: www/models/poltrona.glb)
//   2. preencha  model: 'models/poltrona.glb'  no item abaixo
//   3. ajuste  size  (altura em metros que o modelo deve ter na sala)
//      e, se precisar, rotY (girar o modelo, em graus) e yOffset.
//  Se o arquivo não carregar, o app volta para o modelo simples (builder).
//
//  Campos:
//   id       identificador único (não mude depois de publicado)
//   name     nome na loja
//   price    preço em moedas (item melhor = mais caro)
//   tier     'simples' | 'charmoso' | 'especial' | 'luxo' (só visual)
//   mount    'floor' (chão) | 'wall' (parede) | 'top' (vai no chão ou em cima de móveis)
//   builder  nome do modelo simples em models.js
//   model    caminho do .glb (opcional)
//   size     altura desejada em metros (usado só com .glb). Sem size, o modelo entra
//            no tamanho em que foi feito (é o caso dos móveis do app, feitos no Blender)
//   lamp     luz que o item acende à noite: altura (y), força e alcance
//   light    true se o item acende à noite
//   wallY    altura padrão na parede (só itens de parede)
// =====================================================================

export const CATALOG = [
  { id: 'xicara',        name: 'Xícara de chá',             price: 30,   tier: 'simples',  mount: 'top',   builder: 'xicara',        emoji: '☕', model: 'models/xicara.glb' },
  { id: 'pilha-livros',  name: 'Pilha de livros',           price: 50,   tier: 'simples',  mount: 'top',   builder: 'pilhaLivros',   emoji: '📚', model: 'models/pilha-livros.glb' },
  { id: 'vaso-planta',   name: 'Vaso com planta',           price: 70,   tier: 'simples',  mount: 'top',   builder: 'vasoPlanta',    emoji: '🪴', model: 'models/vaso-planta.glb' },
  { id: 'cesto-la',      name: 'Cesto de novelos',          price: 90,   tier: 'simples',  mount: 'floor', builder: 'cestoLa',       emoji: '🧶', model: 'models/cesto-la.glb' },
  { id: 'tapete-redondo', name: 'Tapete redondo rosé',      price: 120,  tier: 'simples',  mount: 'floor', builder: 'tapeteRedondo', emoji: '⭕', flat: true, model: 'models/tapete-redondo.glb' },
  { id: 'cadeira',       name: 'Cadeira de madeira',        price: 150,  tier: 'simples',  mount: 'floor', builder: 'cadeira',       emoji: '🪑', model: 'models/cadeira.glb' },
  { id: 'mesinha',       name: 'Mesinha redonda',           price: 180,  tier: 'charmoso', mount: 'floor', builder: 'mesinha',       emoji: '🍵', model: 'models/mesinha.glb' },
  { id: 'abajur',        name: 'Abajur de mesa',            price: 220,  tier: 'charmoso', mount: 'top',   builder: 'abajur',        emoji: '💡', light: true, model: 'models/abajur.glb', lamp: { y: 0.42, intensity: 2.2, distance: 4 } },
  { id: 'quadro-flores', name: 'Quadro de rosas',           price: 250,  tier: 'charmoso', mount: 'wall',  builder: 'quadroFlores',  emoji: '🖼️', wallY: 1.6, model: 'models/quadro-flores.glb' },
  { id: 'relogio',       name: 'Relógio de parede',         price: 300,  tier: 'charmoso', mount: 'wall',  builder: 'relogio',       emoji: '🕰️', wallY: 1.9, model: 'models/relogio.glb' },
  { id: 'tapete-persa',  name: 'Tapete persa',              price: 350,  tier: 'charmoso', mount: 'floor', builder: 'tapetePersa',   emoji: '🟥', flat: true, model: 'models/tapete-persa.glb' },
  { id: 'prateleira',    name: 'Prateleira com livros',     price: 380,  tier: 'charmoso', mount: 'wall',  builder: 'prateleira',    emoji: '📖', wallY: 1.5, model: 'models/prateleira.glb' },
  { id: 'cortinas',      name: 'Cortinas de veludo',        price: 450,  tier: 'especial', mount: 'wall',  builder: 'cortinas',      emoji: '🎭', wallY: 1.75, model: 'models/cortinas.glb' },
  { id: 'luminaria',     name: 'Luminária de chão',         price: 500,  tier: 'especial', mount: 'floor', builder: 'luminariaChao', emoji: '🏮', light: true, model: 'models/luminaria.glb', lamp: { y: 1.5, intensity: 3.5, distance: 6 } },
  { id: 'poltrona',      name: 'Poltrona de leitura',       price: 650,  tier: 'especial', mount: 'floor', builder: 'poltrona',      emoji: '🛋️', model: 'models/poltrona.glb' },
  { id: 'gato',          name: 'Gatinho dorminhoco',        price: 800,  tier: 'especial', mount: 'top',   builder: 'gato',          emoji: '🐈', model: 'models/gato.glb' },
  { id: 'estante',       name: 'Estante de livros',         price: 950,  tier: 'especial', mount: 'floor', builder: 'estante',       emoji: '🗄️', model: 'models/estante.glb' },
  { id: 'vitrola',       name: 'Vitrola antiga',            price: 1200, tier: 'luxo',     mount: 'floor', builder: 'vitrola',       emoji: '🎶', model: 'models/vitrola.glb' },
  { id: 'sofa',          name: 'Sofá Chesterfield',         price: 1600, tier: 'luxo',     mount: 'floor', builder: 'sofa',          emoji: '🛋️', model: 'models/sofa.glb' },
  { id: 'lareira',       name: 'Lareira',                   price: 2200, tier: 'luxo',     mount: 'floor', builder: 'lareira',       emoji: '🔥', light: true, model: 'models/lareira.glb', lamp: { y: 0.4, z: 0.45, intensity: 4, distance: 6, color: 0xff9a50 } },
  { id: 'piano',         name: 'Piano de parede',           price: 3000, tier: 'luxo',     mount: 'floor', builder: 'piano',         emoji: '🎹', model: 'models/piano.glb' },
];

export const TIERS = {
  simples:  { label: 'Simples',  color: '#56704f' },
  charmoso: { label: 'Charmoso', color: '#a8566c' },
  especial: { label: 'Especial', color: '#8a642a' },
  luxo:     { label: 'Luxo',     color: '#6f5a94' },
};

export const WALL_COLORS = [
  { id: '#f3dcdc', name: 'Rosa pálido' },
  { id: '#e3dbec', name: 'Lavanda' },
  { id: '#dce5ea', name: 'Azul névoa' },
  { id: '#e0e7d8', name: 'Verde sálvia' },
  { id: '#f8e6d8', name: 'Pêssego' },
  { id: '#faf3ec', name: 'Linho' },
  { id: '#e9d6bd', name: 'Pergaminho' },
  { id: '#ecc9c3', name: 'Rosa antigo' },
  { id: '#cfd8c0', name: 'Sálvia' },
  { id: '#d8c3a5', name: 'Café com leite' },
  { id: '#b9a4a8', name: 'Lavanda velha' },
  { id: '#7a3b45', name: 'Vinho' },
];

export const itemById = (id) => CATALOG.find((i) => i.id === id);
