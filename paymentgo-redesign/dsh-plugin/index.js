/** Host guidance for the PaymentGo workbench bundle; the panel itself is a client plugin. */

/** Stable Cordis plugin identifier. */
export const name = 'paymentgo-workbench'

/** Reserve the id so the bundle can be discovered without activating host tooling. */
export const inject = []

/** No host tools are added: chat jumps live in the client half (`./client`). */
export function apply() {}
