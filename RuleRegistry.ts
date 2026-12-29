import {
  EntityRegistry,
  IEntityRegistry,
} from '@civ-clone/core-registry/EntityRegistry';
import { IConstructor } from '@civ-clone/core-registry/Registry';
import { Rule, switchCount } from './Rule';
import { Side, isPlaced } from './Priorities/Placed';

type RuleArgs<T extends Rule> = T extends Rule<infer C, any> ? C : never;
type RuleReturn<T extends Rule> = T extends Rule<any[], infer R> ? R : never;

export class UnknownRuleError extends Error {}
export class DuplicateRuleIdError extends Error {}

export interface IRuleRegistry<
  T extends Rule = Rule,
  P extends any[] = any[],
  R = any
> extends IEntityRegistry<T> {
  after(id: string, ...rules: T[]): void;
  before(id: string, ...rules: T[]): void;
  disableById(id: string): void;
  enableById(id: string): void;
  get<RuleType extends T = T>(ruleType: IConstructor<RuleType>): RuleType[];
  getById(id: string): T | null;
  invalidateCache(rule: T | IConstructor<T>): void;
  process<RuleType extends T = T>(
    ruleType: IConstructor<RuleType>,
    ...args: RuleArgs<RuleType>
  ): RuleReturn<RuleType>[];
  replace(id: string, ...rules: T[]): void;
}

interface RuleCacheMap extends Map<IConstructor<Rule>, Rule[]> {
  get<T extends Rule>(ruleType: IConstructor<T>): T[];
  set<T extends Rule>(ruleType: IConstructor<T>, rules: T[]): this;
}

export class RuleRegistry
  extends EntityRegistry<Rule>
  implements IRuleRegistry
{
  private _cache: RuleCacheMap = new Map();
  private _enabled: RuleCacheMap = new Map();
  private _enabledAt: Map<IConstructor<Rule>, number> = new Map();
  private _byId: Map<string, Rule> = new Map();
  private _constraints: Map<Rule, { side: Side; id: string }> = new Map();
  private _listeners: ((rule: Rule) => void)[] = [];

  constructor() {
    super(Rule);
  }

  entries(): Rule[] {
    const sorted = super
      .entries()
      .sort(
        (a: Rule, b: Rule): number =>
          a.priority().value() - b.priority().value()
      );

    // The common path, and 1,055 rules deep: no relative constraints means
    // nothing to reposition, and `entries()` stays exactly as cheap as before.
    if (this._constraints.size === 0) {
      return sorted;
    }

    return this._ordered(sorted);
  }

  /**
   * Apply `before`/`after` constraints on top of the priority sort.
   *
   * Repositioning rather than arithmetic on priority numbers, deliberately.
   * Giving a rule `target.priority() - 1` looks simpler and is wrong twice
   * over: priorities are shared (`Normal` is 2000 for almost everything, so
   * "one less" collides with whatever else sits there), and it silently breaks
   * when the target's own priority later changes. Position is what `before`
   * means, so position is what gets set.
   *
   * A constraint comes from `before`/`after`, or from the rule's own priority
   * (`Before`, `After`). Its target counts only if it is registered and of
   * the rule's own class: one of another class is treated as missing, so a
   * misdirected id can't move a rule, and `get` never depends on another
   * type's rules. With no target, the rule stays where its own priority puts
   * it, as it would with no constraint, and so does a rule in a cycle (a after
   * b, b after a). A target that is present is in place, wherever that is (at
   * its own priority, if its own target is missing or it is in a cycle), so a
   * rule can name one that is itself placed or unplaced: chains resolve,
   * whatever order they were registered in. A disabled target still anchors.
   *
   * `Array.prototype.sort` is stable, so rules with equal priority keep
   * registration order and this only moves what asked to be moved.
   */
  private _ordered(sorted: Rule[]): Rule[] {
    const present = new Set<Rule>(sorted),
      targetOf = (rule: Rule): Rule | null => {
        const constraint = this._constraints.get(rule);

        if (constraint === undefined) {
          return null;
        }

        const target = this._byId.get(constraint.id);

        return target !== undefined &&
          target !== rule &&
          target.constructor === rule.constructor &&
          present.has(target)
          ? target
          : null;
      },
      // Whether a rule is placed against its target: the target is present, and following targets from the rule
      //  doesn't come back to it. A target that is itself unplaced is in place at its own priority.
      placed = new Map<Rule, boolean>(),
      isPlaced = (rule: Rule): boolean => {
        if (targetOf(rule) === null) {
          return false;
        }

        const seen = new Set<Rule>();

        for (
          let current: Rule | null = targetOf(rule);
          current !== null && !seen.has(current);
          current = targetOf(current)
        ) {
          if (current === rule) {
            return false;
          }

          seen.add(current);
        }

        return true;
      };

    sorted.forEach((rule: Rule): void => {
      if (this._constraints.has(rule)) {
        placed.set(rule, isPlaced(rule));
      }
    });

    const result = sorted.filter((rule: Rule): boolean => !placed.get(rule));

    // Grouped by target and side, then each group spliced in as a unit.
    //
    // Inserting one at a time does not work and the test for it says why:
    // two rules both `after('pkg:a')` each splice at `index + 1`, so the
    // second lands *before* the first and they come out reversed. Grouping
    // makes the order within a group explicit — priority order, since they
    // are peers and something has to decide — instead of a consequence of
    // which way the loop happens to run.
    const groups = new Map<Rule, { after: Rule[]; before: Rule[] }>();

    sorted
      .filter((rule: Rule): boolean => placed.get(rule) === true)
      .forEach((rule: Rule): void => {
        const target = targetOf(rule)!,
          group = groups.get(target) ?? { after: [], before: [] };

        group[this._constraints.get(rule)!.side].push(rule);
        groups.set(target, group);
      });

    // A group goes in once its target is in, so a chain goes in from its root:
    //  each pass places those whose target is already placed.
    while (groups.size > 0) {
      const ready = [...groups.keys()].filter((target: Rule): boolean =>
        result.includes(target)
      );

      // Can't happen, as a placed rule's chain of targets ends at an unplaced rule, which is in place: a guard against
      //  looping forever.
      if (ready.length === 0) {
        break;
      }

      ready.forEach((target: Rule): void => {
        const { after, before } = groups.get(target)!;

        groups.delete(target);
        result.splice(result.indexOf(target), 0, ...before);
        result.splice(result.indexOf(target) + 1, 0, ...after);
      });
    }

    return result;
  }

  /** The rule registered under `id`, or `null`. */
  getById(id: string): Rule | null {
    return this._byId.get(id) ?? null;
  }

  /**
   * Every one of these throws on an unknown id rather than doing nothing.
   *
   * That is the whole reason to prefer them over reaching for a priority
   * number: a plugin that means to replace `civ1-city:city/grow` and mistypes
   * it should fail at load, not run a game in which its override silently
   * never applied. An unknown id is far more likely to be a typo or a version
   * mismatch than an intentional no-op.
   */
  private _require(id: string): Rule {
    const rule = this._byId.get(id);

    if (!rule) {
      throw new UnknownRuleError(
        `No rule is registered as '${id}'. Either it is misspelled, or the ` +
          'package that declares it is not loaded, or its id changed.'
      );
    }

    return rule;
  }

  /** Swap the named rule for others. The replacements need not be named. */
  replace(id: string, ...rules: Rule[]): void {
    this.unregister(this._require(id));
    this.register(...rules);
  }

  // Neither empties the cache: it holds every rule of a type whether on or off, and `get` notices what has been
  //  switched for itself.
  disableById(id: string): void {
    this._require(id).disable();
  }

  enableById(id: string): void {
    this._require(id).enable();
  }

  /** Register `rules` so they run immediately before the named one. */
  before(id: string, ...rules: Rule[]): void {
    this._require(id);
    rules.forEach((rule) =>
      this._constraints.set(rule, { side: 'before', id })
    );
    this.register(...rules);
  }

  /** Register `rules` so they run immediately after the named one. */
  after(id: string, ...rules: Rule[]): void {
    this._require(id);
    rules.forEach((rule) => this._constraints.set(rule, { side: 'after', id }));
    this.register(...rules);
  }

  /**
   * The enabled rules of a type, in the order they run.
   *
   * The cache behind it holds every rule of the type, switched on or not. It
   * used to hold only those enabled when it was built, so a rule switched
   * back on with `rule.enable()` — which no registry hears — stayed out until
   * something else emptied the cache (civ-clone/web-renderer#158).
   *
   * The answer is kept too, and looked at again only when some rule, anywhere,
   * has been switched since (`switchCount`): one look at each rule of the type,
   * and nothing allocated unless one of them was. With every rule on, the
   * answer is the cache itself.
   */
  get<RuleType extends Rule>(ruleType: IConstructor<RuleType>): RuleType[] {
    const rules = this._ofType(ruleType),
      kept = this._enabled.get(ruleType) ?? rules,
      switches = switchCount();

    if (this._enabledAt.get(ruleType) === switches) {
      return kept;
    }

    this._enabledAt.set(ruleType, switches);

    let at = 0,
      current = true;

    for (let index = 0; index < rules.length; index++) {
      if (!rules[index].enabled()) {
        continue;
      }

      if (kept[at++] !== rules[index]) {
        current = false;

        break;
      }
    }

    if (current && at === kept.length) {
      return kept;
    }

    const enabled = rules.filter((rule: RuleType): boolean => rule.enabled());

    // All of them on again: the cache itself is the answer, as it was before any was switched.
    if (enabled.length === rules.length) {
      this._enabled.delete(ruleType);

      return rules;
    }

    this._enabled.set(ruleType, enabled);

    return enabled;
  }

  private _ofType<RuleType extends Rule>(
    ruleType: IConstructor<RuleType>
  ): RuleType[] {
    const cached = this._cache.get(ruleType);

    if (cached) {
      return cached;
    }

    const rules = this.filter(
      (rule: Rule): boolean => rule instanceof ruleType
    ) as RuleType[];

    this._cache.set(ruleType, rules);

    return rules;
  }

  invalidateCache(rule: Rule | IConstructor<Rule>): void {
    const ruleType =
        rule instanceof Rule
          ? (rule.constructor as IConstructor<Rule>)
          : (rule as IConstructor<Rule>),
      instance = rule instanceof Rule ? rule : ruleType.prototype;

    // _ofType matches subclasses too, so a registration can change every
    // cached ancestor's answer. Keep unrelated types' caches intact.
    for (const cachedType of this._cache.keys()) {
      if (cachedType === ruleType || instance instanceof cachedType) {
        this._cache.delete(cachedType);
        this._enabled.delete(cachedType);
        this._enabledAt.delete(cachedType);
      }
    }
  }

  /**
   * Plain loops rather than `filter().map()`.
   *
   * This is the hottest loop in the engine: a 30-turn headless game makes
   * 143,148 `process(MovementCost, …)` calls, each walking 148 rules, and
   * 98.5% of every rule validation in a run happens right here. `filter` and
   * `map` each allocate a closure per call on top of their arrays, for no
   * reason other than how the line reads.
   *
   * Every rule is still validated *before* any rule is processed, which is
   * what `filter().map()` did and is not an incidental detail: a rule's effect
   * can change what a later rule's criteria look at, so interleaving the two
   * passes would be a behavioural change and not an optimisation.
   *
   * It walks every rule of the type and not only the enabled ones: `validate`
   * answers `false` for a rule that is off, so none is processed, and the
   * loop does not pay for `get`'s look at each rule first. So whether a rule
   * is on is read when it is that rule's turn to be validated: one switched by
   * an earlier rule's criterion in the same call is validated as it then is.
   */
  process<RuleType extends Rule>(
    ruleType: IConstructor<RuleType>,
    ...args: RuleArgs<RuleType>
  ): RuleReturn<RuleType>[] {
    const rules = this._ofType(ruleType),
      matched: RuleType[] = [];

    for (let index = 0; index < rules.length; index++) {
      if (rules[index].validate(...args)) {
        matched.push(rules[index]);
      }
    }

    const results: RuleReturn<RuleType>[] = new Array(matched.length);

    for (let index = 0; index < matched.length; index++) {
      results[index] = matched[index].process(...args);
    }

    return results;
  }

  register(...rules: Rule[]) {
    rules.forEach((rule: Rule): void => {
      const id = rule.id();

      if (id === null) {
        return;
      }

      const existing = this._byId.get(id);

      if (existing && existing !== rule) {
        // Two rules under one id makes `replace` and `disable` ambiguous, and
        // the loser would be unaddressable. Same reasoning as `ClassRegistry`:
        // refusing at registration turns a silent mis-resolution into a
        // startup error.
        throw new DuplicateRuleIdError(
          `Two rules claim the id '${id}'. Ids address a single rule, so one ` +
            'of them could never be replaced or disabled.'
        );
      }

      this._byId.set(id, rule);
    });

    // A rule placed by its priority (`Before`, `After`): `before`/`after` have already set theirs, which wins.
    rules.forEach((rule: Rule): void => {
      const priority = rule.priority();

      if (!this._constraints.has(rule) && isPlaced(priority)) {
        this._constraints.set(rule, priority.placement());
      }
    });

    super.register(...rules);

    rules.forEach((rule: Rule): void => this.invalidateCache(rule));

    if (this._listeners.length === 0) {
      return;
    }

    // Every listener hears of every rule, whatever another listener does: the rules are in by now, so one that
    //  throws must not leave the rest untold. The first error is thrown once all have been.
    const errors: unknown[] = [];

    rules.forEach((rule: Rule): void =>
      [...this._listeners].forEach((listener) => {
        try {
          listener(rule);
        } catch (error) {
          errors.push(error);
        }
      })
    );

    if (errors.length > 0) {
      throw errors[0];
    }
  }

  /**
   * Told of each rule as it is registered, after it is in. Returns how to stop
   * listening.
   *
   * For `RuleSetRegistry`, which has to switch off a rule that a set says
   * starts off whenever that rule arrives: packages load in name order, so a
   * set is often registered before the rules it names.
   */
  onRegister(listener: (rule: Rule) => void): () => void {
    this._listeners.push(listener);

    return (): void => {
      this._listeners = this._listeners.filter((other) => other !== listener);
    };
  }

  unregister(...rules: Rule[]): void {
    rules.forEach((rule: Rule): void => {
      const id = rule.id();

      if (id !== null && this._byId.get(id) === rule) {
        this._byId.delete(id);
      }

      this._constraints.delete(rule);
    });

    super.unregister(...rules);

    rules.forEach((rule: Rule): void => this.invalidateCache(rule));
  }
}

export const instance: RuleRegistry = new RuleRegistry();

export default RuleRegistry;
