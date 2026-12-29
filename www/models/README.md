# Modelos 3D da sala

Os 21 móveis do app foram modelados no Blender e já estão aqui, um `.glb` por item (cerca de 3 MB no total).
Eles são compactados com meshopt; quem lê é `www/vendor/meshopt/meshopt_decoder.js`.
Como já estão no tamanho certo, não usam `size` no catálogo.

Ao trocar ou incluir um arquivo, acrescente o nome na lista `SHELL` do `www/sw.js` e suba a `VERSION`,
para ele funcionar sem internet.

## Usar outro modelo

Coloque aqui arquivos **.glb** (glTF binário) e ligue cada um no catálogo em
`www/js/room/catalog.js`, preenchendo `model` e `size`:

```js
{ id: 'poltrona', name: 'Poltrona de leitura', price: 650, ..., builder: 'poltrona',
  model: 'models/poltrona.glb', size: 1.0 },   // size = altura em metros na sala
```

Dicas:
- Prefira modelos "low poly" com menos de ~2 MB cada (o app roda no celular).
- Se o modelo aparecer de costas, use `rotY: 180`. Se afundar no chão, ajuste `yOffset`.
- Itens de parede (`mount: 'wall'`) ficam com as costas encostadas na parede automaticamente.
- Se o arquivo não carregar, o app usa o modelo simples (`builder`) sem quebrar.
- Para itens novos: copie uma linha do catálogo, troque `id`, `name`, `price`, `emoji` e aponte o `model`
  (o `builder` pode ser qualquer um parecido, ele só aparece se o .glb falhar).
- Boas fontes de modelos gratuitos: Poly Pizza, Sketchfab (filtre por "Downloadable" e licença CC), Kenney.
