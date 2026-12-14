import Priority from '../Priority';
export type Side = 'after' | 'before';
/** Where a rule asks to run: straight before or after the rule registered under `id`. */
export interface IPlacement {
  id: string;
  side: Side;
}
/** A priority that also places its rule against another, by id (`Before`, `After`). */
export interface IPlacedPriority {
  placement(): IPlacement;
  value(): number;
}
/**
 * A rule's place as its priority: straight before or after the rule registered under `id`, whichever of that type
 *  they are, wherever that one's own priority puts it. `RuleRegistry` resolves it when it orders the rules, so the rule
 *  it names can be registered before or after this one.
 *
 * While no rule is registered under `id`, in a game whose rule set hasn't it, the rule runs where `fallback` puts it,
 *  as a rule of that priority would (`Normal` unless it says).
 */
export declare class Placed extends Priority implements IPlacedPriority {
  private _placement;
  constructor(side: Side, id: string, fallback?: Priority | number);
  placement(): IPlacement;
}
/** Whether `priority` places its rule against another: known by its shape, so one from another copy is read too. */
export declare const isPlaced: (
  priority: unknown
) => priority is IPlacedPriority;
export default Placed;
