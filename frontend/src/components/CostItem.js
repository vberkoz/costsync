export const CostItem = (cost, isEditing = false, categories = []) => {
  const date = new Date(cost.timestamp);
  const dateStr = date.toLocaleDateString();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const amountClass = cost.amount >= 0 ? 'positive' : 'negative';
  const amountDisplay = cost.amount >= 0 ? `${cost.amount}` : `-${Math.abs(cost.amount)}`;
  const title = cost.title || cost.description || 'Untitled';
  const timeValue = date.toTimeString().slice(0, 5);
  const absAmount = Math.abs(cost.amount);
  const isIncome = cost.amount >= 0;
  
  const categoryOptions = categories.map(cat => 
    `<button type="button" class="custom-select-option" data-value="${cat}">${cat}</button>`
  ).join('');
  
  return `
    <li>
      <div class="cost-actions">
        <button class="btn-circular" data-action="edit" data-id="${cost.id}">
          <img src="icons/edit.svg" alt="Edit" width="24" height="24">
        </button>
        <button class="btn-circular" data-action="delete" data-id="${cost.id}">
          <img src="icons/trash-can.svg" alt="Delete" width="24" height="24">
        </button>
      </div>
      <span class="cost-category">${cost.category}</span>
      <span class="cost-desc">${title}</span>
      ${cost.description ? `<span class="cost-subdesc">${cost.description}</span>` : ''}
      <div class="cost-footer">
        <span class="cost-date">${dateStr} ${timeStr}</span>
        <span class="cost-amount ${amountClass}">${amountDisplay}</span>
      </div>
    </li>
    ${isEditing ? `
      <form class="cost-edit-form" data-id="${cost.id}">
        <input type="text" name="title" placeholder="Title" value="${cost.title || cost.description || ''}" required>
        <input type="text" name="description" placeholder="Description" value="${cost.description && cost.title ? cost.description : ''}">
        <div class="custom-select">
          <input type="text" class="category-edit-input" name="category" data-edit-id="${cost.id}" placeholder="Search or create category" value="${cost.category || ''}" autocomplete="off" required>
          <div class="custom-select-dropdown" data-edit-id="${cost.id}">
            ${categoryOptions}
          </div>
        </div>
        <input type="number" name="amount" placeholder="Amount" step="0.01" min="0" value="${absAmount}" required>
        <label class="checkbox-label">
          <input type="checkbox" name="income" ${isIncome ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          <span>Income</span>
        </label>
        <input type="time" name="time" value="${timeValue}" required>
        <div class="form-actions">
          <button type="submit" class="btn-primary">Save</button>
          <button type="button" class="btn-secondary" data-action="cancel-edit">Cancel</button>
        </div>
      </form>
    ` : ''}
  `;
};
