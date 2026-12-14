"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Before = void 0;
const Placed_1 = require("./Placed");
/** Runs straight before the rule registered under `id`, or where `fallback` puts it while there is none (`Placed`). */
class Before extends Placed_1.default {
    constructor(id, fallback = 2000) {
        super('before', id, fallback);
    }
}
exports.Before = Before;
exports.default = Before;
//# sourceMappingURL=Before.js.map