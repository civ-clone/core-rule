"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.After = void 0;
const Placed_1 = require("./Placed");
/** Runs straight after the rule registered under `id`, or where `fallback` puts it while there is none (`Placed`). */
class After extends Placed_1.default {
    constructor(id, fallback = 2000) {
        super('after', id, fallback);
    }
}
exports.After = After;
exports.default = After;
//# sourceMappingURL=After.js.map