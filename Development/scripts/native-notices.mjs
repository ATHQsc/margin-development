import {execFileSync} from "node:child_process";
import {readFile,readdir,mkdir,writeFile} from "node:fs/promises";
import path from "node:path";

// Use Cargo's resolved graph so an updated lockfile also updates the notices.
const graph=JSON.parse(execFileSync("cargo",["metadata","--manifest-path","src-tauri/Cargo.toml","--locked","--format-version","1","--filter-platform","x86_64-pc-windows-msvc"],{encoding:"utf8",maxBuffer:24*1024*1024}));
const notices=[];
for(const pkg of graph.packages.filter(p=>p.source).sort((a,b)=>a.id.localeCompare(b.id))){
  const dir=path.dirname(pkg.manifest_path);
  const files=(await readdir(dir,{withFileTypes:true})).filter(f=>f.isFile()&&/^(license|licence|copying|notice|copyright)([-_.].*)?$/i.test(f.name)).map(f=>f.name);
  if(pkg.license_file&&!files.includes(pkg.license_file))files.push(pkg.license_file);
  notices.push([pkg.name+" "+pkg.version,pkg.license||"",pkg.repository||"",...await Promise.all(files.map(f=>readFile(path.resolve(dir,f),"utf8")))].join("\n"));
}
await mkdir("src-tauri/notices",{recursive:true});
await writeFile("src-tauri/notices/native.txt",notices.join("\n\n"));
await writeFile("src-tauri/notices/web.txt",await readFile("public/runtime/THIRD-PARTY.txt"));
