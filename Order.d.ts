import { IConstructor } from '@civ-clone/core-registry/Registry';
import Rule from './Rule';
import { IRuleRegistry } from './RuleRegistry';
/**
 * How a list is ordered, as rules a rule set or a plugin adds to: each says the order some of its items go in. A list
 *  that can be ordered has a subclass of its own (core-city-build's `BuildItemOrder`), so the rules of one list are
 *  never asked about another's.
 *
 * Given the list as the rules before it left it, a rule answers with a sequence: the items it names that are in the
 *  list go together, in its order, where the first of the sequence's items in the list is (`inSequence`). Those it doesn't name stay where they
 *  are, and so does the list when no rule answers.
 */
export declare class Order<T = unknown> extends Rule<
  [readonly T[]],
  readonly T[]
> {}
/**
 * `items`, with those in `sequence` put together in the sequence's order, as a block that stands where the sequence's
 *  first item in `items` stands: after the same others it was after. However the named items were registered, the
 *  block is anchored by the sequence, not by whichever of them comes first in `items`. Others keep their order and
 *  places around the block; what `sequence` names that isn't in `items` is ignored, and so is a second mention.
 */
export declare const inSequence: <T>(
  items: readonly T[],
  sequence: readonly T[]
) => T[];
/**
 * `items` in the order `OrderType`'s rules give it: each rule, in the order rules run, is given the list as those
 *  before it left it, and its sequence is applied (`inSequence`). With none, `items` as they are.
 */
export declare const ordered: <T>(
  items: readonly T[],
  OrderType: IConstructor<Order<T>>,
  ruleRegistry: IRuleRegistry
) => T[];
export default Order;
