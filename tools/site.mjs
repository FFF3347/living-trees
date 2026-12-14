// Stage just the browser application. Keep Git, captures, local packages,
// worker reports, development tools and credentials outside the site.
import {copyFileSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const out='dist/site/living-forest';
for(const dir of ['','lib','forest','forest/assets','lights','valley','evidence']){
  mkdirSync(join(out,dir),{recursive:true});
  for(const file of readdirSync(dir||'.',{withFileTypes:true})){
    if(!file.isFile())continue;
    const name=file.name;
    if(dir==='evidence'?name!=='drift-maple.jpg':
      !/\.(js|html|css|jpg|dat)$/.test(name)&&!['FOREST.md','README.md','GROWTH.md','LICENSE','CLOUD-LAB-LICENSE.txt'].includes(name))continue;
    if(!dir&&['README.md','FOREST.md','GROWTH.md','film.js','study-film.js','contact-film.js','variations.js','preview.jpg'].includes(name))continue;
    const path=join(dir,name);
    if(!dir&&name.endsWith('.html')){
      const content=readFileSync(path,'utf8').replace('href="./README.md"','href="https://github.com/lovisdotio/living-trees"')
        .replace('href="./FOREST.md"','href="https://github.com/lovisdotio/living-trees/blob/main/FOREST.md"');
      writeFileSync(join(out,path==='index.html'?'studio.html':path),content);
    }else copyFileSync(path,join(out,path));
  }
}
// The shared link opens with one lightweight starting scene. Retain the
// existing forest.html and original studio as independent entry points.
const page=readFileSync(join(out,'forest.html'),'utf8').replace('<body>','<body data-flight="growth">');
writeFileSync(join(out,'index.html'),page);
console.log(out);
