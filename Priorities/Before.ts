import Placed from './Placed';
import Priority from '../Priority';

/** Runs straight before the rule registered under `id`, or where `fallback` puts it while there is none (`Placed`). */
export class Before extends Placed {
  constructor(id: string, fallback: Priority | number = 2000) {
    super('before', id, fallback);
  }
}

export default Before;
