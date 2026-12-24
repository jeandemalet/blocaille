import { qr } from '../web/js/core/qr.js';
console.log(JSON.stringify(process.argv.slice(2).map(s => qr(s))));
