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
export class Order<T = unknown> extends Rule<[readonly T[]], readonly T[]> {}

/**
 * `items`, with those in `sequence` put together in the sequence's order, as a block that stands where the sequence's
 *  first item in `items` stands: after the same others it was after. However the named items were registered, the
 *  block is anchored by the sequence, not by whichever of them comes first in `items`. Others keep their order and
 *  places around the block; what `sequence` names that isn't in `items` is ignored, and so is a second mention.
 */
export const inSequence = <T>(
  items: readonly T[],
  sequence: readonly T[]
): T[] => {
  const present = new Set<T>(items),
    named = [...new Set<T>(sequence)].filter((item: T): boolean =>
      present.has(item)
    ),
    inNamed = new Set<T>(named);

  if (named.length === 0) {
    return [...items];
  }

  const rest = items.filter((item: T): boolean => !inNamed.has(item)),
    // Where the block goes among the others: after those before the sequence's first item.
    at = items
      .slice(0, items.indexOf(named[0]))
      .filter((item: T): boolean => !inNamed.has(item)).length;

  return [...rest.slice(0, at), ...named, ...rest.slice(at)];
};

/**
 * `items` in the order `OrderType`'s rules give it: each rule, in the order rules run, is given the list as those
 *  before it left it, and its sequence is applied (`inSequence`). With none, `items` as they are.
 */
export const ordered = <T>(
  items: readonly T[],
  OrderType: IConstructor<Order<T>>,
  ruleRegistry: IRuleRegistry
): T[] =>
  ruleRegistry
    .get(OrderType)
    .reduce(
      (list: T[], rule: Order<T>): T[] =>
        rule.validate(list) ? inSequence(list, rule.process(list) ?? []) : list,
      [...items]
    );

export default Order;
