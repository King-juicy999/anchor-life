// Local inventory system with item catalog

const ITEM_CATALOG = {
  student_id: {
    id: 'student_id',
    name: 'Student ID',
    stacks: false
  },
  notebook: {
    id: 'notebook',
    name: 'Notebook',
    stacks: true
  },
  water_bottle: {
    id: 'water_bottle',
    name: 'Water Bottle',
    stacks: true
  },
  phone: {
    id: 'phone',
    name: 'Phone',
    stacks: false
  }
};

const createInventory = () => {
  const items = new Map();
  const listeners = [];

  const getItem = (id) => ITEM_CATALOG[id] || null;

  const getDisplayName = (id) => {
    const item = getItem(id);
    return item ? item.name : id;
  };

  const canStack = (id) => {
    const item = getItem(id);
    return item ? item.stacks : false;
  };

  const add = (id, count) => {
    const delta = count || 1;
    const current = items.get(id) || 0;
    const newCount = canStack(id) ? current + delta : delta;
    items.set(id, newCount);
    notify();
    return newCount;
  };

  const remove = (id, count) => {
    const delta = count || 1;
    const current = items.get(id) || 0;
    const newCount = Math.max(0, current - delta);

    if (newCount === 0) {
      items.delete(id);
    } else {
      items.set(id, newCount);
    }

    notify();
    return newCount;
  };

  const count = (id) => {
    return items.get(id) || 0;
  };

  const list = () => {
    const result = [];
    for (const [id, qty] of items) {
      result.push({ id, name: getDisplayName(id), quantity: qty });
    }
    return result;
  };

  const has = (id) => {
    return items.has(id) && items.get(id) > 0;
  };

  const clear = () => {
    items.clear();
    notify();
  };

  const notify = () => {
    const snapshot = list();
    listeners.forEach(fn => fn(snapshot));
  };

  const onChange = (handler) => {
    listeners.push(handler);
    return () => {
      const idx = listeners.indexOf(handler);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  };

  const getCatalog = () => {
    return Object.values(ITEM_CATALOG);
  };

  return {
    add,
    remove,
    count,
    list,
    has,
    clear,
    onChange,
    getCatalog,
    getDisplayName,
    canStack
  };
};

const pickUpItem = (inventory, item, actorId) => {
  const id = item.id;
  const quantity = item.quantity || 1;

  const added = inventory.add(id, quantity);

  return {
    type: 'item_pickup',
    actorId,
    targetId: id,
    action: 'pickup',
    data: {
      name: item.name || id,
      quantity: added
    },
    time: Date.now()
  };
};

export { createInventory, ITEM_CATALOG, pickUpItem };