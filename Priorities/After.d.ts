import Placed from './Placed';
import Priority from '../Priority';
/** Runs straight after the rule registered under `id`, or where `fallback` puts it while there is none (`Placed`). */
export declare class After extends Placed {
  constructor(id: string, fallback?: Priority | number);
}
export default After;
