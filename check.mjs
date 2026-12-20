import {readFileSync, existsSync} from 'node:fs'
import {resolve, dirname, relative} from 'node:path'
import {strict as assert} from 'node:assert'
const root=resolve(process.argv[2]||'.')
const seen=new Set()
function check(path){
  if(seen.has(path)) return
  seen.add(path)
  assert.ok(!relative(root,path).startsWith('..')&&existsSync(path),path)
  const source=readFileSync(path,'utf8')
  if(path.endsWith('.html')){
    for(const match of source.matchAll(/(?:href|src)="([^"]+)"/g)){
      const url=match[1]
      if(url.startsWith('#')||/^(https:|mailto:|data:)/.test(url)) continue
      check(resolve(dirname(path),url.split('#')[0]))
    }
  }else if(/\.m?js$/.test(path)){
    for(const match of source.matchAll(/from\s*['"](\.\/[^'"]+)['"]/g))check(resolve(dirname(path),match[1]))
  }
}
check(resolve(root,'index.html'))
const home=readFileSync(resolve(root,'index.html'),'utf8')
const apps=new Set([...home.matchAll(/href="apps\/([\w-]+)\/index.html"/g)].map(match=>match[1]))
assert.equal(apps.size,9)
for(const app of apps)assert.ok(home.includes('https://github.com/maielmeligyy/'+app+'"'))
for(const label of ['boiling','idle','vigorous_sizzle','gentle_sizzle']){
  const audio=readFileSync(resolve(root,'apps/pan-whisperer/demo',label+'.wav'))
  assert.equal(audio.toString('ascii',0,4),'RIFF')
}
console.log('Verified',apps.size,'projects and',seen.size,'linked files')
