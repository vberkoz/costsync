export const Input = (type, id, placeholder, required = false) => {
  return `<input 
    type="${type}" 
    id="${id}" 
    placeholder="${placeholder}" 
    ${required ? 'required' : ''}
  >`;
};
