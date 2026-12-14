import Order, { inSequence, ordered } from '../Order';
import { After } from '../Priorities';
import Criterion from '../Criterion';
import Effect from '../Effect';
import { RuleRegistry } from '../RuleRegistry';
import { expect } from 'chai';

class LetterOrder extends Order<string> {}
class OtherOrder extends Order<string> {}

describe('Order', (): void => {
  it('should put the named items together, in its order, where its first item is', (): void => {
    expect(inSequence(['a', 'b', 'c', 'd', 'e'], ['d', 'b'])).to.deep.equal([
      'a',
      'c',
      'd',
      'b',
      'e',
    ]);
  });

  it('should anchor the block on its first item, though another it names was registered first', (): void => {
    expect(
      inSequence(
        ['leonardo', 'w', 'p', 'b', 'colossus'],
        ['colossus', 'leonardo']
      )
    ).to.deep.equal(['w', 'p', 'b', 'colossus', 'leonardo']);
  });

  it('should ignore what isn’t in the list, and second mentions', (): void => {
    expect(inSequence(['a', 'b', 'c'], ['x', 'c', 'a', 'c'])).to.deep.equal([
      'b',
      'c',
      'a',
    ]);
  });

  it('should leave the list as it is when it names none of it', (): void => {
    expect(inSequence(['a', 'b'], ['x'])).to.deep.equal(['a', 'b']);
  });

  it('should bring an item added last back into its place', (): void => {
    expect(
      inSequence(['x', 'p', 'q', 's', 'y', 'r'], ['p', 'q', 'r', 's'])
    ).to.deep.equal(['x', 'p', 'q', 'r', 's', 'y']);
  });

  it('should keep the list as it is with no rules', (): void => {
    expect(
      ordered(['c', 'a', 'b'], LetterOrder, new RuleRegistry())
    ).to.deep.equal(['c', 'a', 'b']);
  });

  it('should apply each rule to what the ones before it left, in the order rules run', (): void => {
    const registry = new RuleRegistry();

    registry.register(
      new LetterOrder(
        'pkg:later',
        new After('pkg:set'),
        new Effect((list: readonly string[]): string[] =>
          list.includes('b') ? ['c', 'b'] : []
        )
      ),
      new LetterOrder('pkg:set', new Effect((): string[] => ['a', 'b', 'c'])),
      new LetterOrder(
        new Criterion((): boolean => false),
        new Effect((): string[] => ['c', 'a'])
      ),
      new OtherOrder(new Effect((): string[] => ['b', 'a']))
    );

    expect(ordered(['c', 'b', 'a', 'd'], LetterOrder, registry)).to.deep.equal([
      'a',
      'c',
      'b',
      'd',
    ]);
  });
});
