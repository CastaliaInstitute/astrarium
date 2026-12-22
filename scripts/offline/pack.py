"""Build a standalone Astrarium content directory on a Mac or USB volume."""
from pathlib import Path
import argparse, ctypes, hashlib, json, os, shutil, sys, time, tempfile, re

ROOT=Path(__file__).resolve().parents[2]
BUILD=ROOT/'player/projectorlauncher/build'
def snapshot(src, dest):
    # clonefile creates a private copy-on-write snapshot on the same APFS volume.
    if sys.platform=='darwin' and src.stat().st_dev==dest.parent.stat().st_dev:
        if clonefile(os.fsencode(src),os.fsencode(dest),0)==0:
            return
        raise OSError(ctypes.get_errno(), 'Cannot clone '+str(src))
    shutil.copyfile(src,dest)

if sys.platform=='darwin':
    clonefile=ctypes.CDLL(None,use_errno=True).clonefile
    clonefile.argtypes=(ctypes.c_char_p,ctypes.c_char_p,ctypes.c_int)

def files(directory,extensions):
    for path,dirs,names in os.walk(directory):
        dirs[:]=sorted(n for n in dirs if not n.startswith('.') and n!='node_modules')
        for name in sorted(names):
            src=Path(path)/name
            if name.startswith('.') or src.is_symlink() or src.suffix not in extensions:continue
            yield src,src.relative_to(directory)

def archive(pack):
    data=ROOT/'data'
    for group,extensions in [('terrain',{'.gz','.json'}),('heritage',{'.glb','.sog'}),('gaia',{'.csv'})]:
        write_group(pack,group,((src,Path('data')/group/key) for src,key in files(data/group,extensions)
                     if group!='heritage' or len(key.parts)==1))

def write_group(pack,group,items):
    count=size=0
    index=pack/'indexes'
    index.mkdir(parents=True,exist_ok=True)
    target=index/(group+'.jsonl')
    with target.with_suffix('.tmp').open('x') as out:
        last=None
        for src,key in items:
            dest=pack/key
            if dest.parent!=last:
                dest.parent.mkdir(exist_ok=True,parents=True)
                last=dest.parent
            if src:snapshot(src,dest)
            length=dest.stat().st_size
            with dest.open('rb') as f:
                sha=hashlib.file_digest(f,'sha256').hexdigest()
            out.write(json.dumps([str(key),length,sha],separators=(',',':'))+'\n')
            count+=1
            size+=length
            if count%50000==0:print(group,count,size,flush=True)
    target.with_suffix('.tmp').replace(target)
    print(group,count,size,flush=True)

WEB=set('.gz .js .glb .mid .jpg .jpeg .png .m4a .webp .json .html .i16 .css .md .mjs .ogg .txt .tif .mp4 .bin .wav .svg .hdr .zip .oga .webmanifest .vtt .frag .gltf .dat .f32 .mp3 .u16 .m3u8 .vert .wasm .flac .pcm .dem .structure .sog .csv'.split())
def core(pack):
    pwa=ROOT/'parent-pwa'
    episode=BUILD/'episodeAssets/lula'
    sites=BUILD/'heritageAssets/scene/unesco'
    required=[sites/'route.bin',sites/'route.json',episode/'score.json',episode/'cues',pwa/'saucer-world.html']
    for f in required:
        if not f.exists():raise FileNotFoundError(f)
    items={key:src for src,key in files(pwa,WEB)}
    for bank in ('bank-aa','bank-ab'):
        key=Path('vendor/gm-1')/bank
        items[key]=pwa/key
    apk=next((BUILD/'outputs/apk/projector/localOptimized').glob('*.apk'))
    items[Path('Astrarium.apk')]=apk
    # No relay service runs on the static origin. Use the built-in local bus.
    for name in ('saucer-crew.js','saucer-projection.js'):
        key=Path(name)
        text=re.sub(r'const onboard = .*?;', 'const onboard = false;',items[key].read_text())
        (pack/key).write_text(text)
        items[key]=None
    # Use the existing live director and recordings, never the Android-only activity.
    for src,key in files(episode,WEB):
        if str(key) not in ('native.html','saucer-terrain.js'):
            items[key]=src
    for src,key in files(sites,WEB):items[Path('unesco')/key]=src
    for src,key in files(Path(__file__).parent/'web',WEB):items[key]=src
    catalog=ROOT/'artifacts/destination-music.csv'
    if catalog.exists():items[Path('music.csv')]=catalog
    for name in ('index.html','heritage/atlas.js','saucer-world.html','live-director.js'):
        key=Path(name)
        if name=='index.html':items[Path('astrarium.html')]=pwa/'index.html'
        if name=='heritage/atlas.js':
            s=items.pop(key).read_text().replace("fetch('./nautilus/inspect/models.json')","fetch('./local-models.json')")
            s=s.replace("if (canInspect(site)) {","""if (location) detail.append(link('Open Reality View',
              '../saucer-world.html?camera=reality&dimension=reality&fromLat='+site.location[0]+'&fromLon='+site.location[1]));
              if (canInspect(site)) {""").replace("actions.append(link('Fly by and inspect in 3D', './nautilus/inspect/?site=' + encodeURIComponent(site.id)));","""for(const m of site.models)if(inspectionModels.has(m.filename)){
              const a=link('Download '+m.filename,'/data/heritage/'+encodeURIComponent(m.filename))
              a.download=m.filename;actions.append(a,document.createElement('br'))
            }""").replace('Interactive flyby and inspection','Local 3D files')
        elif name=='saucer-world.html':
            s=items.pop(key).read_text().replace('</head>',"""<script>window.RealityEpisodes={playLula(){location.href='/saucer-world.html?camera=reality&episode=lula'}}</script></head>""")
        elif name=='live-director.js':
            s=items.pop(key).read_text().replace('"/saucer-terrain.js"','"/lula-terrain.js"')
            items[Path('lula-terrain.js')]=episode/'saucer-terrain.js'
        else:continue
        dst=pack/key
        dst.parent.mkdir(parents=True,exist_ok=True)
        dst.write_text(s)
        items[key]=None
    models={x.name:x.stat().st_size for x in (ROOT/'data/heritage').glob('*.glb') if not x.is_symlink() and not x.name.startswith('.')}
    missing=[i['filename'] for site in json.loads((pwa/'heritage/catalog.json').read_text()) for i in site['models'] if i['filename'] not in models]
    for file,value in [('heritage/local-models.json',models),('missing-models.json',missing)]:
        (pack/file).write_text(json.dumps(value))
        items[Path(file)]=None
    write_group(pack,'core',((src,key) for key,src in sorted(items.items())))

def manifest(pack):
    summary={}
    for file in sorted((pack/'indexes').glob('*.jsonl')):
        count=size=0
        with file.open('rb') as f:
            for line in f:
                _,length,_=json.loads(line)
                count+=1;size+=length
            f.seek(0)
            summary[file.stem]=dict(files=count,bytes=size,index='indexes/'+file.name,sha256=hashlib.file_digest(f,'sha256').hexdigest())
    result=dict(format=1,built=int(time.time()),groups=summary,files=sum(x['files'] for x in summary.values()),bytes=sum(x['bytes'] for x in summary.values()),unavailable='missing-models.json')
    temp=pack/'manifest.tmp'
    temp.write_text(json.dumps(result,indent=2))
    temp.replace(pack/'manifest.json')
    print(result['files'],result['bytes'])

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('pack',type=Path)
    parser.add_argument('--verify',action='store_true')
    parser.add_argument('--update-core',action='store_true')
    args=parser.parse_args()
    pack=args.pack.resolve()
    if args.update_core:
        if not (pack/'indexes/core.jsonl').is_file():raise ValueError('Expected a built pack')
        with tempfile.TemporaryDirectory(dir=pack.parent) as staging:
            build=Path(staging)
            core(build)
            new=build/'indexes/core.jsonl'
            with new.open() as f:
                for line in f:
                    key,_,_=json.loads(line)
                    dest=pack/key
                    dest.parent.mkdir(parents=True,exist_ok=True)
                    (build/key).replace(dest)
            new.replace(pack/'indexes/core.jsonl')
            manifest(pack)
    elif args.verify:
        for g in json.loads((pack/'manifest.json').read_text())['groups'].values():
            with (pack/g['index']).open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=g['sha256']:raise ValueError(g['index'])
                f.seek(0)
                for line in f:
                    key,length,digest=json.loads(line)
                    path=(pack/key).resolve()
                    if not path.is_relative_to(pack) or path.stat().st_size!=length:raise ValueError(key)
                    with path.open('rb') as asset:
                        if hashlib.file_digest(asset,'sha256').hexdigest()!=digest:raise ValueError(key)
        print('Verified all groups')
    else:
        pack.mkdir(parents=True,exist_ok=False)
        core(pack)
        archive(pack)
        manifest(pack)
