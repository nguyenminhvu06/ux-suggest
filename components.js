'use strict';

// Templates are fetched once. Re-renders only fill cached HTML fragments.
window.Components = (() => {
  const templates = new Map();
  const files = [...window.COMPONENT_FILES, 'app-shell', ...['button','icon-button','link','input','textarea','select','option'].map(name=>`controls/${name}`), 'typography/text'];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[ch]));
  async function load() {
    await Promise.all(files.map(async name => {
      const response = await fetch(new URL(`components/${name}.html`, document.baseURI));
      if (!response.ok) throw new Error(`Không tải được components/${name}.html (${response.status})`);
      templates.set(name, await response.text());
    }));
  }
  function render(name, values = {}) {
    if (!templates.has(name)) throw new Error(`Component chưa được nạp: ${name}`);
    // Triple braces insert already-rendered child components; double braces escape text.
    // One pass prevents user input containing braces from becoming a template itself.
    return templates.get(name).replace(/\{\{\{\s*([\w]+)\s*\}\}\}|\{\{\s*([\w]+)\s*\}\}/g,
      (_, rawKey, textKey) => rawKey ? String(values[rawKey] ?? '') : escape(values[textKey]));
  }
  const renderRaw = render;
  const renderComposed = (name, values) => name.startsWith('icons/') ? renderRaw(name, values) : window.UI.compose(renderRaw(name, values));
  return Object.freeze({load, render:renderComposed, renderRaw});
})();
