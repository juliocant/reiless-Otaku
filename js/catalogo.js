(() => {
  const clean = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function decorate(card) {
    const action = card.querySelector('.mini-btn');
    if (!action) return;
    const name = card.querySelector('h3').textContent;
    const add = action.classList.contains('agregar-carrito');
    action.textContent = add ? '+ Agregar' : 'Ver opciones →';
    const target = action.closest('a') || action;
    target.setAttribute('aria-label', (add ? 'Agregar ' : 'Ver opciones de ') + name);
    if (!add && target === action) card.classList.add('linked-card');
  }
  document.querySelectorAll('.product-card').forEach(decorate);

  const panel = document.querySelector('#filtros .filter-panel');
  const shop = !!panel && location.pathname.endsWith('/tienda.html');
  const grids = [...document.querySelectorAll('main .product-grid[data-catalogo]')];
  if (!shop && !grids.length) return;
  if (!shop && (location.pathname === '/' || location.pathname === '/index.html')) return;

  const block = document.createElement('div');
  block.className = 'browse container';
  block.innerHTML = `
    <form class="browse-controls" role="search">
      <label>Buscar productos<input type="search" name="query" placeholder="Personaje, anime o producto" autocomplete="off"></label>
      <label>Precio máximo<input type="number" name="limit" min="0" step="any" inputmode="decimal" placeholder="C$ Sin límite"></label>
      <label>Ordenar por<select name="sort"><option value="">Recomendados</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option><option value="name">Nombre A–Z</option></select></label>
      <div class="choices"></div>
      <div class="browse-status"><output aria-live="polite">Cargando productos…</output><button type="reset">Limpiar filtros</button></div>
    </form>
    <p class="load-warning" hidden></p>
    <div class="product-grid matches"></div>
    <button class="btn btn-secondary more-items" hidden>Mostrar más</button>`;
  const form = block.querySelector('form');
  const {query,limit,sort} = form.elements;
  const output = form.querySelector('output');
  const list = block.querySelector('.matches');
  const more = block.querySelector('.more-items');
  const choices = form.querySelector('.choices');
  let category = '', count = 10, ready = false;
  const items = [];
  const grouped = grids.some(grid => grid.hasAttribute('data-series'));
  const fullGallery = !!document.querySelector('.series-page');
  // Cada carpeta nueva de camisetas crea una fila en el orden de sus tarjetas.
  const seriesNames = {
    'TLOZ Coleccion': 'The Legend of Zelda',
    'JJK coleccion': 'Jujutsu Kaisen'
  };
  function themeOf(card) {
    const path = card.querySelector('a')?.getAttribute('href') || '';
    const folder = decodeURIComponent(path.split('/')[2] || 'Otros diseños');
    return card.dataset.tema || seriesNames[folder] || folder;
  }
  function displaySeries(results) {
    const groups = new Map(items.map(({type})=>[type,[]]));
    for (const {card,type} of results) {
      groups.get(type).push(card);
    }
    list.className = 'series-list';
    list.replaceChildren();
    choices.replaceChildren();
    choices.hidden = [...groups.values()].filter(cards=>cards.length).length < 2;
    for (const [theme,cards] of groups) {
      if (!cards.length) continue;
      const row = document.createElement('div');
      row.className = 'series-row';
      row.id = theme === 'Jujutsu Kaisen' ? 'jjk' : clean(theme).replace(/[^a-z0-9]+/g,'-');
      const jump = document.createElement('a');
      jump.href = '#' + row.id;
      jump.textContent = theme;
      choices.append(jump);
      row.innerHTML = `<div class="series-heading"><h2></h2><span></span>
        <div class="series-arrows"><button type="button" aria-label="Anteriores">‹</button><button type="button" aria-label="Siguientes">›</button></div></div>
        <div class="series-track" role="region" tabindex="0"></div>`;
      row.querySelector('h2').textContent = theme;
      row.querySelector('span').textContent = cards.length + (cards.length === 1 ? ' diseño' : ' diseños');
      const track = row.querySelector('.series-track');
      track.setAttribute('aria-label',theme);
      track.append(...cards);
      const arrows = row.querySelector('.series-arrows');
      if (row.id === 'jjk') {
        const link = document.createElement('a');
        link.href = '/camisetas/JJK%20coleccion/index.html';
        link.textContent = 'Ver todos →';
        arrows.before(link);
      }
      const [prev,next] = arrows.children;
      function sync() {
        const end = track.scrollWidth - track.clientWidth;
        arrows.hidden = end < 2;
        prev.disabled = track.scrollLeft < 2;
        next.disabled = track.scrollLeft >= end - 2;
      }
      const move = dir => track.scrollBy({left:dir*(track.clientWidth+16),behavior:'smooth'});
      prev.onclick = () => move(-1);
      next.onclick = () => move(1);
      track.onscroll = sync;
      list.append(row);
      sync();
      if (window.ResizeObserver) new ResizeObserver(sync).observe(track);
    }
  }
  function add(card, type) {
    const name = card.querySelector('h3')?.textContent || '';
    const price = Number(card.querySelector('.price')?.textContent.replace(/[^0-9.]/g,''));
    const series = card.querySelector('a[href*="JJK"]') ? 'jujutsu kaisen' : '';
    const text = clean([name,type,series,card.querySelector('img')?.alt,card.querySelector('p')?.textContent,decodeURI(card.querySelector('a')?.pathname || '')].join(' '));
    items.push({card,type,types:[type],name,price,text});
  }
  function render() {
    if (!ready) return;
    if (shop) {
      const filtering = Boolean(category || query.value.trim() || limit.value);
      document.querySelectorAll('#categorias,#mas-vendido').forEach(section => { section.hidden = filtering; });
    }
    const words = clean(query.value).split(/\s+/);
    const results = items.filter(i => (!category || i.types.includes(category)) &&
      (!limit.value || i.price <= Number(limit.value)) && words.every(word => i.text.includes(word)));
    if (sort.value === 'name') results.sort((a,b)=>a.name.localeCompare(b.name,'es'));
    if (sort.value === 'asc' || sort.value === 'desc') results.sort((a,b)=>(a.price-b.price)*(sort.value==='asc'?1:-1));
    if (shop && !category && !sort.value && !query.value && !limit.value) {
      const groups = new Map();
      results.forEach(i=>{i.rank=groups.get(i.type)||0; groups.set(i.type,i.rank+1);});
      results.sort((a,b)=>a.rank-b.rank);
    }
    const shown = fullGallery ? results : results.slice(0,count);
    if (grouped) displaySeries(shown);
    else list.replaceChildren(...shown.map(i=>i.card));
    more.hidden = shown.length >= results.length;
    output.textContent = results.length ? `${shown.length} de ${results.length} productos` : 'Sin resultados. Prueba otro nombre o aumenta el precio máximo.';
    if (fullGallery && results.length) output.textContent = results.length + (results.length === 1 ? ' diseño' : ' diseños');
    choices.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.value === category)));
  }
  function refresh() { count = 10; render(); }
  form.onsubmit = e => e.preventDefault();
  form.oninput = refresh;
  form.onreset = () => { category = ''; setTimeout(refresh); };
  more.onclick = () => { count += 10; render(); list.children[count-10]?.querySelector('a,button')?.focus({preventScroll:true}); };

  async function load() {
    if (shop) {
      const links = [...panel.querySelectorAll('.filter-chip')].slice(1);
      const sources = links.map(a=>[a.textContent,a.href]);
      document.querySelectorAll('a[href$="#categorias"],a[href$="#mas-vendido"]').forEach(link => {
        link.addEventListener('click', () => {
          form.reset();
          refresh();
        });
      });
      panel.replaceWith(block);
      block.classList.remove('container');
      block.insertAdjacentHTML('afterbegin','<h2>Explora el catálogo</h2>');
      for (const type of ['',...links.map(a=>a.textContent)]) {
        const button = document.createElement('button');
        button.type='button';
        button.value=type;
        button.textContent=type || 'Todo';
        button.onclick=()=>{category=type;refresh();};
        choices.append(button);
      }
      const seen = new Map();
      const pages = await Promise.allSettled(sources.map(async ([type,url])=>{
        const res = await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(12000)});
        if (!res.ok) throw Error(type);
        const template = document.createElement('template');
        template.innerHTML = await res.text();
        return [...template.content.querySelectorAll('.product-grid[data-catalogo] > .product-card')].filter(c=>
          (c.querySelector('.agregar-carrito') || c.querySelector('a[data-ficha],a[href*="/camisetas/"]')));
      }));
      pages.forEach((page,index)=>{
        if (page.status === 'rejected' || !page.value.length) {
          const warning = block.querySelector('.load-warning');
          warning.hidden=false;
          warning.textContent='No se cargó todo el catálogo. Puedes abrir cada categoría más abajo.';
          return;
        }
        for (const card of page.value) {
          const image = card.querySelector('img')?.getAttribute('src') || '';
          const key = image.startsWith('/img/Figuras/') ? image + card.querySelector('.price').textContent :
            card.querySelector('.agregar-carrito')?.dataset.producto || card.querySelector('a')?.getAttribute('href');
          if (seen.has(key)) {
            const item = seen.get(key);
            item.types.push(sources[index][0]);
            item.text += ' ' + clean(sources[index][0]);
            continue;
          }
          document.adoptNode(card);
          decorate(card);
          add(card,sources[index][0]);
          seen.set(key,items.at(-1));
        }
      });
    } else {
      const cards = grids.flatMap(g=>[...g.querySelectorAll('.product-card')]);
      if (cards.length < 3) return;
      block.id='catalog-search';
      grids[0].before(block);
      const name = document.querySelector('main h1')?.textContent;
      if (name) query.placeholder = 'Buscar en ' + name.toLowerCase();
      block.classList.remove('container');
      choices.hidden=true;
      cards.forEach(c=>add(c,grouped ? themeOf(c) : ''));
      grids.forEach((grid,i)=>{
        grid.hidden=true;
        if (i && grid.closest('section') !== grids[0].closest('section')) grid.closest('section').hidden=true;
      });
      const search=document.querySelector('header a[href$="#filtros"]');
      if(search) search.href='#catalog-search';
    }
    ready=true;
    render();
    if (grouped && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
    if (!shop && location.hash === '#catalog-search') block.scrollIntoView({behavior:'instant'});
    if (location.hash === '#filtros' && shop) document.getElementById('filtros').scrollIntoView({behavior:'instant'});
  }
  load();
})();
