export const Button = (text, attrs = {}) => {
  const attrString = Object.entries(attrs)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ');
  
  return `<button ${attrString}>${text}</button>`;
};
