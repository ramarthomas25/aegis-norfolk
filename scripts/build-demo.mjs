import {readFileSync,writeFileSync} from 'node:fs';
const strip=txt=>txt.replace(/^import [^\n]*\n/gm,'').replace(/^export /gm,'');
const core=['web/model.js','web/optimizer.js'].map(p=>strip(readFileSync(p,'utf8'))).join('\n');
const template=readFileSync('demo/index.template.html','utf8');
if(!template.includes('/*__AEGIS_CORE__*/'))throw Error('Missing demo insertion marker');
writeFileSync('docs/index.html',template.replace('/*__AEGIS_CORE__*/',()=>core));
console.log('Built portable single-file demo: docs/index.html');
