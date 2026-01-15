export const CostItem = (cost, isEditing = false) => {
  const date = new Date(cost.timestamp);
  const dateStr = date.toLocaleDateString();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const amountClass = cost.amount >= 0 ? 'positive' : 'negative';
  const amountDisplay = cost.amount >= 0 ? `$${cost.amount}` : `-$${Math.abs(cost.amount)}`;
  const title = cost.title || cost.description || 'Untitled';
  const datetimeValue = new Date(cost.timestamp).toISOString().slice(0, 16);
  const absAmount = Math.abs(cost.amount);
  const isIncome = cost.amount >= 0;
  
  return `
    <li>
      <div class="cost-actions">
        <button class="btn-icon" data-action="edit" data-id="${cost.id}">
          <img src="icons/edit.svg" alt="Edit" width="24" height="24">
        </button>
        <button class="btn-icon" data-action="delete" data-id="${cost.id}">
          <img src="icons/trash-can.svg" alt="Delete" width="24" height="24">
        </button>
      </div>
      <span class="cost-desc">${title}</span>
      <div class="cost-footer">
        <span class="cost-date">${dateStr} ${timeStr}</span>
        <span class="cost-amount ${amountClass}">${amountDisplay}</span>
      </div>
      ${isEditing ? `
        <form class="cost-edit-form" data-id="${cost.id}">
          <input type="text" name="title" placeholder="Title" value="${cost.title || cost.description || ''}" required>
          <input type="text" name="description" placeholder="Description" value="${cost.description && cost.title ? cost.description : ''}">
          <select name="category" required>
            <option value="">Select Category</option>
            <option value="Development" ${cost.category === 'Development' ? 'selected' : ''}>Development</option>
            <option value="Investing" ${cost.category === 'Investing' ? 'selected' : ''}>Investing</option>
            <option value="Reserving" ${cost.category === 'Reserving' ? 'selected' : ''}>Reserving</option>
            <option value="Service" ${cost.category === 'Service' ? 'selected' : ''}>Service</option>
            <option value="Utilities" ${cost.category === 'Utilities' ? 'selected' : ''}>Utilities</option>
            <option value="Charity" ${cost.category === 'Charity' ? 'selected' : ''}>Charity</option>
            <option value="Health" ${cost.category === 'Health' ? 'selected' : ''}>Health</option>
            <option value="Travel" ${cost.category === 'Travel' ? 'selected' : ''}>Travel</option>
            <option value="Food" ${cost.category === 'Food' ? 'selected' : ''}>Food</option>
            <option value="Wants" ${cost.category === 'Wants' ? 'selected' : ''}>Wants</option>
            <option value="Clothes" ${cost.category === 'Clothes' ? 'selected' : ''}>Clothes</option>
            <option value="Education" ${cost.category === 'Education' ? 'selected' : ''}>Education</option>
            <option value="Household" ${cost.category === 'Household' ? 'selected' : ''}>Household</option>
          </select>
          <input type="number" name="amount" placeholder="Amount" step="0.01" min="0" value="${absAmount}" required>
          <label class="checkbox-label">
            <input type="checkbox" name="income" ${isIncome ? 'checked' : ''}>
            <span>Income</span>
          </label>
          <input type="datetime-local" name="datetime" value="${datetimeValue}" required>
          <div class="form-actions">
            <button type="submit" class="btn-primary">Save</button>
            <button type="button" class="btn-secondary" data-action="cancel-edit">Cancel</button>
          </div>
        </form>
      ` : ''}
    </li>
  `;
};
