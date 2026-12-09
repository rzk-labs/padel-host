const R = require('./reclub.js'); const assert = require('assert');
assert.strictEqual(R.extractCode('https://reclub.co/m/97PNVE'), '97PNVE');
assert.strictEqual(R.extractCode('lihat https://reclub.co/id/m/9zfa4p?x=1 ya'), '9ZFA4P');
assert.strictEqual(R.extractCode('https://evil.com/m/ABCDEF'), null);

// pembuat payload format Nuxt (devalue): indeks 0 meta, 1 ShallowReactive->2, 2 {meet:..}, dst; setiap nilai disimpan di slot sendiri
function nuxt(data) {
  const arr = [{ data: 1 }, ['ShallowReactive', 2], null];
  function add(x) { const i = arr.length; arr.push(null);
    if (Array.isArray(x)) arr[i] = x.map(add);
    else if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) o[k] = add(x[k]); arr[i] = o; }
    else arr[i] = x;
    return i; }
  const o = {}; for (const k of Object.keys(data)) o[k] = add(data[k]); arr[2] = o;
  return arr;
}
const data = { meet: ['Reactive', null], usersMap: null };
// meet dibungkus Reactive seperti payload asli
const meetObj = { name: 'Padel Jumat', participants: [{status:1,referenceId:1},{status:1,referenceId:2},{status:-2,referenceId:3},{status:1,referenceId:2},{status:-1,referenceId:4}] };
const arr = nuxt({ meet: meetObj, usersMap: {'1':{name:'Ayu'},'2':{name:'Bimo'},'3':{name:'<b>Cici</b>'},'4':{name:'Dodi'}} });
// referenceId & usersMap key: key "1" cocok dengan referenceId 1 (angka → string key JS)
const o = R.parse(JSON.stringify(arr));
assert.deepStrictEqual(o.names, ['Ayu','Bimo']); assert.strictEqual(o.skipped, 2); assert.strictEqual(o.title, 'Padel Jumat'); assert.strictEqual(o.source, 'reclub');

const t = R.parse('1. Ayu\n2) Bimo, Cici\n- ayu\n\n<script>x</script>');
assert.strictEqual(t.source, 'daftar'); assert.strictEqual(t.names.slice(0,3).join(), 'Ayu,Bimo,Cici'); assert.strictEqual(t.names.length, 4); assert(!t.names.join('').includes('<'));
assert.deepStrictEqual(R.parse('').names, []);
assert.throws(() => R.parse('x'.repeat(3e6 + 1)));
// pembungkus ala r.jina.ai
const wrapped=['Title: ','','URL Source: https://reclub.co/m/X/_payload.json','','Markdown Content:',JSON.stringify(arr)].join(String.fromCharCode(10));
assert.deepStrictEqual(R.parse(wrapped).names,['Ayu','Bimo']);
console.log('Reclub: semua tes lolos');
