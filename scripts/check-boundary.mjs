import {readdirSync,readFileSync} from 'node:fs';
import {resolve,dirname,relative,join,isAbsolute,sep} from 'node:path';
const root=process.cwd();
const pkg=JSON.parse(readFileSync('package.json','utf8'));
const dependencies={...pkg.dependencies,...pkg.devDependencies};
function scan(dir){
  for(const e of readdirSync(dir,{withFileTypes:true})){
    const file=join(dir,e.name);
    if(e.isDirectory()){scan(file);continue;}
    if(!/\.(?:js|mjs|ts|tsx)$/.test(file))continue;
    const source=readFileSync(file,'utf8');
    const matches=[
      ...source.matchAll(/^\s*import\s+(?:[^"'`;]*?\s+from\s*)?(["'])([^"'\r\n]+)\1/gm),
      ...source.matchAll(/^\s*export\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s*(["'])([^"'\r\n]+)\1/gm),
      ...source.matchAll(/\bimport\s*\(\s*(["'])([^"'\r\n]+)\1/g)
    ];
    for(const m of matches){
      const spec=m[2];
      if(spec.startsWith('.')){
        const target=relative(root,resolve(dirname(file),spec));
        if(target==='..'||target.startsWith('..'+sep)||isAbsolute(target))throw new Error('Import escapes app: '+file+' -> '+spec);
      }else{
        if(spec.startsWith('node:'))throw new Error('Node runtime import in browser source: '+file);
        const dep=spec.startsWith('@')?spec.split('/').slice(0,2).join('/'):spec.split('/')[0];
        if(!dependencies[dep])throw new Error('Undeclared dependency: '+spec+' in '+file);
      }
    }
  }
}
scan('src');console.log('Application imports stay inside this app and use its own declared dependencies.');
