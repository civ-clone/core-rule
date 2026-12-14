import Placed from './Placed';
import Priority from '../Priority';

/** Runs straight after the rule registered under `id`, or where `fallback` puts it while there is none (`Placed`). */
export class After extends Placed {
  constructor(id: string, fallback: Priority | number = 2000) {
    super('after', id, fallback);
  }
}

export default After;
