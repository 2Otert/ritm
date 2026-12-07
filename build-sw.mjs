// После сборки включаем в кэш все файлы, в том числе ресурсы с хешами Vite.
import {copyFileSync, readdirSync, writeFileSync} from 'node:fs'
copyFileSync('LICENSE', 'dist/LICENSE.txt')
copyFileSync('NOTICE.md', 'dist/NOTICE.md')
const files = readdirSync('dist',{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile() && !f.parentPath.endsWith('media') && f.name!=='sw.js')
  .map(f=>'./'+[f.parentPath.slice(5),f.name].filter(Boolean).join('/').replaceAll('\\','/'))
writeFileSync('dist/sw.js', `
const prefix = 'ritm-' + self.registration.scope
const media = 'gym-v1-'+self.registration.scope
const version = prefix + '-${Date.now()}'
self.oninstall = e => e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting()))
self.onactivate = e => e.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith(prefix+'-') && key!==version) await caches.delete(key)
  }
  await clients.claim()
})())
self.onfetch = e => {
  if(e.request.url.startsWith(self.registration.scope+'media/')){
    e.respondWith((async()=>{
      const c=await caches.open(media)
      const cached=await c.match(e.request)
      if(cached)return cached
      const res=await fetch(e.request)
      if(res.ok)try{await c.put(e.request,res.clone())}catch{}
      return res
    })())
    return
  }
  if(e.request.method==='GET') e.respondWith(caches.open(version).then(async c=>
    (await c.match(e.request.mode==='navigate'?'./index.html':e.request)) || fetch(e.request)))
}
`)
