import { flowIndex } from "./board.mjs";

/** One local selection over an authorized snapshot. Remember the last requirement per service. */
export function workSelection(board, initial = {}) {
  const services = flowIndex(board);
  const requirements = new Map(board.items.map((item) => [item.id, item]));
  const remembered = new Map();
  const rows = (id) => (id ? services.get(id).requirements : board.items);
  let serviceId = services.has(initial.serviceId) ? initial.serviceId : "";
  let current;
  function selectService(id, preferred) {
    if (id !== "" && !services.has(id)) return false;
    const choices = rows(id);
    const find = (key) => choices.find((r) => r.id === key);
    current = find(preferred) || find(remembered.get(id)) || find(current?.id) || choices[0];
    serviceId = id;
    if (current) remembered.set(id, current.id);
    return true;
  }
  function selectRequirement(id) {
    const row = requirements.get(id);
    if (!row) return false;
    if (serviceId && !row.serviceIds.includes(serviceId)) serviceId = row.serviceIds[0] || "";
    current = row;
    remembered.set(serviceId, id);
    return true;
  }
  selectService(serviceId, initial.requirementId);
  return {
    services,
    selectService,
    selectRequirement,
    get service() {
      return services.get(serviceId);
    },
    get item() {
      return current;
    },
    get choices() {
      return rows(serviceId);
    },
    get ids() {
      return { serviceId, requirementId: current?.id || "" };
    },
  };
}
