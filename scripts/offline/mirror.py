"""Populate a trusted local manifest from a private Astrarium server."""
import argparse,hashlib,http.client,json,os,time,threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

def entries(root):
    manifest=json.loads((root/'manifest.json').read_bytes())
    for group in ('core','heritage','gaia','terrain'):
        spec=manifest['groups'][group]
        data=(root/spec['index']).read_bytes()
        if hashlib.sha256(data).hexdigest()!=spec['sha256']:raise ValueError(group)
        for line in data.splitlines():
            name,size,digest=json.loads(line)
            if name.startswith('/') or '..' in name.split('/'):raise ValueError(name)
            yield name,size,digest

def fetch(source,name,target,size,digest):
    target.parent.mkdir(exist_ok=True,parents=True)
    temp=target.with_name('.'+target.name+'.download')
    for attempt in range(3):
        try:
            offset=temp.stat().st_size if temp.exists() else 0
            if offset>=size:offset=0
            conn=http.client.HTTPConnection(source,timeout=40)
            try:
                conn.request('GET','/'+quote(name),headers={'Range':f'bytes={offset}-'} if offset else {})
                r=conn.getresponse()
                if r.status!= (206 if offset else 200) or int(r.getheader('Content-Length'))!=size-offset:raise IOError((name,r.status))
                with temp.open('ab' if offset else 'wb') as out:
                    while chunk:=r.read(262144):out.write(chunk)
            finally:conn.close()
            if temp.stat().st_size!=size:raise IOError(name)
            with temp.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=digest:
                    temp.unlink()
                    raise ValueError(name)
            temp.replace(target)
            return
        except Exception:
            if attempt==2:raise
            time.sleep(3)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=Path)
    parser.add_argument('source')
    args=parser.parse_args()
    root=args.root.resolve(strict=True)
    done=root/'.mirror-complete'
    stamp=hashlib.sha256((root/'manifest.json').read_bytes()).hexdigest()
    if done.exists() and done.read_text()==stamp:exit(0)
    def copy(entry):
        name,size,digest=entry
        dest=root/name
        if dest.is_file() and dest.stat().st_size==size:
            with dest.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()==digest:return size
        fetch(args.source,name,dest,size,digest)
        return size
    items=list(entries(root))
    items.sort(key=lambda e:(e[0].startswith('data/'),e[1]>100000000))
    total=0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i,n in enumerate(pool.map(copy,items,buffersize=48),1):
            total+=n
            if i%500==0 or n>100000000:print(i,total,flush=True)
    done.write_text(stamp)
    print('Verified',len(items),total,flush=True)
