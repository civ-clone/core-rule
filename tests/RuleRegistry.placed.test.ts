import { After, Before, High, Low } from '../Priorities';
import Effect from '../Effect';
import Priority from '../Priority';
import Rule from '../Rule';
import { RuleRegistry } from '../RuleRegistry';
import { expect } from 'chai';

class Example extends Rule<[], string> {}

const named = (id: string, value: string, priority?: Priority): Example =>
  priority
    ? new Example(id, priority, new Effect((): string => value))
    : new Example(id, new Effect((): string => value));

const placed = (value: string, priority: Priority): Example =>
  new Example(priority, new Effect((): string => value));

describe('Before and After priorities', (): void => {
  it('should run a rule straight before the one it names', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:a', 'a'),
      named('pkg:b', 'b'),
      placed('between', new Before('pkg:b'))
    );

    expect(registry.process(Example)).to.deep.equal(['a', 'between', 'b']);
  });

  it('should run a rule straight after the one it names', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      placed('between', new After('pkg:a')),
      named('pkg:a', 'a'),
      named('pkg:b', 'b')
    );

    expect(registry.process(Example)).to.deep.equal(['a', 'between', 'b']);
  });

  it('should find a rule registered after it, whenever that is', (): void => {
    const registry = new RuleRegistry();

    registry.register(named('pkg:a', 'a'), placed('x', new Before('pkg:c')));

    expect(registry.process(Example)).to.deep.equal(['a', 'x']);

    registry.register(named('pkg:b', 'b'), named('pkg:c', 'c'));

    expect(registry.process(Example)).to.deep.equal(['a', 'b', 'x', 'c']);
  });

  it('should run where its fallback puts it while the rule it names is missing', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:high', 'high', new High()),
      named('pkg:low', 'low', new Low()),
      placed('normal', new Before('pkg:missing')),
      placed('low too', new After('pkg:missing', new Low())),
      named('pkg:normal', 'normal again')
    );

    expect(registry.process(Example)).to.deep.equal([
      'high',
      'normal',
      'normal again',
      'low',
      'low too',
    ]);
  });

  it('should take its fallback priority as its value', (): void => {
    expect(new Before('pkg:a').value()).to.equal(2000);
    expect(new After('pkg:a', new High()).value()).to.equal(1000);
    expect(new After('pkg:a', 42).value()).to.equal(42);
  });

  it('should go back to its fallback when the rule it names is unregistered', (): void => {
    const registry = new RuleRegistry(),
      target = named('pkg:target', 'target', new High());

    registry.register(
      target,
      named('pkg:a', 'a'),
      placed('follower', new After('pkg:target', new Low()))
    );

    expect(registry.process(Example)).to.deep.equal([
      'target',
      'follower',
      'a',
    ]);

    registry.unregister(target);

    expect(registry.process(Example)).to.deep.equal(['a', 'follower']);
  });

  it('should resolve chains, in any order of registration', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:third', 'third', new After('pkg:second')),
      named('pkg:z', 'z'),
      named('pkg:second', 'second', new After('pkg:first')),
      named('pkg:first', 'first', new Before('pkg:z')),
      named('pkg:a', 'a')
    );

    expect(registry.process(Example)).to.deep.equal([
      'first',
      'second',
      'third',
      'z',
      'a',
    ]);
  });

  it('should leave rules in a cycle where their fallbacks put them', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:a', 'a', new After('pkg:b', new Low())),
      named('pkg:b', 'b', new After('pkg:a', new High())),
      named('pkg:c', 'c')
    );

    expect(registry.process(Example)).to.deep.equal(['b', 'c', 'a']);
  });

  it('should order rules placed against one rule by their fallbacks, then registration', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:a', 'a'),
      placed('second', new After('pkg:a')),
      placed('first', new After('pkg:a', new High())),
      placed('third', new After('pkg:a')),
      placed('before', new Before('pkg:a', new Low()))
    );

    expect(registry.process(Example)).to.deep.equal([
      'before',
      'a',
      'first',
      'second',
      'third',
    ]);
  });

  it('should let `before`/`after` override a placed priority', (): void => {
    const registry = new RuleRegistry();

    registry.register(named('pkg:a', 'a'), named('pkg:b', 'b'));
    registry.before('pkg:a', placed('x', new After('pkg:b')));

    expect(registry.process(Example)).to.deep.equal(['x', 'a', 'b']);
  });

  it('should leave a rule that names itself where its fallback puts it', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:a', 'a'),
      named('pkg:self', 'self', new Before('pkg:self', new Low())),
      named('pkg:b', 'b')
    );

    expect(registry.process(Example)).to.deep.equal(['a', 'b', 'self']);
  });

  it('should read one from another copy of the package, by its shape', (): void => {
    const registry = new RuleRegistry(),
      foreign = {
        value: (): number => 2000,
        placement: () => ({ id: 'pkg:b', side: 'before' as const }),
      };

    registry.register(
      named('pkg:a', 'a'),
      named('pkg:b', 'b'),
      placed('between', foreign as unknown as Priority)
    );

    expect(registry.process(Example)).to.deep.equal(['a', 'between', 'b']);
  });
  it('should place a rule against one whose own target is missing, where that one stands', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:b', 'b', new After('missing', new Low())),
      placed('a', new After('pkg:b')),
      named('pkg:n', 'n')
    );

    expect(registry.process(Example)).to.deep.equal(['n', 'b', 'a']);
  });

  it('should place a rule against a member of a cycle, where that member stands', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      named('pkg:x', 'x', new After('pkg:y', new Low())),
      named('pkg:y', 'y', new After('pkg:x', new High())),
      placed('before-x', new Before('pkg:x')),
      placed('after-y', new After('pkg:y')),
      named('pkg:n', 'n')
    );

    expect(registry.process(Example)).to.deep.equal([
      'y',
      'after-y',
      'n',
      'before-x',
      'x',
    ]);
  });

  it('should treat a rule of another class as missing, whenever it is registered', (): void => {
    class Other extends Rule<[], string> {}

    const registry = new RuleRegistry(),
      expected = ['a', 'b', 'x'];

    registry.register(
      named('pkg:a', 'a'),
      named('pkg:b', 'b'),
      placed('x', new Before('pkg:other', new Low()))
    );

    expect(registry.process(Example)).to.deep.equal(expected);

    registry.register(
      new Other('pkg:other', new High(), new Effect((): string => 'other'))
    );

    expect(registry.process(Example)).to.deep.equal(expected);

    const fresh = new RuleRegistry();

    fresh.register(
      new Other('pkg:other', new High(), new Effect((): string => 'other')),
      named('pkg:a', 'a'),
      named('pkg:b', 'b'),
      placed('x', new Before('pkg:other', new Low()))
    );

    expect(fresh.process(Example)).to.deep.equal(expected);
  });
});
