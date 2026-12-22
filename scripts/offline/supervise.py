"""Keep the two M1 jobs running while the laptop bridge is connected."""
import fcntl,os,pathlib,plistlib,subprocess,time
base=pathlib.Path(__file__).resolve().parent
os.chdir(base)
lock=open('supervisor.lock','w')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
children={}
while True:
    for name in ('wlan','mirror'):
        job=plistlib.loads(pathlib.Path(name+'.plist').read_bytes())
        args=job['ProgramArguments']
        if name=='mirror' and (pathlib.Path(args[-2])/'.mirror-complete').exists():continue
        if name in children and children[name].poll() is None:continue
        script=str(base/('serve.py' if name=='wlan' else 'mirror.py'))
        procs=subprocess.check_output(['/bin/ps','-U',str(os.getuid()),'-o','command='],text=True)
        if any(script in line.split() for line in procs.splitlines()):continue
        with open(name+'.log','a') as out,open(name+'.err','a') as err:
            children[name]=subprocess.Popen(args,stdin=subprocess.DEVNULL,stdout=out,stderr=err,start_new_session=True)
    time.sleep(60)
