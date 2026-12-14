"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ordered = exports.inSequence = exports.Order = void 0;
const Rule_1 = require("./Rule");
/**
 * How a list is ordered, as rules a rule set or a plugin adds to: each says the order some of its items go in. A list
 *  that can be ordered has a subclass of its own (core-city-build's `BuildItemOrder`), so the rules of one list are
 *  never asked about another's.
 *
 * Given the list as the rules before it left it, a rule answers with a sequence: the items it names that are in the
 *  list go together, in its order, where the first of the sequence's items in the list is (`inSequence`). Those it doesn't name stay where they
 *  are, and so does the list when no rule answers.
 */
class Order extends Rule_1.default {
}
exports.Order = Order;
/**
 * `items`, with those in `sequence` put together in the sequence's order, as a block that stands where the sequence's
 *  first item in `items` stands: after the same others it was after. However the named items were registered, the
 *  block is anchored by the sequence, not by whichever of them comes first in `items`. Others keep their order and
 *  places around the block; what `sequence` names that isn't in `items` is ignored, and so is a second mention.
 */
const inSequence = (items, sequence) => {
    const present = new Set(items), named = [...new Set(sequence)].filter((item) => present.has(item)), inNamed = new Set(named);
    if (named.length === 0) {
        return [...items];
    }
    const rest = items.filter((item) => !inNamed.has(item)), 
    // Where the block goes among the others: after those before the sequence's first item.
    at = items
        .slice(0, items.indexOf(named[0]))
        .filter((item) => !inNamed.has(item)).length;
    return [...rest.slice(0, at), ...named, ...rest.slice(at)];
};
exports.inSequence = inSequence;
/**
 * `items` in the order `OrderType`'s rules give it: each rule, in the order rules run, is given the list as those
 *  before it left it, and its sequence is applied (`inSequence`). With none, `items` as they are.
 */
const ordered = (items, OrderType, ruleRegistry) => ruleRegistry
    .get(OrderType)
    .reduce((list, rule) => { var _a; return rule.validate(list) ? (0, exports.inSequence)(list, (_a = rule.process(list)) !== null && _a !== void 0 ? _a : []) : list; }, [...items]);
exports.ordered = ordered;
exports.default = Order;
//# sourceMappingURL=Order.js.map