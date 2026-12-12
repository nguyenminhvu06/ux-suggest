'use strict';

// All screens pass through the same primitives, including existing composed cards.
window.UI = (() => {
  const variants = new Set(['primary','secondary','danger','description','helper','caption','error','heading','label','body']);
  const controlTypes = {button:'button',a:'link',input:'input',textarea:'textarea',select:'select',option:'option'};
  const textTags = new Set(['H1','H2','H3','H4','H5','H6','P','SMALL','STRONG','B','LABEL']);
  const colors = new Set(['primary','surface','ink','muted','soft','danger','white']);
  function colorValue(value) {
    if (colors.has(value)) return `var(--ui-${value})`;
    if (/^#[\da-f]{3,8}$/i.test(value || '')) return value;
    return '';
  }
  function properties(node, props = {}) {
    if (props.text !== undefined) node.textContent = props.text;
    if (props.className) node.classList.add(...props.className.split(/\s+/).filter(Boolean));
    for (const [key, value] of Object.entries(props.attributes || {})) {
      if (/^on/i.test(key) || ['style','srcdoc'].includes(key)) continue;
      if (value !== false && value != null) node.setAttribute(key, value === true ? '' : String(value));
    }
    for (const [key, token] of [['background','--control-bg'],['color','--control-color'],['borderColor','--control-border']]) {
      const value = colorValue(props[key]);
      if (value) node.style.setProperty(token, value);
    }
    if (variants.has(props.variant)) node.dataset.variant = props.variant;
    return node;
  }
  function create(type, props = {}) {
    const template = document.createElement('template');
    template.innerHTML = Components.renderRaw(`${type === 'text' ? 'typography' : 'controls'}/${type}`, {});
    let node = template.content.firstElementChild;
    if (type === 'text') {
      const allowed = new Set(['span','p','small','strong','b','label','h1','h2','h3','h4','h5','h6']);
      const tag = allowed.has(props.tag) ? props.tag : 'span';
      const text = document.createElement(tag);
      text.className = node.className;
      node = text;
    }
    node.dataset.ui = type;
    return properties(node, props);
  }
  function compose(html) {
    const fragment = document.createElement('template');
    fragment.innerHTML = html;
    // Descendants first: replacing a parent keeps the already composed children.
    const nodes = Array.from(fragment.content.querySelectorAll('button,a,input,textarea,select,option,h1,h2,h3,h4,h5,h6,p,small,strong,b,label')).reverse();
    for (const original of nodes) {
      if (original.dataset.ui) continue;
      const type = controlTypes[original.localName] || (textTags.has(original.tagName) ? 'text' : null);
      if (!type) continue;
      const kind = type === 'button' && original.classList.contains('icon-btn') ? 'icon-button' : type;
      const node = create(kind, {tag:original.localName});
      for (const attr of original.attributes) node.setAttribute(attr.name, attr.value);
      node.classList.add(type === 'text' ? 'ui-text' : `ui-${kind}`);
      if (type === 'button' && !original.hasAttribute('type')) node.type = 'button';
      if (original.matches('button[data-action="go"]')) {
        const link = create('link');
        for (const attr of node.attributes) if (attr.name !== 'type') link.setAttribute(attr.name,attr.value);
        const route = window.pageRoutesForUI?.[original.dataset.page];
        link.href = route ? new URL(`page/${route}.html`,document.baseURI).href : '#';
        if(route&&original.dataset.stockFilter){const url=new URL(link.href);url.searchParams.set('stock',original.dataset.stockFilter);link.href=url.href;}
        link.classList.add('ui-link');
        link.dataset.ui = 'link';
        link.append(...original.childNodes);
        original.replaceWith(link);
        continue;
      }
      if (['input','textarea','select'].includes(type) && !node.hasAttribute('aria-label') && !original.labels?.length) {
        const label = original.getAttribute('placeholder') || original.name;
        if (label) node.setAttribute('aria-label',label);
      }
      node.dataset.ui = kind;
      node.append(...original.childNodes);
      original.replaceWith(node);
    }
    return fragment.innerHTML;
  }
  const render = (type, props) => create(type, props).outerHTML;
  return Object.freeze({create,render,compose});
})();
