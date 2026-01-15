export const Button = (text, variant = 'primary', attrs = {}) => {
  const attrString = Object.entries(attrs)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ');
  
  return `<button class="btn-${variant}" ${attrString}>${text}</button>`;
};
