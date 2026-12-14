"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPlaced = exports.Placed = void 0;
const Priority_1 = require("../Priority");
/**
 * A rule's place as its priority: straight before or after the rule registered under `id`, whichever of that type
 *  they are, wherever that one's own priority puts it. `RuleRegistry` resolves it when it orders the rules, so the rule
 *  it names can be registered before or after this one.
 *
 * While no rule is registered under `id`, in a game whose rule set hasn't it, the rule runs where `fallback` puts it,
 *  as a rule of that priority would (`Normal` unless it says).
 */
class Placed extends Priority_1.default {
    constructor(side, id, fallback = 2000) {
        super(typeof fallback === 'number' ? fallback : fallback.value());
        this._placement = { id, side };
    }
    placement() {
        return { ...this._placement };
    }
}
exports.Placed = Placed;
/** Whether `priority` places its rule against another: known by its shape, so one from another copy is read too. */
const isPlaced = (priority) => typeof (priority === null || priority === void 0 ? void 0 : priority.placement) === 'function';
exports.isPlaced = isPlaced;
exports.default = Placed;
//# sourceMappingURL=Placed.js.map